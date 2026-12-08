import { LOCAL_KEY_MAX, LOCAL_KEY_MIN } from './constants.js';

export function validateLocalKey(key) {
  const value = String(key ?? '');
  if (value.length < LOCAL_KEY_MIN || value.length > LOCAL_KEY_MAX) {
    return 'Use at least 20 printable characters with no leading or trailing spaces';
  }
  if (value !== value.trim()) {
    return 'Use at least 20 printable characters with no leading or trailing spaces';
  }
  if (!/^[\x20-\x7e]+$/.test(value)) {
    return 'Use printable ASCII characters only';
  }
  return '';
}
