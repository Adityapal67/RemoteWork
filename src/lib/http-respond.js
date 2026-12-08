import { SECURITY_HEADERS } from './security-headers.js';

export function jsonHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS,
    ...extra
  };
}

export function respond(res, code, data, extraHeaders) {
  res.writeHead(code, jsonHeaders(extraHeaders));
  res.end(JSON.stringify(data));
}

export function serveAsset(res, body, type, extraHeaders = {}) {
  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS,
    ...extraHeaders
  });
  res.end(body);
}
