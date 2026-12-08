import { TERMINAL_CAPTURE_MAX } from './constants.js';

export function clipTerminalText(text, max = TERMINAL_CAPTURE_MAX) {
  const value = String(text || '');
  if (value.length <= max) return value;
  return value.slice(-max);
}
