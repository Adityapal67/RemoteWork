# Testing

```bash
npm run test:unit
npm run smoke:pairing
npm run smoke:stream
npm run smoke:terminal   # needs tmux
npm test                 # all of the above
```

Unit tests are Node assert scripts in `scripts/lib/*.test.mjs`. They import helpers from `src/lib/` and do not start Codex or OpenCode. `cli-bin.test.mjs` runs `src/cli.js --version` and `help`.

Pairing smoke starts the companion on a random loopback port and checks:

- reverse-proxy loopback is not laptop-local
- pairing QR, single-use code, 7-day cookie
- `/ui.css` and `/ui.js` plus CSP without `unsafe-inline`

Stream smoke checks SSE replay, snapshot JSON, heartbeat, and restart reconciliation.

CI (`.github/workflows/smoke.yml`) runs `npm test` on Node 22.13 with `tmux` installed.
