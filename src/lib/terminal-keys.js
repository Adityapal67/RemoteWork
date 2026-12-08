export const ALLOWED_TERMINAL_KEYS = [
  'Enter', 'Escape', 'Tab', 'Space', 'Up', 'Down', 'Left', 'Right',
  'PageUp', 'PageDown', 'Home', 'End', 'BSpace',
  'C-c', 'C-d', 'C-l',
  'y', 'n', '1', '2', '3', '4', '5', '6', '7', '8', '9'
];

export function isAllowedTerminalKey(key) {
  return ALLOWED_TERMINAL_KEYS.includes(key);
}

export function isPrintableTerminalText(text) {
  if (!text || text.length > 1000) return false;
  return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text);
}
