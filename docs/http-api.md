# HTTP API

All JSON responses include `Cache-Control: no-store` and the dashboard security headers. POST bodies are capped at 16 KiB.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/` | none | Dashboard HTML |
| GET | `/ui.css` | none | Dashboard stylesheet (cached) |
| GET | `/ui.js` | none | Dashboard script (cached) |
| GET | `/manifest.webmanifest` | none | Web app manifest |
| GET | `/icon.svg` | none | App icon |
| POST | `/api/pair` | origin | Exchange a pairing code for a device cookie |
| GET | `/api/events` | laptop or device | SSE change stream |
| POST | `/api/pairing-code` | laptop local | Create a five-minute pairing code and QR |
| GET | `/api/devices` | laptop or device | List paired devices (`id`, `created`, `last_seen`, `revoked`) |
| POST | `/api/devices/:id/revoke` | laptop local | Revoke a device |
| GET | `/api/health` | laptop or device | Companion health |
| GET | `/api/notifications` | laptop or device | ntfy subscribe URL |
| POST | `/api/notifications/test` | laptop or device | Send a test notification |
| GET | `/api/terminal` | laptop or device | Captured tmux pane (`/api/codex-cli` alias) |
| POST | `/api/terminal/input` | laptop or device | Send printable text |
| POST | `/api/terminal/key` | laptop or device | Send an allowlisted key |
| GET | `/api/snapshot` | laptop or device | Sessions, pending requests, recent events |
| POST | `/api/sessions` | laptop or device | Start Codex or OpenCode |
| POST | `/api/sessions/:id/turn` | laptop or device | Follow-up prompt |
| POST | `/api/sessions/:id/stop` | laptop or device | Stop a live adapter |
| POST | `/api/requests/:id/decision` | laptop or device | Approve, deny, answer, or dismiss |

Unauthorized callers receive `401`. Invalid `Origin` on writes receives `403`.
