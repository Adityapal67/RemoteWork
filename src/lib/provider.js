export function sessionProvider(value) {
  return value === 'opencode' ? 'opencode' : 'codex';
}
