import { localAccess } from './local-access.js';

export function expectedOrigin(req) {
  const host = req?.headers?.host;
  if (!host) return '';
  return `${localAccess(req) ? 'http' : 'https'}://${host}`;
}

export function validOrigin(req) {
  const origin = req?.headers?.origin;
  if (!origin) return false;
  return origin === expectedOrigin(req);
}
