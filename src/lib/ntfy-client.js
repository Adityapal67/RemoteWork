import { request as httpsRequest } from 'node:https';
import { ntfyActions } from './ntfy-click.js';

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

export function publishNotification(topic, title, body, click) {
  return new Promise((resolve, reject) => {
    const headers = ntfyHeaders(title, body, click);
    const request = httpsRequest(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: 'POST',
      family: 4,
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
