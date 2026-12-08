# Contributing to AgentBridge

AgentBridge is a local companion. Keep agent processes, credentials, and SQLite on the laptop. Do not add a hosted backend.

## Setup

- Node.js 22.13 or newer
- Optional: Codex, OpenCode, `tmux`, `cloudflared`, Tailscale

```bash
npm ci
npm run doctor
npm test
```

`npm test` runs helper unit tests plus pairing, stream, and terminal smokes. The terminal smoke needs `tmux`. Helper tests live in `scripts/lib/*.test.mjs`.

## Pull requests

- One concern per PR when the change is independent
- Match the existing style in `src/` (small modules, explicit errors)
- Do not log pairing codes, laptop tokens, command text, or diffs
- A GET or notification preview must never approve a request
- Run `npm test` before opening the PR

## Security reports

See [SECURITY.md](SECURITY.md). Do not file public issues for unpatched disclosure of pairing cookies or the laptop token.
