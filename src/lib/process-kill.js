import { CHILD_TERM_MS } from './constants.js';

export function stopChild(child, { termMs = CHILD_TERM_MS } = {}) {
  if (!child || child.killed) return;
  try { child.kill('SIGTERM'); } catch {}
  const timer = setTimeout(() => {
    try { child.kill('SIGKILL'); } catch {}
  }, termMs);
  timer.unref?.();
  const clear = () => clearTimeout(timer);
  child.once?.('exit', clear);
  child.once?.('close', clear);
  return timer;
}
