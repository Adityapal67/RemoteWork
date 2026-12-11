# Architecture

AgentBridge is a local Node.js companion. Agent processes, SQLite, and credentials stay on the laptop. The phone is a paired client of that companion.

```mermaid
flowchart LR
  subgraph Laptop
    UI[Dashboard HTML/CSS/JS]
    HTTP[HTTP server 127.0.0.1:4317]
    DB[(SQLite WAL)]
    Codex[codex app-server]
    OC[opencode serve]
    Tmux[tmux CLI mirror]
    HTTP --> UI
    HTTP --> DB
    HTTP --> Codex
    HTTP --> OC
    HTTP --> Tmux
  end
  Phone[Paired phone browser] -->|device cookie| Tunnel[Cloudflare Quick Tunnel or Tailscale]
  Tunnel --> HTTP
  Ntfy[ntfy.sh] -->|view link only| Phone
  HTTP -->|generic alert| Ntfy
```

## Adapters

- **Codex** talks JSON-RPC to `codex app-server`. Token deltas stay in memory until `item/completed`. Unknown methods go to the inbox as dismiss-only cards.
- **OpenCode** starts `opencode serve` on a free loopback port, authenticates with the printed server password, and follows `/api/event`.
- **tmux** captures the pane and sends allowlisted keys. It does not turn TUI prompts into structured approval cards.

## State

Default directory `~/.agentbridge` (`AGENTBRIDGE_STATE_DIR`):

| File | Purpose |
|---|---|
| `token` | Laptop access key (mode 0600) |
| `state.sqlite` | Sessions, events, requests, devices, pairings, ntfy outbox |
| `config.json` | ntfy topic, optional public URL |
| `cli.json` | Last tmux launcher metadata |

At most three live agent sessions may run. `POST /api/sessions/:id/stop` sends SIGTERM to the adapter process.
