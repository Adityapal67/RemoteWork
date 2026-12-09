# AgentBridge implementation notes

AgentBridge is a local Node.js companion (not a hosted backend). Agent processes, SQLite, and the laptop token stay on the machine. The phone is a paired browser client over a Cloudflare Quick Tunnel or Tailscale Serve.

## Current shape

- HTTP companion on `127.0.0.1:4317` (`src/server.js`) with helpers in `src/lib/`
- Codex adapter (`src/codex.js`) talks JSON-RPC to `codex app-server`
- OpenCode adapter (`src/opencode.js`) starts `opencode serve` on loopback
- tmux CLI mirror (`src/cli-terminal.js`) does not turn TUI prompts into structured cards
- Dashboard is static HTML/CSS/JS (`src/ui.html`, `src/ui.css`, `src/ui.js`) with CSP `script-src 'self'`
- Product CLI is `src/cli.js` (`agentbridge help|setup|doctor|start|remote`)
- Pairing: single-use code → HttpOnly device cookie; laptop Bearer is loopback-only
- ntfy sends a generic view link; GET and notification preview never approve

## Still to prove on a real device

- Locked-screen ntfy → inbox → approve/deny on the owner’s phone over cellular
- Two live sessions requesting approval at the same time
- Laptop sleep/wake while a tunnel is up
- Native Windows and macOS beyond unit tests (CI runs helper tests on those OSes)

## Out of scope

TypeScript/Fastify/React rewrite, lid-closed background launch, a cloud-hosted companion, and converting the tmux TUI into structured approval cards.
