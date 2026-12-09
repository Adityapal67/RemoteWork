import { timingSafeEqual } from 'node:crypto';
import { hash } from './hash.js';

export function bearerToken(header) {
  if (!header?.startsWith('Bearer ')) return '';
  return header.slice(7);
}

export function bearerMatches(header, token) {
  if (!header?.startsWith('Bearer ')) return false;
  const given = Buffer.from(hash(header.slice(7)), 'hex');
  const expected = Buffer.from(hash(token), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}
