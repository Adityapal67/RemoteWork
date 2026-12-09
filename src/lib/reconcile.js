export function reconcilePlan(sessions, pending, dispatching) {
  return {
    disconnect: sessions.filter(session => session.state !== 'disconnected').map(session => ({
      id: session.id,
      message: `Companion restarted; the previous ${session.state} connection is gone.`
    })),
    unavailable: pending.map(request => ({
      id: request.id,
      sessionId: request.session_id,
      message: 'A pending request became unavailable after a companion restart.'
    })),
    unknown: dispatching.map(request => ({
      id: request.id,
      sessionId: request.session_id,
      message: 'The companion stopped while a decision was being sent. Its outcome is unknown.'
    }))
  };
}
