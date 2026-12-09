# AgentBridge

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
npm ci
npm run setup
npm start
```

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

## Real limits and behavior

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
