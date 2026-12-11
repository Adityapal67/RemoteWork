# AgentBridge

<<<<<<< HEAD
**Run coding agents on your computer. Check in from your phone.**

AgentBridge is a local Node.js dashboard for starting Codex and OpenCode tasks, following their progress, and responding to supported requests from a browser. It can also mirror an interactive agent CLI through `tmux`.

![Node.js 22.13+](https://img.shields.io/badge/Node.js-22.13%2B-339933?logo=node.js&logoColor=white) ![License not set](https://img.shields.io/badge/license-not%20set-lightgrey) ![Status](https://img.shields.io/badge/status-early%20development-orange)

## At a glance

| | |
|---|---|
| **Dashboard tasks** | Start Codex or OpenCode, follow progress, send follow-up prompts, respond to supported approvals and questions. |
| **Live CLI** | Mirror an interactive CLI through `tmux`; send text and common keys from a paired browser. |
| **Phone access** | Pair a browser using a one-time QR code, then connect through a temporary Cloudflare tunnel or private Tailscale Serve. |
| **Notifications** | Optional ntfy alerts for supported requests and likely terminal prompts. |
| **Local data** | Session history and settings live in SQLite under `~/.agentbridge`. |

```mermaid
flowchart LR
  A[Codex / OpenCode / CLI] <--> B[AgentBridge on your computer]
  B <--> C[Local browser]
  B <--> D[Paired phone browser]
  D -. optional alerts .-> E[ntfy]
```

AgentBridge binds to `127.0.0.1` by default. Phone access goes through a tunnel or your private tailnet; the phone must pair before accessing session data.

## Start

Requires **Node.js 22.13+** and a local Codex or OpenCode CLI for dashboard tasks.

```bash
=======
Approve Codex and OpenCode from your laptop or a paired phone. Agents, keys, and files stay on your computer.

![AgentBridge](docs/social-preview.svg)

AgentBridge is a local companion process. It starts or attaches to coding agents on this machine, stores session state in SQLite, and serves a phone-friendly dashboard on loopback. It does not host agents in the cloud.

License: MIT. Requires Node.js 22.13 or newer.

**Docs:** [architecture](docs/architecture.md) · [HTTP API](docs/http-api.md) · [security](docs/security.md) · [configuration](docs/configuration.md) · [changelog](CHANGELOG.md)

## What you get

- **Inbox** — command, file-change, and question cards you can approve or answer
- **Sessions** — start Codex or OpenCode in a project folder, follow up, and stop a run
- **Terminal** — mirror an interactive CLI launched through tmux
- **Phone pairing** — QR code over a Cloudflare Quick Tunnel or private Tailscale Serve
- **ntfy alerts** — generic “open the dashboard” links, never one-tap approve

## Start in two minutes

```bash
git clone https://github.com/Adityapal67/RemoteWork.git
cd RemoteWork
>>>>>>> cf36af48b540361db8e6986647e5381a58ac527a
npm ci
npx agentbridge setup
npx agentbridge start --show-token
```

<<<<<<< HEAD
Open the local URL printed in the terminal. For a temporary phone link, install `cloudflared` and run `npm run remote`. The dashboard offers a pairing QR code in Settings.

## Platform support

| Platform | Dashboard and tasks | Live CLI mirror |
|---|---:|---:|
| WSL 2 | Yes | Yes (`tmux`) |
| Linux | Yes | Yes (`tmux`) |
| macOS | Yes | Yes (`tmux`) |
| Windows 10/11 native | Yes | No; use WSL |

The platform code supports all four environments. WSL 2/Linux are the platforms exercised so far; see current limits below.

## Useful commands

| Command | What it does |
|---|---|
| `npm start` | Start the local dashboard |
| `npm run remote` | Start a Cloudflare Quick Tunnel and dashboard |
| `npm run doctor` | Check detected tools and configuration |
| `npm run setup:cloudflared` | Download a supported `cloudflared` build on Linux/WSL or Windows |
| `npm run cli:mobile -- claude /path/to/project` | Launch an interactive CLI in a monitored `tmux` session |
| `npm run smoke:pairing` | Check pairing and device access behavior |
| `npm run smoke:stream` | Check event replay and restart handling |
| `npm run smoke:terminal` | Check CLI launch and mirroring |

Other built-in CLI names include `codex`, `opencode`, `gemini`, `aider`, `crush`, and `goose`. The CLI mirror requires `tmux` and an agent launched through AgentBridge.
=======
1. Open the printed `http://127.0.0.1:4317` URL on this computer.
2. Paste the laptop access key into **Connect this browser**.
3. Open **Sessions** → **+ New task**, pick Codex or OpenCode, and start work.

Keep the companion process running while you use the dashboard. The generated key lives in `~/.agentbridge/token`. A custom passphrase is `npx agentbridge setup --local-key` (interactive, 20–128 characters).

After a global install, the same commands are `agentbridge setup`, `agentbridge start`, and `agentbridge doctor`.

## Connect a phone

**Temporary public HTTPS** (Cloudflare Quick Tunnel):

```bash
npm run setup:cloudflared    # once, if cloudflared is not on PATH
npx agentbridge remote
```

Keep that terminal open. On the laptop dashboard, open **Settings → Show pairing QR** and scan it with the phone. Pairing codes work once and expire in five minutes. The tunnel hostname changes on restart, so generate a new QR to pair again.

**Private HTTPS** (Tailscale Serve on the same tailnet):

```bash
tailscale serve 4317
npx agentbridge setup -- https://your-machine.your-tailnet.ts.net
npx agentbridge start
```

Then show the pairing QR from the laptop. Prefer Serve over Funnel. After pairing, tap **Enable ntfy notifications** on the phone and send a test alert.

## Monitor an interactive CLI

Keep the dashboard running. In another terminal, from the project folder:

```bash
npm run cli:mobile -- claude .
npm run cli:mobile -- opencode .
npm run codex:mobile -- .
```

Built-in names: `codex`, `claude`, `opencode`, `gemini`, `aider`, `crush`, `goose`. Other commands use `--command`. Detach with `Ctrl+B`, then `D`. This tab mirrors the TUI; it does not turn prompts into Inbox cards.

## Commands

| Command | Purpose |
|---|---|
| `agentbridge start` | Local dashboard on `127.0.0.1:4317` |
| `agentbridge start --show-token` | Same, and print the laptop key |
| `agentbridge setup` | ntfy topic and optional phone URL |
| `agentbridge setup --local-key` | Replace the generated laptop key |
| `agentbridge doctor` | Platform, agent CLIs, tmux, tunnel tools |
| `agentbridge remote` | Cloudflare Quick Tunnel plus the dashboard |
| `agentbridge help` | Product usage |
| `npm run setup:cloudflared` | Download a supported `cloudflared` build |
| `npm run cli:mobile -- …` | Launch or attach a tmux-backed CLI |
| `npm test` | Unit helpers plus pairing, stream, and terminal smokes |

`npm start` and `npm run remote` still work. Environment variables are listed in [configuration](docs/configuration.md). State defaults to `~/.agentbridge`.

## How it works

- **Dashboard tasks** — **+ New task** starts Codex (`codex app-server`) or OpenCode (`opencode serve`) in a project folder. Both support follow-up prompts. At most three live sessions. Each card has **Stop**.
- **Live CLI mirror** — `cli:mobile` runs the agent in tmux and streams the pane to the phone. The laptop must stay awake.
- **Auth** — loopback uses the laptop Bearer key. A phone needs a paired device cookie (`__Secure-agentbridge` on HTTPS, 7 days, rotated about daily). Pairing is rate-limited per IP.
- **Notifications** — ntfy topic is stable across tunnel restarts. Click URLs open the inbox; GET never approves.

## Platform support

| Platform | Dashboard, pairing, ntfy, **+ New task** | **Live CLI** mirror |
|---|---|---|
| WSL 2 on Windows | Yes (tested) | Yes (`tmux` in WSL) |
| Linux | Yes | Yes (`tmux`) |
| macOS | Yes | Yes (`brew install tmux`) |
| Windows 10/11 native | Yes | No: use WSL or **+ New task** |

Windows `C:\…` project paths map to `/mnt/c/…` in WSL and the reverse on native Windows.

## Architecture

```mermaid
flowchart LR
  Phone[Paired phone] --> Tunnel[Quick Tunnel or Tailscale]
  Tunnel --> HTTP[AgentBridge :4317]
  Laptop[Laptop browser] --> HTTP
  HTTP --> SQLite[(SQLite)]
  HTTP --> Codex[codex app-server]
  HTTP --> OpenCode[opencode serve]
  HTTP --> Tmux[tmux]
  HTTP --> Ntfy[ntfy.sh]
```

Dashboard CSS and JS are same-origin files (`/ui.css`, `/ui.js`) so Content-Security-Policy can omit `unsafe-inline`.
>>>>>>> cf36af48b540361db8e6986647e5381a58ac527a

## Real limits and behavior

<<<<<<< HEAD
- Pairing codes expire after **5 minutes** and can be used once. Paired browser cookies last **30 days**.
- Pairing is rate limited after **8 failed attempts in one minute**.
- The event database keeps about **5,000 recent events**; older events are pruned.
- Agent sessions and requests depend on a live local connection. After a companion restart, sessions are marked disconnected and pending requests unavailable. An interrupted decision is marked as outcome unknown.
- Terminal prompt alerts use pattern matching. They can miss a prompt or alert on the wrong screen; check the live terminal before responding.
- The project includes macOS and native Windows support paths, but those environments have not been exercised yet. Windows native does not support the `tmux` mirror.
- Locked-screen phone notifications and some real approval/reply flows still need controlled device and provider testing.

## Configuration

State and configuration are stored in `~/.agentbridge` by default. Set `AGENTBRIDGE_STATE_DIR` to use another directory. The local server uses port **4317** by default; `AGENTBRIDGE_PORT` changes it. `npm run setup` creates an ntfy topic for optional notifications.

See [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md) for detailed acceptance criteria.

## Good additions for a future README update

- A short phone screenshot or recorded demo showing the real dashboard and terminal mirror.
- A tested compatibility table with the exact Node.js, Codex, OpenCode, OS, and `tmux` versions used.
- A small setup troubleshooting section for common `doctor` results and tunnel issues.
- A security note describing the local key, pairing, and network exposure in plain language.
- A license file and a link here once the project’s license is chosen.
=======
- Locked-screen notification and approval still need a real phone test.
- OpenCode permission and Codex question/follow-up round trips need controlled tests on current CLIs.
- Pending requests become unavailable after a companion restart.
- Approval buttons inside notifications and automatic background startup are not implemented.
- macOS and native Windows code paths exist; helper tests run there in CI. Full smoke is exercised on Linux.

See [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md) for remaining device checks.
>>>>>>> cf36af48b540361db8e6986647e5381a58ac527a
