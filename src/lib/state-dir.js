import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

export function defaultStateDir(env = process.env, home = homedir()) {
  return env.AGENTBRIDGE_STATE_DIR || join(home, '.agentbridge');
}

export function ensureStateDir(dir, mode = 0o700) {
  mkdirSync(dir, { recursive: true, mode });
  return dir;
}

export function statePaths(dir) {
  return {
    dir,
    token: join(dir, 'token'),
    db: join(dir, 'state.sqlite'),
    config: join(dir, 'config.json'),
    cli: join(dir, 'cli.json')
  };
}
