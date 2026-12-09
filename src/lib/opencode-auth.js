export function parseOpenCodePassword(line) {
  return /^server password (.+)$/.exec(String(line || ''))?.[1] || '';
}

export function openCodeAuthHeader(password) {
  return 'Basic ' + Buffer.from(`opencode:${password}`).toString('base64');
}

export function parseSseDataLine(chunk) {
  const line = String(chunk || '').split('\n').find(part => part.startsWith('data:'));
  if (!line) return null;
  try {
    return JSON.parse(line.slice(5).trim());
  } catch {
    return null;
  }
}
