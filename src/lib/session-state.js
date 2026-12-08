export const SESSION_STATES = ['starting', 'working', 'approval', 'completed', 'failed', 'disconnected'];

export const STATE_CHIPS = {
  starting: ['Starting', ''],
  working: ['Working', 'live'],
  approval: ['Needs approval', 'warn'],
  completed: ['Completed', 'ok'],
  failed: ['Failed', 'bad'],
  disconnected: ['Disconnected', '']
};

export function stateChip(state) {
  const [label, tone] = STATE_CHIPS[state] || [state, ''];
  return { label, tone };
}

export function shouldIgnoreDisconnect(current, next) {
  return next === 'disconnected' && current === 'failed';
}

export function isBusySessionState(state) {
  return state === 'working' || state === 'approval' || state === 'starting';
}
