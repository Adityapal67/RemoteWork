export function parseCodexLine(line) {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

export function classifyCodexMessage(msg) {
  if (!msg || typeof msg !== 'object') return { kind: 'invalid' };
  if (msg.id !== undefined && !msg.method) return { kind: 'rpc-result', id: msg.id, error: msg.error, result: msg.result };
  if (msg.id !== undefined && msg.method) return { kind: 'rpc-request', id: msg.id, method: msg.method, params: msg.params || {} };
  switch (msg.method) {
    case 'turn/completed': return { kind: 'turn-completed' };
    case 'turn/failed': return { kind: 'turn-failed' };
    case 'item/started': return { kind: 'item-started', item: msg.params?.item };
    case 'item/completed': return { kind: 'item-completed', item: msg.params?.item };
    case 'item/agentMessage/delta': return { kind: 'agent-delta', delta: msg.params?.delta || '' };
    default: return { kind: 'ignored', method: msg.method };
  }
}

export function isAgentMessageItem(item) {
  return item?.type === 'agentMessage' || item?.type === 'agent_message';
}
