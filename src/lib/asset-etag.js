import { createHash } from 'node:crypto';
import { ASSET_CACHE_CONTROL } from './constants.js';

export function assetEtag(body) {
  return `"${createHash('sha256').update(body).digest('hex').slice(0, 16)}"`;
}

export function assetCacheHeaders(body, type) {
  return {
    'Content-Type': type,
    ETag: assetEtag(body),
    'Cache-Control': ASSET_CACHE_CONTROL
  };
}
