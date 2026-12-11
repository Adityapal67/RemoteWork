export function matchUuidAction(pathname, prefix, action) {
  const pattern = new RegExp(`^${prefix}/([\\da-f-]+)/${action}$`);
  return pattern.exec(pathname);
}

export function isTerminalPath(pathname, suffix = '') {
  return pathname === `/api/terminal${suffix}` || pathname === `/api/codex-cli${suffix}`;
}
