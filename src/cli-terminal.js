import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { commandExists, isWindows, normalizeProjectPath } from './platform.js';

function fail(message) { console.error(`Error: ${message}`); process.exit(1); }

const agents = {
  codex: { command: 'codex', label: 'Codex' },
  claude: { command: 'claude', label: 'Claude Code' },
  opencode: { command: 'opencode', label: 'OpenCode' },
  gemini: { command: 'gemini', label: 'Gemini CLI' },
  aider: { command: 'aider', label: 'Aider' },
  crush: { command: 'crush', label: 'Crush' },
  goose: { command: 'goose', label: 'Goose' }
};

function usage() {
  console.log(`Usage: npm run cli:mobile -- [agent] [project-path] [-- extra args]

Agents: ${Object.keys(agents).join(', ')}
Options:
  -a, --agent <name>     Agent CLI to launch (default: codex)
  -s, --session <name>   tmux session name (default: agentbridge-<agent>)
      --command <cmd>    Launch a custom interactive command instead
      --dry-run          Print the resolved launch command and exit
  -h, --help             Show this help

Examples:
  npm run cli:mobile -- claude /mnt/d/my-project
  npm run cli:mobile -- opencode /mnt/d/my-project
  npm run cli:mobile -- --agent aider /mnt/d/my-project -- --model sonnet
  npm run codex:mobile -- /mnt/d/my-project`);
}

const args = process.argv.slice(2);
let agent = 'codex';
let session = process.env.AGENTBRIDGE_TMUX_SESSION || '';
let target = null;
let customCommand = null;
let dryRun = false;
const passthrough = [];

for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === '--') { passthrough.push(...args.slice(index + 1)); break; }
  if (arg === '--agent' || arg === '-a') { agent = args[++index] || ''; continue; }
  if (arg === '--session' || arg === '-s') { session = args[++index] || ''; continue; }
  if (arg === '--command') { customCommand = args[++index] || ''; continue; }
  if (arg === '--dry-run') { dryRun = true; continue; }
  if (arg === '--help' || arg === '-h') { usage(); process.exit(0); }
  if (!target && agents[arg]) { agent = arg; continue; }
  if (!target) { target = arg; continue; }
  passthrough.push(arg);
}

const definition = customCommand ? { command: null, label: 'Command' } : agents[agent];
if (!definition) fail(`unknown agent "${agent}". Choose one of: ${Object.keys(agents).join(', ')}`);

const cwd = normalizeProjectPath(target || process.cwd());
let cwdStats;
try { cwdStats = statSync(cwd); } catch { fail(`project folder does not exist: ${cwd}`); }
if (!cwdStats.isDirectory()) fail(`project folder does not exist: ${cwd}`);

const name = session || `agentbridge-${customCommand ? 'custom' : agent}`;
if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(name)) fail('session name must start with a letter or number and may contain dashes and underscores');

const quote = value => `'${String(value).replace(/'/g, `'\\''`)}'`;
const command = customCommand
  ? ['sh', '-lc', [customCommand, ...passthrough.map(quote)].join(' ')]
  : [definition.command, ...passthrough];
const resolved = { agent: customCommand ? 'custom' : agent, label: definition.label, session: name, cwd, command };

if (dryRun) {
  console.log(JSON.stringify(resolved, null, 2));
  process.exit(0);
}

if (!commandExists('tmux')) {
  fail(isWindows
    ? 'the interactive terminal mirror needs tmux, which is not available on native Windows. Run this launcher and AgentBridge inside WSL, or use ＋ New task in the dashboard instead.'
    : 'tmux is required for the interactive terminal mirror. Install it with "brew install tmux" (macOS) or your Linux package manager.');
}
if (!customCommand && !commandExists(definition.command)) {
  fail(`${definition.label} ("${definition.command}") is not installed or not on PATH.`);
}

const exists = spawnSync('tmux', ['has-session', '-t', name], { stdio: 'ignore' }).status === 0;
if (!exists) {
  const created = spawnSync('tmux', ['new-session', '-d', '-s', name, '-c', cwd, ...command], { stdio: 'inherit' });
  if (created.error) fail(created.error.message);
  if (created.status !== 0) process.exit(created.status || 1);
}

const stateDir = process.env.AGENTBRIDGE_STATE_DIR || join(homedir(), '.agentbridge');
const metaPath = join(stateDir, 'cli.json');
let savedMeta = null;
try { savedMeta = JSON.parse(readFileSync(metaPath, 'utf8')); } catch {}
if (!exists || savedMeta?.session !== name) {
  const inferredAgent = exists ? name.replace(/^agentbridge-/, '') : resolved.agent;
  const inferredLabel = exists ? (agents[inferredAgent]?.label || savedMeta?.label || 'Agent CLI') : definition.label;
  mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  writeFileSync(metaPath, JSON.stringify({
    agent: inferredAgent,
    label: inferredLabel,
    session: name,
    cwd,
    command,
    started: new Date().toISOString()
  }, null, 2), { mode: 0o600 });
}

const mouse = spawnSync('tmux', ['set-option', '-t', name, 'mouse', 'on'], { stdio: 'inherit' });
if (mouse.status !== 0) process.exit(mouse.status || 1);
console.log(`Attaching to ${definition.label} session “${name}”. Keep AgentBridge running for phone access.`);
const attached = spawnSync('tmux', ['attach-session', '-t', name], { stdio: 'inherit' });
process.exit(attached.status || 0);
