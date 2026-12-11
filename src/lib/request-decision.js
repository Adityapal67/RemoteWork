import { isKnownApprovalMethod } from './approval-detail.js';

export function classifyRequestMethod(method) {
  return {
    question: method === 'item/tool/requestUserInput',
    opencode: method === 'opencode/permission',
    known: isKnownApprovalMethod(method)
  };
}

export function validateDecision({ method, decision, answers, unsupported }) {
  const { question, opencode, known } = classifyRequestMethod(method);
  const dismissed = unsupported || !known;
  if (!['approve', 'deny', 'answer'].includes(decision)) {
    return { error: 'Invalid decision' };
  }
  if (question && (decision !== 'answer' || typeof answers !== 'object' || !answers)) {
    return { error: 'Answers required' };
  }
  if (!question && decision === 'answer') {
    return { error: 'Choose approve or deny' };
  }
  if (dismissed && decision !== 'deny') {
    return { error: 'Unsupported requests can only be dismissed' };
  }
  return { ok: true, question, opencode, unsupported: dismissed };
}

export function decisionState(decision) {
  if (decision === 'answer') return 'answered';
  if (decision === 'approve') return 'approved';
  return 'denied';
}

export function codexDecisionPayload(question, decision, answers) {
  return question ? { answers } : { decision: decision === 'approve' ? 'accept' : 'decline' };
}
