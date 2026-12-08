#!/usr/bin/env node
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { commandExists, cloudflaredHint, findCloudflared, isWindows, platformName } from './platform.js';
import { spawnSync } from 'node:child_process';
import readline from 'node:readline';
import { httpOrigin } from './lib/parse-http-url.js';
import { readJsonFileIfExists, writeJsonFile } from './lib/json-file.js';
import { defaultStateDir, ensureStateDir, statePaths } from './lib/state-dir.js';
import { validateLocalKey } from './lib/local-key.js';
import { parseCliArgs } from './lib/cli-parse.js';
import { cliUsage, cliVersion, unknownCli } from './lib/cli-help.js';
import { setupReport } from './lib/setup-report.js';
import { formatDoctorReport } from './lib/doctor-report.js';
import { readPackageInfo } from './lib/package-info.js';

const pkg = readPackageInfo();
const parsed = parseCliArgs(process.argv);
if (parsed.error) {
  console.error(unknownCli(parsed.error, pkg));
  process.exit(1);
}

const cmd = parsed.command;
const flags = parsed.flags || new Set();
const rest = parsed.rest || [];
const needsState = cmd === 'setup' || cmd === 'doctor' || cmd === 'start' || cmd === 'remote';
const dir = needsState ? ensureStateDir(defaultStateDir()) : null;
const paths = dir ? statePaths(dir) : null;
const file = paths?.config;
let config = file ? readJsonFileIfExists(file, {}) : {};

function readHidden(prompt) {
  if (!process.stdin.isTTY) throw Error('Setting a local key requires an interactive terminal');
  return new Promise((resolve, reject) => {
    let value = '';
    process.stdout.write(prompt);
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    function finish(error) {
      process.stdin.off('keypress', onKey);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
      error ? reject(error) : resolve(value);
    }
    function onKey(character, key) {
      if (key?.ctrl && key.name === 'c') return finish(Error('Cancelled'));
      if (key?.name === 'return' || key?.name === 'enter') return finish();
      if (key?.name === 'backspace') {
        if (value) {
          value = value.slice(0, -1);
          process.stdout.write('\b \b');
        }
        return;
      }
      if (character && /^[\x20-\x7e]+$/.test(character)) {
        const room = 128 - value.length;
        const addition = character.slice(0, room);
        value += addition;
        process.stdout.write('*'.repeat(addition.length));
      }
    }
    process.stdin.on('keypress', onKey);
  });
}

function commandVersion(command, args = ['--version']) {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 4000 });
  const text = `${result.stdout || ''}${result.stderr || ''}`.trim().split('\n')[0];
  return text ? text.slice(0, 120) : '';
}

if (cmd === 'help') {
  console.log(cliUsage(pkg));
} else if (cmd === 'version') {
  console.log(cliVersion(pkg));
} else if (cmd === 'setup') {
  const setLocalKey = flags.has('local-key');
  if (rest.length > 1) throw Error('Provide at most one phone URL');
  const phoneOrigin = rest[0] ? httpOrigin(rest[0]) : null;
  if (rest[0] && !phoneOrigin) throw Error('Phone URL must be http or https');
  let localKeySaved = false;
  if (setLocalKey) {
    const key = await readHidden('New local key (20–128 characters, or a long passphrase): ');
    const invalid = validateLocalKey(key);
    if (invalid) throw Error(invalid);
    const confirmation = await readHidden('Confirm local key: ');
    if (key !== confirmation) throw Error('Local keys did not match');
    writeFileSync(paths.token, key, { mode: 0o600 });
    config.localKeyCustomized = true;
    localKeySaved = true;
  }
  config.ntfyTopic ||= 'agentbridge-' + randomBytes(20).toString('hex');
  if (phoneOrigin) config.publicUrl = phoneOrigin;
  writeJsonFile(file, config);
  console.log(setupReport({
    ntfyTopic: config.ntfyTopic,
    publicUrl: config.publicUrl || null,
    localKeySaved
  }));
} else if (cmd === 'doctor') {
  const agents = [];
  let tmuxState = 'missing';
  for (const name of ['codex', 'opencode', 'claude', 'gemini', 'aider', 'tmux']) {
    let state = commandExists(name) ? 'available' : 'missing';
    if (!commandExists(name) && name === 'tmux' && isWindows) state += ' (interactive mirror needs WSL)';
    else if (commandExists(name)) {
      const version = commandVersion(name, name === 'tmux' ? ['-V'] : ['--version']);
      if (version) state += ` ${version}`;
    }
    if (name === 'tmux') tmuxState = state;
    else agents.push({ name, state });
  }
  const tunnel = findCloudflared(fileURLToPath(new URL('..', import.meta.url)));
  console.log(formatDoctorReport({
    platform: `${platformName()} (Node ${process.version})`,
    ntfyTopic: config.ntfyTopic ? 'configured' : 'missing',
    publicUrl: config.publicUrl || 'missing',
    agents,
    cloudflared: tunnel || 'missing',
    cloudflaredVersion: tunnel ? commandVersion(tunnel) : '',
    cloudflaredHint: tunnel ? '' : cloudflaredHint(),
    tailscale: commandExists('tailscale') ? 'available' : 'not installed here (optional)',
    tmux: tmuxState,
    note: isWindows ? '+ New task works natively; the live CLI mirror needs tmux, so run it inside WSL.' : ''
  }));
} else if (cmd === 'start') {
  await import('./server.js');
} else if (cmd === 'remote') {
  await import('./remote.js');
}
