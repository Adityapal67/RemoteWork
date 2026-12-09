# AgentBridge

**Control coding agents on your laptop from a paired phone.**

AgentBridge is a local Node.js companion for [Codex](https://developers.openai.com/codex/app-server/), [OpenCode](https://opencode.ai/docs/api), and other interactive CLIs. It starts or attaches to processes on your computer, stores session state in SQLite on disk, and serves a mobile-friendly dashboard. Agents never leave the laptop. There is no hosted backend and no extra monthly cost beyond the tools you already use.

[Features](#features) · [Architecture](#architecture) · [Quick start](#quick-start) · [Phone access](#connect-a-phone-with-a-temporary-cloudflare-tunnel) · [CLI mirror](#monitor-an-interactive-agent-cli-session) · [Commands](#commands-and-configuration)

---

## About

AgentBridge is the glue between:

- **Coding agents on a laptop** — Codex app-server, OpenCode HTTP API, or any interactive CLI inside `tmux`
- **A dashboard in the browser** — inbox, sessions, live terminal, settings
- **A paired phone over the internet** — Cloudflare Quick Tunnel or private Tailscale Serve
- **Attention alerts** — generic [ntfy](https://ntfy.sh) push notifications that open the dashboard, never the raw command text

It is built for one owner, one awake laptop, several concurrent sessions, and one paired phone. Closing the laptop lid or losing internet makes the dashboard unreachable. Offline phones cannot authorize work.

**Not a cloud agent host.** AgentBridge does not run models, store transcripts in the cloud, or expose the agent protocol port. The HTTP server binds to `127.0.0.1` only.

---

## Features

- **Dashboard tasks** — start Codex or OpenCode in a project folder, send follow-ups, and answer supported approval requests and agent questions
- **Live CLI mirror** — launch Codex, Claude Code, OpenCode, Gemini CLI, Aider, Crush, Goose, or a custom command in `tmux` and send text plus common keys from the phone
- **Pairing** — single-use 5-minute code exchanged for a 30-day HttpOnly device cookie; anonymous public access is rejected
- **Laptop token** — Bearer key required to mint pairing codes and revoke devices; generated locally, optional custom passphrase
- **Inbox + SSE** — pending requests and activity stream over server-sent events, with replay after reconnect
- **Notifications** — ntfy alerts for structured approvals and heuristic terminal permission prompts
- **Local SQLite** — sessions, events, requests, devices, pairings, and a notification outbox under `~/.agentbridge`
- **WSL, Linux, macOS, Windows** — dashboard and task adapters everywhere; live CLI mirror wherever `tmux` exists

---

## Architecture

Everything authoritative lives on the laptop. The phone is a thin, authenticated client of that companion.

```mermaid
flowchart LR
  subgraph Phone
    P[Paired browser]
    N[ntfy app]
  end

  subgraph Internet
    T[Cloudflare Quick Tunnel<br/>or Tailscale Serve]
    NTFY[ntfy.sh]
  end

  subgraph Laptop
    D[Laptop dashboard]
    C[AgentBridge companion<br/>127.0.0.1:4317]
    DB[(SQLite<br/>~/.agentbridge)]
    CX[codex app-server<br/>stdio JSON-RPC]
    OC[opencode serve<br/>loopback HTTP + SSE]
    TM[tmux session<br/>capture + send-keys]
  end

  D -->|Bearer token| C
  P -->|device cookie| T --> C
  C --> DB
  C --> CX
  C --> OC
  C --> TM
  C -->|generic alert| NTFY --> N
  N -->|open dashboard| P
```

### Two agent paths

| Path | How it starts | What the phone sees | Approvals |
|---|---|---|---|
| **Dashboard tasks** | **+ New task** in the UI | Session state, events, structured request cards | Codex app-server and OpenCode permission APIs |
| **Live CLI mirror** | `npm run cli:mobile` / `codex:mobile` | Raw `tmux` pane as text, plus a keypad | You inspect the TUI; heuristic ntfy only |

```mermaid
flowchart TB
  UI[Dashboard: New task]
  CLI[cli:mobile launcher]

  UI --> S[src/server.js]
  S --> CodexAdapter[Codex class<br/>spawn codex app-server]
  S --> OpenCodeAdapter[src/opencode.js<br/>spawn opencode serve]

  CLI --> TMUX[tmux new-session / attach]
  TMUX --> AgentCLI[codex / claude / opencode / …]
  S -->|capture-pane / send-keys| TMUX
```

### Pairing and auth

```mermaid
sequenceDiagram
  actor Laptop
  actor Phone
  participant Companion
  participant SQLite

  Laptop->>Companion: Bearer token + POST /api/pairing-code
  Companion->>SQLite: store code hash, 5 min TTL
  Companion-->>Laptop: code + QR (public URL)
  Phone->>Companion: POST /api/pair {code}
  Companion->>SQLite: consume code, insert device
  Companion-->>Phone: Set-Cookie agentbridge=… (30 days)
  Phone->>Companion: later requests with cookie
```

- **Laptop access** — loopback `Host` plus Bearer token (`~/.agentbridge/token`)
- **Phone access** — `Secure` (when not loopback), `HttpOnly`, `SameSite=Strict` cookie from a successful pair
- Writes check `Origin`. Pairing is rate-limited. A GET or an ntfy preview cannot approve anything.

### Data on disk

Default state directory: `~/.agentbridge` (override with `AGENTBRIDGE_STATE_DIR`). Mode `0700`.

| File | Role |
|---|---|
| `token` | Laptop access key |
| `config.json` | ntfy topic and public phone URL |
| `state.sqlite` | sessions, events, requests, devices, pairings, outbox |
| `cli.json` | Last launched tmux session metadata |

SQLite tables: `sessions`, `events` (pruned to about 5,000 rows), `requests`, `devices`, `pairings`, `outbox`. A session heartbeat is updated while its agent connection is live. After a companion restart, prior sessions are marked disconnected, pending requests become unavailable, and an in-flight dispatch is shown as outcome unknown rather than replayed.

### Repository layout

```
src/
  server.js         HTTP companion, SQLite, Codex adapter, SSE, pairing, ntfy
  ui.html           Single-page dashboard (Inbox, Sessions, Terminal, Settings)
  opencode.js       OpenCode HTTP adapter
  remote.js         cloudflared Quick Tunnel + companion launcher
  cli.js            setup and doctor
  cli-terminal.js   tmux launcher for interactive CLIs
  platform.js       OS detection, PATH lookups, project path conversion
scripts/
  install-cloudflared.mjs
  pairing-smoke.mjs
  stream-smoke.mjs
  terminal-smoke.mjs
```

### Runtime flow for a dashboard approval

1. Codex or OpenCode raises a permission or question on the live connection.
2. The companion inserts a `requests` row and an `outbox` row, then broadcasts over SSE.
3. ntfy gets a generic title/body plus a click URL to the dashboard (no command text, no tokens).
4. The phone opens the inbox, reviews the request, and POSTs approve/deny (or a question reply).
5. The companion claims the pending row, then replies on the originating agent connection.
6. Duplicate decisions return current state. Local and remote races have one winner.

---

## How it works

There are two ways to use agents through AgentBridge:

- **Dashboard tasks** — **+ New task** starts Codex or OpenCode in a project folder. The Codex adapter talks to the local `codex app-server` process; the OpenCode adapter starts a local `opencode serve` process and uses its HTTP API and event stream. Both support follow-up prompts. The dashboard can show and answer supported approval requests and agent questions.
- **Live CLI mirror** — `cli:mobile` launches an interactive CLI inside a `tmux` session and attaches your laptop terminal to it. AgentBridge reads the terminal screen and lets the paired browser send text and common keys. It mirrors the terminal as-is; it does not convert its prompts into structured approval cards.

The dashboard is served by the companion process and receives changes through a server-sent event stream. The server binds to `127.0.0.1`. For phone access, `npm run remote` starts a Cloudflare Quick Tunnel to that local server, or you can expose it privately with Tailscale Serve.

`npm run setup` creates a random ntfy topic for attention notifications. Alerts are generic and link to the dashboard; subscribe to the topic in the ntfy phone app. Notifications are sent for structured approval requests and for terminal screens that appear to contain a permission prompt. Terminal prompt detection is heuristic.

---

## Platform support

The companion, dashboard, pairing, notifications, and Codex/OpenCode task adapters are written to run on WSL, Linux, macOS, and native Windows.

| Platform | Dashboard, pairing, ntfy, **+ New task** | **Live agent CLI** mirror |
|---|---|---|
| WSL 2 on Windows | Yes (tested) | Yes (uses `tmux` in WSL) |
| Linux | Yes | Yes (uses `tmux`) |
| macOS | Yes | Yes (install `tmux`, for example with `brew install tmux`) |
| Windows 10/11 native | Yes | No: use WSL or **+ New task** |

The live CLI mirror requires `tmux`, which is not available natively on Windows. Windows-style `C:\...` project paths are converted to `/mnt/c/...` in WSL; `/mnt/c/...` paths are converted to Windows paths on native Windows.

For Cloudflare Quick Tunnel, install `cloudflared`. On Linux/WSL or Windows, you can download the supported build into `.tools/` with:

```bash
npm run setup:cloudflared
```

Use `npm run setup:cloudflared -- --force` to replace that download. The binary in `.tools/` is a per-machine download and is not committed. AgentBridge discovers `.tools/cloudflared` on Linux/WSL, macOS, and Windows, and otherwise uses `cloudflared` on your `PATH`. Tailscale Serve is an alternative that does not need `cloudflared`.

Run `npm run doctor` to see the detected platform, available agent CLIs, `tmux`, tunnel tools, and notification configuration.

---

## Quick start

Requires **Node.js 22.13** or newer. Use Codex or OpenCode for **+ New task**; install whichever CLI you want to launch for terminal mirroring.

```bash
git clone https://github.com/Adityapal67/RemoteWork.git
cd RemoteWork
npm ci
npm run setup
npm start
```

Open the printed loopback URL on the laptop (`http://127.0.0.1:4317` by default) and enter the printed token. If you set a custom local key, the server does not print it. Select Codex or OpenCode, choose a project folder, enter a task, and start it. Keep the companion process running while you use the dashboard.

The dashboard has four tabs:

- **Inbox** — pending approvals and questions, plus recent activity.
- **Sessions** — Codex/OpenCode tasks, state, heartbeat, and a follow-up prompt field.
- **Terminal** — the mirrored interactive agent CLI, with text input and common keys.
- **Settings** — laptop key, phone pairing, ntfy notifications, paired-device revocation, and system/dark/light theme choices.

The generated local token is the default. To replace it with a memorable key, run `npm run setup -- --local-key` in an interactive terminal. Enter and confirm a printable passphrase of 20–128 characters. The key is saved locally and takes effect after restarting AgentBridge. Do not pass the key as a command argument.

The dashboard event stream sends changes as they occur and can replay recent events after reconnecting. After a companion restart, prior sessions are marked disconnected, pending requests become unavailable, and a request that was being delivered is shown as outcome unknown rather than replayed.

---

## Connect a phone with a temporary Cloudflare tunnel

Install `cloudflared` as described in [Platform support](#platform-support), then start the tunnel and companion together:

```bash
npm run remote
```

The terminal prints a temporary HTTPS **Phone address** and, when using the generated default, the local AgentBridge token. Keep it open. On the laptop, open `http://127.0.0.1:4317`, enter the token or custom local key, and choose **Show phone pairing QR** in Settings. Scan the QR code with the phone camera. The phone opens the HTTPS address and pairs automatically. You can also enter the displayed code manually. Pairing codes work once and expire after five minutes.

The tunnel address changes when the tunnel restarts, so generate a new QR code to pair another phone or pair again. `npm run remote` updates the notification click link automatically; the ntfy topic stays the same. After pairing, tap **Enable ntfy notifications** on the phone to open the topic in the ntfy app and subscribe. Use **Send test notification** to check delivery.

The public page requires pairing before it can read sessions or submit decisions. This Quick Tunnel is a temporary access route. Keep the QR code, pairing code, and local key private.

---

## Connect through private Tailscale Serve

Install Tailscale on the laptop and phone and sign in to the same tailnet. Configure private HTTPS Serve on the machine running AgentBridge:

```bash
tailscale serve 4317
```

Serve prints a private HTTPS URL. When Tailscale runs on Windows and AgentBridge runs in WSL, verify that Windows can reach WSL's loopback port. If that bridge does not work, run Tailscale inside WSL. Use Serve rather than the public Funnel feature.

Save the URL for notification links:

```bash
npm run setup -- https://your-machine.your-tailnet.ts.net
```

Restart AgentBridge. On the laptop dashboard, choose **Show phone pairing QR** and scan it with the phone. After pairing, subscribe to ntfy from the phone's Settings tab. The topic remains the same across tunnel restarts. `npm run doctor` checks installed tools and notification configuration; it may report Tailscale missing when Tailscale runs on Windows rather than WSL.

---

## Monitor an interactive agent CLI session

The **Live agent CLI** panel mirrors a real interactive agent terminal through a local `tmux` session. This is separate from **+ New task**, which supports Codex and OpenCode through their app adapters.

Keep `npm run remote` running. In another terminal, launch the agent through AgentBridge from the project folder:

```bash
npm run cli:mobile -- claude /mnt/d/path/to/your/project
npm run cli:mobile -- opencode /mnt/d/path/to/your/project
npm run codex:mobile -- /mnt/d/path/to/your/project
```

Built-in CLI names are `codex`, `claude`, `opencode`, `gemini`, `aider`, `crush`, and `goose`. For another interactive command, use `--command`:

```bash
npm run cli:mobile -- --command "my-agent --flag" /path/to/project
npm run cli:mobile -- claude /mnt/d/project -- --model sonnet
```

Each built-in agent gets its own tmux session named `agentbridge-<agent>` (for example, `agentbridge-claude`), so agents can run side by side. The dashboard follows the most recently launched or reattached session using saved launcher metadata. Override the name with `--session <name>` or `AGENTBRIDGE_TMUX_SESSION`. Use `--dry-run` to print the resolved command without starting tmux.

The agent opens in the laptop terminal as usual and its screen appears in the paired phone dashboard. The phone keypad sends text, Enter, Escape, Tab, Up/Down, `1`/`2`/`3`, `y`, `n`, Ctrl-C, Ctrl-D, and Ctrl-L. To leave the agent running while detaching from the laptop terminal, press `Ctrl+B`, then `D`. Reattach by launching the same AgentBridge command again, or run `tmux attach -t agentbridge-claude` for the example session.

The launcher enables tmux mouse handling. On the laptop, scroll to enter tmux history, then press `q` or `Escape` to return to the agent. You can also press `Ctrl+B`, then `[` to enter copy mode and use Page Up and Page Down. The agent must be launched through this command; a terminal started outside tmux cannot be attached or mirrored afterward.

The phone shows the live TUI and lets you respond there; it does not turn interactive prompts into structured approval cards. ntfy prompt detection recognizes common Codex, Claude Code, and OpenCode prompts, but can miss prompts or send a false alert. Inspect the live screen before responding. Install `tmux` if missing (macOS: `brew install tmux`; Debian/Ubuntu or WSL: `sudo apt install tmux`).

---

## Commands and configuration

| Command | Purpose |
|---|---|
| `npm start` | Start the local dashboard and task companion |
| `npm run remote` | Start a Cloudflare Quick Tunnel and the companion |
| `npm run setup` | Configure the ntfy topic and optional phone URL |
| `npm run setup -- --local-key` | Set a custom local access key |
| `npm run doctor` | Check platform and available tools |
| `npm test` | Run pairing, stream, and terminal smoke scripts |
| `npm run setup:cloudflared` | Download a supported `cloudflared` build |
| `npm run cli:mobile -- ...` | Launch or attach to an interactive CLI through tmux |
| `npm run codex:mobile -- ...` | Shortcut for the Codex terminal launcher |
| `npm run smoke:pairing` | Check pairing, device cookie, and ntfy link behavior |
| `npm run smoke:stream` | Check event replay, heartbeat, and restart reconciliation |
| `npm run smoke:terminal` | Check CLI launch and terminal mirroring behavior |

### Environment

| Variable | Default | Purpose |
|---|---|---|
| `AGENTBRIDGE_STATE_DIR` | `~/.agentbridge` | Config, token, SQLite, CLI metadata |
| `AGENTBRIDGE_PORT` | `4317` | Loopback HTTP port |
| `AGENTBRIDGE_NTFY_TOPIC` | from `config.json` | Override ntfy topic |
| `AGENTBRIDGE_PUBLIC_URL` | from `config.json` | Phone origin used in QR codes and ntfy click URLs |
| `AGENTBRIDGE_TMUX_SESSION` | last launched / `agentbridge-codex` | tmux session to mirror |

`npm run setup` stores configuration in the state directory and creates a random ntfy topic if one does not already exist.

### HTTP surface (companion)

| Route | Who | Purpose |
|---|---|---|
| `GET /` | public | Dashboard HTML (APIs still require auth) |
| `GET /api/snapshot` | authenticated | Sessions, requests, event cursor |
| `GET /api/events` | authenticated | SSE live stream + replay |
| `POST /api/sessions` | authenticated | Start a Codex or OpenCode task |
| `POST /api/sessions/:id/stop` | authenticated | Stop a live Codex or OpenCode session |
| `POST /api/sessions/:id/turn` | authenticated | Follow-up prompt on a live session |
| `POST /api/requests/:id/decision` | authenticated | Approve, deny, or answer (`decision` in the JSON body) |
| `GET /api/terminal` | authenticated | Latest tmux capture |
| `POST /api/terminal/input` and `/key` | authenticated | Send text or an allowed key |
| `POST /api/pairing-code` | laptop token | Mint a 5-minute pairing code |
| `POST /api/pair` | public, rate-limited | Exchange code for device cookie |
| `GET /api/devices` | authenticated | List paired devices |
| `POST /api/devices/:id/revoke` | laptop token | Revoke a device |
| `GET /api/health` | authenticated | Companion health |
| `GET /api/notifications` | authenticated | ntfy subscribe URL |
| `POST /api/notifications/test` | authenticated | Send a test push |

---

## Security model

- Companion listens on loopback only. Remote reach is an explicit tunnel or Tailscale Serve.
- Phone pairing is single-use, time-boxed, and rate-limited. Device cookies are revocable.
- Laptop token never leaves the machine except when you type it into the local dashboard.
- ntfy payloads are generic. They do not include secrets, command text, diffs, or tokens.
- Notification links open the dashboard; they cannot approve a request by themselves.
- Agent credentials and model traffic stay in the same environment you already use for those CLIs.

Treat the Cloudflare Quick Tunnel URL like a public ingress to a private app. Pair only from devices you own. Prefer Tailscale Serve when the phone and laptop can share a tailnet.

---

## Current limits

- The public Cloudflare route was checked for anonymous rejection and paired access. Locked-screen notification and approval still need a real phone test.
- OpenCode startup, authentication, and session creation were checked with version 2.3.2. A real OpenCode permission and reply still need a controlled test.
- A completed Codex permission round trip was reported for an earlier local build. Question replies and follow-up turns need controlled tests.
- Pending requests are tied to a live agent connection. They become unavailable after a companion restart; decisions interrupted while being sent are marked outcome unknown.
- Approval buttons inside notifications and automatic background startup are not implemented.
- The macOS and native Windows code paths are present, but only WSL 2/Linux has been exercised. Run `npm run doctor` and the smoke scripts on a new OS before relying on it.
- The interactive CLI mirror requires `tmux` and the `cli:mobile` launcher. The laptop must stay awake and online.

See [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md) for the detailed acceptance criteria.

---

## Development

Requires Node.js `>=22.13` (uses `node:sqlite`). After `npm ci`:

```bash
npm start                 # companion on 127.0.0.1:4317
npm test                  # pairing + stream + terminal smokes (needs tmux)
npm run doctor
```

Protocol references: [Codex app-server](https://developers.openai.com/codex/app-server/), [OpenCode API](https://opencode.ai/docs/api), [OpenCode permissions](https://opencode.ai/docs/permissions), [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve), [ntfy publish](https://docs.ntfy.sh/publish/).
