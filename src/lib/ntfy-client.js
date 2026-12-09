import { request as httpsRequest } from 'node:https';
import { request as httpRequest } from 'node:http';
import { ntfyActions } from './ntfy-click.js';
import { ntfyPublishUrl } from './ntfy-url.js';

export function ntfyHeaders(title, body, click) {
  const headers = {
    Title: title,
    Priority: 'high',
    'Content-Length': Buffer.byteLength(body)
  };
  if (click) headers.Click = click;
  const actions = ntfyActions(click);
  if (actions) headers.Actions = actions;
  return headers;
}

export function publishNotification(topic, title, body, click, { base } = {}) {
  return new Promise((resolve, reject) => {
    const headers = ntfyHeaders(title, body, click);
    const url = new URL(ntfyPublishUrl(base, topic));
    const send = url.protocol === 'http:' ? httpRequest : httpsRequest;
    const request = send({
      protocol: url.protocol,
      hostname: url.hostname,
      port: url.port || undefined,
      path: `${url.pathname}${url.search}`,
      method: 'POST',
      timeout: 10000,
      headers
    }, response => {
      response.resume();
      if (response.statusCode >= 200 && response.statusCode < 300) resolve();
      else reject(Error(`ntfy ${response.statusCode}`));
    });
    request.on('timeout', () => request.destroy(Error('ntfy timed out')));
    request.on('error', reject);
    request.end(body);
  });
}
