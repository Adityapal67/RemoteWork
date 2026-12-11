import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const cli = fileURLToPath(new URL('../../src/cli.js', import.meta.url));

const version = spawnSync(process.execPath, [cli, '--version'], { encoding: 'utf8', cwd: root, timeout: 8000 });
assert.equal(version.status, 0, version.stderr);
assert.match(version.stdout, /^agentbridge \d+\.\d+\.\d+\n$/);

const help = spawnSync(process.execPath, [cli, 'help'], { encoding: 'utf8', cwd: root, timeout: 8000 });
assert.equal(help.status, 0, help.stderr);
assert.match(help.stdout, /Get started:/);
assert.match(help.stdout, /agentbridge start --show-token/);

const unknown = spawnSync(process.execPath, [cli, 'bounce'], { encoding: 'utf8', cwd: root, timeout: 8000 });
assert.equal(unknown.status, 1);
assert.match(unknown.stderr, /Unknown command: bounce/);
console.log('cli-bin.test.mjs ok');
