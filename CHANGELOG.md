# Changelog

## 0.4.0

- MIT license and repository metadata
- Device cookies last 7 days and rotate daily
- Dashboard CSS/JS served as same-origin files so CSP can omit `unsafe-inline`
- Laptop token is hidden at startup unless `--show-token` or `AGENTBRIDGE_SHOW_TOKEN=1`
- ntfy Click URLs open the dashboard; GET never approves
- Live sessions capped at 3 with `POST /api/sessions/:id/stop`
- Codex busy lock lasts until `turn/completed` or `turn/failed`; token deltas stay in memory
- OpenCode busy lock lasts until idle / execution succeeded or failed
- Pairing rate-limited per client IP
- Unit tests for helpers plus pairing, stream, and terminal smokes
