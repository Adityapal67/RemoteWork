# AgentBridge

AgentBridge is a local Node.js companion for running coding agents on your computer and monitoring them from a browser on your laptop or paired phone. It does not host agents: it starts or attaches to local agent processes, stores session state locally, and serves a mobile friendly dashboard.

License: MIT. Requires Node.js 22.13 or newer.

Further reading: [architecture](docs/architecture.md), [HTTP API](docs/http-api.md), [security](docs/security.md), [configuration](docs/configuration.md), [changelog](CHANGELOG.md).

## How it works

There are two ways to use agents through AgentBridge:

- **Dashboard tasks** — **+ New task** starts Codex or OpenCode in a project folder. The Codex adapter talks to the local `codex app-server` process; the OpenCode adapter starts a local `opencode serve` process and uses its HTTP API and event stream. Both support follow-up prompts. The dashboard can show and answer supported approval requests and agent questions.
- **Live CLI mirror** — `cli:mobile` launches an interactive CLI inside a `tmux` session and attaches your laptop terminal to it. AgentBridge reads the terminal screen and lets the paired browser send text and common keys. It mirrors the terminal as-is; it does not convert its prompts into structured approval cards.

The dashboard is served by the companion process and receives changes through a server-sent event stream. Session details, requests, devices, and activity are stored in SQLite on the laptop. The default state directory is `~/.agentbridge`; set `AGENTBRIDGE_STATE_DIR` to use another directory. A session heartbeat is updated while its agent connection is active.

The server binds to `127.0.0.1`. For phone access, `npm run remote` starts a Cloudflare Quick Tunnel to that local server, or you can expose it privately with Tailscale Serve. The phone must pair before it can read session data or submit decisions. Pairing uses a single-use code that expires after five minutes; the browser receives a device cookie that lasts 7 days and is rotated about once per day. The laptop access key is required to create pairing codes and revoke devices. Startup hides that key unless you pass `--show-token` or set `AGENTBRIDGE_SHOW_TOKEN=1`.

`npm run setup` creates a random ntfy topic for attention notifications. Alerts are generic and link to the dashboard; subscribe to the topic in the ntfy phone app. Notifications are sent for structured approval requests and for terminal screens that appear to contain a permission prompt. Terminal prompt detection is heuristic.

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

## Start locally

Requires Node.js 22.13 or newer. Use Codex or OpenCode for **+ New task**; install whichever CLI you want to launch for terminal mirroring. Run:

```bash
npm ci
npm run setup
npm start
```

The same entry points work as `npx agentbridge setup`, `npx agentbridge start`, and `npx agentbridge doctor` after install.

Open the printed loopback URL on the laptop and enter the laptop access key. The generated token is stored in `~/.agentbridge/token`. Restart with `npm start -- --show-token` to print it. If you set a custom local key, the server does not print it. Select Codex or OpenCode, choose a project folder, enter a task, and start it. Keep the companion process running while you use the dashboard. Each Sessions card has a Stop control (`POST /api/sessions/:id/stop`). At most three live agent sessions may run at once.

The dashboard has four tabs:

- **Inbox** — pending approvals and questions, plus recent activity.
- **Sessions** — Codex/OpenCode tasks, state, heartbeat, and a follow-up prompt field.
- **Terminal** — the mirrored interactive agent CLI, with text input and common keys.
- **Settings** — laptop key, phone pairing, ntfy notifications, paired-device revocation, and system/dark/light theme choices.

The generated local token is the default. To replace it with a memorable key, run `npm run setup -- --local-key` in an interactive terminal. Enter and confirm a printable passphrase of 20–128 characters. The key is saved locally and takes effect after restarting AgentBridge. Do not pass the key as a command argument.

The dashboard event stream sends changes as they occur and can replay recent events after reconnecting. Recent activity is saved in the local database; older events are periodically pruned to keep about 5,000. After a companion restart, prior sessions are marked disconnected, pending requests become unavailable, and a request that was being delivered is shown as outcome unknown rather than replayed.

## Connect a phone with a temporary Cloudflare tunnel

Install `cloudflared` as described in [Platform support](#platform-support), then start the tunnel and companion together:

```bash
npm run remote
```

The terminal prints a temporary HTTPS **Phone address** and, when using the generated default, the local AgentBridge token. Keep it open. On the laptop, open `http://127.0.0.1:4317`, enter the token or custom local key, and choose **Show phone pairing QR** in Settings. Scan the QR code with the phone camera. The phone opens the HTTPS address and pairs automatically. You can also enter the displayed code manually. Pairing codes work once and expire after five minutes.

The tunnel address changes when the tunnel restarts, so generate a new QR code to pair another phone or pair again. `npm run remote` updates the notification click link automatically; the ntfy topic stays the same. After pairing, tap **Enable ntfy notifications** on the phone to open the topic in the ntfy app and subscribe. Use **Send test notification** to check delivery.

The public page requires pairing before it can read sessions or submit decisions. This Quick Tunnel is a temporary access route. Keep the QR code, pairing code, and local key private.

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

The agent opens in the laptop terminal as usual and its screen appears in the paired phone dashboard. The phone keypad sends text, Enter, Escape, Tab, Up/Down, `1`/`2`/`3`, `y`, and `n`. To leave the agent running while detaching from the laptop terminal, press `Ctrl+B`, then `D`. Reattach by launching the same AgentBridge command again, or run `tmux attach -t agentbridge-claude` for the example session.

The launcher enables tmux mouse handling. On the laptop, scroll to enter tmux history, then press `q` or `Escape` to return to the agent. You can also press `Ctrl+B`, then `[` to enter copy mode and use Page Up and Page Down. The agent must be launched through this command; a terminal started outside tmux cannot be attached or mirrored afterward.

The phone shows the live TUI and lets you respond there; it does not turn interactive prompts into structured approval cards. ntfy prompt detection recognizes common Codex, Claude Code, and OpenCode prompts, but can miss prompts or send a false alert. Inspect the live screen before responding. Install `tmux` if missing (macOS: `brew install tmux`; Debian/Ubuntu or WSL: `sudo apt install tmux`).

## Commands and configuration

| Command | Purpose |
|---|---|
| `npm start` | Start the local dashboard and task companion |
| `npm run remote` | Start a Cloudflare Quick Tunnel and the companion |
| `npm run setup` | Configure the ntfy topic and optional phone URL |
| `npm run setup -- --local-key` | Set a custom local access key |
| `npm run doctor` | Check platform and available tools |
| `npm run setup:cloudflared` | Download a supported `cloudflared` build |
| `npm run cli:mobile -- ...` | Launch or attach to an interactive CLI through tmux |
| `npm run codex:mobile -- ...` | Shortcut for the Codex terminal launcher |
| `npm test` | Unit helpers plus pairing, stream, and terminal smokes |
| `npm run test:unit` | Helper unit tests only |
| `npm run smoke:pairing` | Check pairing, device cookie, and ntfy link behavior |
| `npm run smoke:stream` | Check event replay, heartbeat, and restart reconciliation |
| `npm run smoke:terminal` | Check CLI launch and terminal mirroring behavior |

The default state directory is `~/.agentbridge`. Set `AGENTBRIDGE_STATE_DIR` to change it. The companion also reads `AGENTBRIDGE_PORT` (default `4317`), `AGENTBRIDGE_NTFY_TOPIC`, `AGENTBRIDGE_PUBLIC_URL`, `AGENTBRIDGE_TMUX_SESSION`, and `AGENTBRIDGE_SHOW_TOKEN`. `npm run setup` stores configuration in the state directory and creates a random ntfy topic if one does not already exist.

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

The dashboard CSS and JS are separate same-origin files (`/ui.css`, `/ui.js`) so Content-Security-Policy can omit `unsafe-inline`. ntfy alerts are generic view links; they never POST an approval.

## Current limits

- The public Cloudflare route was checked for anonymous rejection and paired access. Locked-screen notification and approval still need a real phone test.
- OpenCode startup, authentication, and session creation were checked with version 2.3.2. A real OpenCode permission and reply still need a controlled test.
- A completed Codex permission round trip was reported for an earlier local build. Question replies and follow-up turns need controlled tests.
- Pending requests are tied to a live agent connection. They become unavailable after a companion restart; decisions interrupted while being sent are marked outcome unknown.
- Approval buttons inside notifications and automatic background startup are not implemented.
- The macOS and native Windows code paths are present, but only WSL 2/Linux has been exercised. Run `npm run doctor` and the smoke scripts on a new OS before relying on it.
- The interactive CLI mirror requires `tmux` and the `cli:mobile` launcher. The laptop must stay awake and online.

See [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md) for the detailed acceptance criteria.
