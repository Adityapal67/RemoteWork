export function mergeApprovalDetail(params, item) {
  const detail = { ...(params || {}) };
  const source = item && typeof item === 'object' ? item : {};
  const command = params?.command || params?.commandLine || source.command || source.commandLine;
  if (Array.isArray(command)) detail.command = command.join(' ');
  else if (command) detail.command = command;
  const cwd = params?.cwd || source.cwd;
  if (cwd) detail.cwd = cwd;
  const changes = params?.changes || source.changes || source.files || source.diff;
  if (changes) detail.changes = changes;
  if (item) detail.item = item;
  return detail;
}

export const KNOWN_APPROVAL_METHODS = [
  'item/commandExecution/requestApproval',
  'item/fileChange/requestApproval',
  'item/tool/requestUserInput',
  'opencode/permission'
];

export function isKnownApprovalMethod(method) {
  return KNOWN_APPROVAL_METHODS.includes(method);
}
