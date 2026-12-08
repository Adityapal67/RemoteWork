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

export function serveAsset(res, body, type, extraHeaders = {}, req) {
  const headers = {
    'Content-Type': type,
    'Cache-Control': extraHeaders['Cache-Control'] || 'no-store',
    ...SECURITY_HEADERS,
    ...extraHeaders
  };
  if (headers.ETag && req?.headers?.['if-none-match'] === headers.ETag) {
    res.writeHead(304, headers);
    res.end();
    return;
  }
  res.writeHead(200, headers);
  res.end(body);
}
