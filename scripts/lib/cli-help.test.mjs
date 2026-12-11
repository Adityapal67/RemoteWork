import assert from 'node:assert/strict';
import { cliUsage, cliVersion, unknownCli } from '../../src/lib/cli-help.js';

const pkg = { name: 'agentbridge', version: '0.4.0' };
assert.equal(cliVersion(pkg), 'agentbridge 0.4.0');
assert.equal(cliVersion({}), 'agentbridge 0.0.0');
const help = cliUsage(pkg);
assert.match(help, /agentbridge 0\.4\.0/);
assert.match(help, /Get started:/);
assert.match(help, /agentbridge start --show-token/);
assert.match(help, /agentbridge remote/);
assert.match(help, /-h, --help/);
const unknown = unknownCli('Unknown command: bounce', pkg);
assert.match(unknown, /Unknown command: bounce/);
assert.match(unknown, /Usage:/);
console.log('cli-help.test.mjs ok');
