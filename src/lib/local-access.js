const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export function isLoopbackAddress(remoteAddress) {
  return LOOPBACK.has(remoteAddress);
}

export function isForwardedRequest(headers = {}) {
  return Boolean(
    headers['cf-connecting-ip'] ||
    headers['x-forwarded-for'] ||
    headers['x-forwarded-proto'] ||
    headers['x-real-ip']
  );
}

export function isLocalHostHeader(host) {
  return /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host || '');
}

export function localAccess(req) {
  return isLoopbackAddress(req?.socket?.remoteAddress) &&
    !isForwardedRequest(req?.headers) &&
    isLocalHostHeader(req?.headers?.host);
}

export function clientIp(req) {
  const headers = req?.headers || {};
  const cf = String(headers['cf-connecting-ip'] || '').trim();
  if (cf) return cf;
  const forwarded = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req?.socket?.remoteAddress || 'unknown';
}
