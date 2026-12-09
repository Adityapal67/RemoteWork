export function isOpenCodeBusy(info) {
  const busy = info?.time?.busy;
  const idle = info?.time?.idle;
  return Boolean(busy && (!idle || busy > idle));
}

export function isOpenCodeIdle(info) {
  const busy = info?.time?.busy;
  const idle = info?.time?.idle;
  return Boolean(idle && (!busy || idle >= busy));
}

export function opencodeReply(decision) {
  return { decision: decision === 'approve' ? 'once' : 'reject' };
}
