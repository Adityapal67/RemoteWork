import assert from 'node:assert/strict';
import { inspectProjectPath } from '../../src/lib/project-path.js';

assert.equal(inspectProjectPath('').error, 'Project path and task required');
assert.equal(inspectProjectPath('/definitely-missing-agentbridge-path').error, 'Project path and task required');
assert.equal(inspectProjectPath(process.cwd()).cwd, process.cwd());
console.log('project-path.test.mjs ok');
