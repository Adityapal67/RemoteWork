# Changelog

## 0.4.0

- Product CLI: `help`, `--version`, first-run copy, and formatted `doctor` / `setup` output
- Dashboard onboarding: connect the laptop key from Inbox, empty-state actions, version in Settings
- Public `/api/health` reports name and version; startup banner prints next steps
- README leads with a two-minute start path

- Stop live sessions with SIGTERM then SIGKILL; drop the session slot on start failure
- Spawn Codex only when a task starts
- OpenCode follow-ups fail on API errors; permissions are tracked once; unavailable no longer clobbers in-flight decisions
- Tighten token/SQLite file modes on boot; clip diagnostic stderr
- Device cookies use `__Secure-agentbridge` on HTTPS; pairing IP map is pruned
- ntfy server URL is configurable and no longer forced to IPv4
- Cache dashboard assets, add a web app manifest, show device last-seen
- `agentbridge` CLI bin; helper tests on Ubuntu, macOS, and Windows CI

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
