import { CLI_LABELS } from './cli-labels.js';

export function describeSession(name, meta, labels = CLI_LABELS) {
  if (meta?.session === name && meta.agent) {
    return { agent: meta.agent, label: meta.label || labels[meta.agent] || 'Agent CLI' };
  }
  const agent = String(name || '').replace(/^agentbridge-/, '');
  return { agent, label: labels[agent] || 'Agent CLI' };
}

export function uniqueCandidates(...values) {
  return values.filter((value, index, list) => value && list.indexOf(value) === index);
}
