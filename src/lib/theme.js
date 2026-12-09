export const THEMES = ['system', 'dark', 'light'];

export function resolveTheme(choice, prefersLight = false) {
  const selected = THEMES.includes(choice) ? choice : 'system';
  if (selected === 'system') return prefersLight ? 'light' : 'dark';
  return selected;
}

export function themeColor(resolved) {
  return resolved === 'light' ? '#f3f7f9' : '#0a1016';
}
