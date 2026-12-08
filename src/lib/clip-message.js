export function clipMessage(text, limit = 8000, keep = 4000) {
  const value = String(text || '');
  if (value.length <= limit) return value;
  return value.slice(0, keep) + '\n…\n' + value.slice(-keep);
}

export function agentMessageText(item, buffered) {
  const content = Array.isArray(item?.content)
    ? item.content.map(part => (typeof part === 'string' ? part : part?.text || '')).join('')
    : '';
  const fromItem = item?.text || item?.message || content;
  return clipMessage(fromItem || buffered || '');
}
