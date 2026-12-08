export function parseHttpUrl(value) {
  if (!value || /[\r\n]/.test(value)) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? value.replace(/\/$/, '') : '';
  } catch {
    return '';
  }
}

export function httpOrigin(value) {
  const parsed = parseHttpUrl(value);
  if (!parsed) return '';
  try {
    return new URL(parsed).origin;
  } catch {
    return '';
  }
}
