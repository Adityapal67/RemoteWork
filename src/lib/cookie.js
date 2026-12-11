export const DEVICE_COOKIE_MAX_AGE = 7 * 24 * 60 * 60;
export const DEVICE_COOKIE_ROTATE_AFTER = 24 * 60 * 60 * 1000;

export function cookieName(secure = true) {
  return secure ? '__Secure-agentbridge' : 'agentbridge';
}

export function deviceCookieHeader(secret, { secure = true, maxAge = DEVICE_COOKIE_MAX_AGE } = {}) {
  const parts = [
    `${cookieName(secure)}=${secret}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${maxAge}`
  ];
  if (secure) parts.splice(4, 0, 'Secure');
  return parts.join('; ');
}

export function parseAuthCookie(header) {
  return /(?:^|; )(?:__Host-|__Secure-)?agentbridge=([a-f0-9]+)/.exec(header || '')?.[1] || '';
}

export function shouldRotateDevice(createdIso, now = Date.now()) {
  const created = Date.parse(createdIso || '');
  if (Number.isNaN(created)) return true;
  return now - created >= DEVICE_COOKIE_ROTATE_AFTER;
}
