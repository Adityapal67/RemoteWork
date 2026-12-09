import spawn from 'cross-spawn';

export function tmux(args, spawnFn = spawn) {
  return new Promise((resolve, reject) => {
    const child = spawnFn('tmux', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve(stdout) : reject(Error(stderr.trim() || `tmux exited (${code})`)));
  });
}

export function parseTmuxSessions(output) {
  return String(output || '').split('\n').filter(Boolean);
}

export function isUnsafeSessionName(name) {
  return !name || String(name).startsWith('-');
}

export function isValidSessionName(name) {
  return /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(name || '');
}
