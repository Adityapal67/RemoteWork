export function nextReconnectDelay(current, max = 15000, factor = 1.7) {
  return Math.min(max, Math.max(1000, current) * factor);
}
