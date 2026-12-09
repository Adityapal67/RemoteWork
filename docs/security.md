# Security model

## Trust boundary

The companion binds to `127.0.0.1`. A Cloudflare Quick Tunnel is public ingress. Tailscale Serve is private to the tailnet. Pairing is required before session data or decisions.

## Authentication

- Laptop: `Authorization: Bearer` plus loopback, `Host` of 127.0.0.1/localhost, and no forwarded client headers (`CF-Connecting-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Real-IP`).
- Phone: HttpOnly `SameSite=Strict` device cookie (`__Secure-agentbridge` on HTTPS), `Max-Age=604800` (7 days), rotated about once per day using the `rotated` column (not `last_seen`).
- Pairing codes are single-use, expire in five minutes, and are rate-limited per client IP.

## CSRF and CSP

Write endpoints require a matching `Origin`. After the CSS/JS split the Content-Security-Policy uses `style-src 'self'` and `script-src 'self'` with no `unsafe-inline`.

## Notifications

ntfy payloads are generic. The Click URL and the `view` action open the dashboard. A GET or notification preview never approves a request. Inbox confirm is required.

## Secrets

Do not print the laptop token unless `--show-token` or `AGENTBRIDGE_SHOW_TOKEN=1`. Do not log pairing codes, cookies, command text, or diffs.
