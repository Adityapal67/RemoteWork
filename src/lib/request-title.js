export function requestTitle(method) {
  if (method === 'item/tool/requestUserInput') return 'Agent question';
  if (method === 'opencode/permission') return 'OpenCode permission';
  if (method === 'item/commandExecution/requestApproval') return 'Command approval';
  if (method === 'item/fileChange/requestApproval') return 'File change approval';
  return 'Unsupported request';
}

export function dashboardTabs() {
  return ['inbox', 'sessions', 'terminal', 'settings'];
}

export function normalizeTab(name, tabs = dashboardTabs()) {
  return tabs.includes(name) ? name : 'inbox';
}
