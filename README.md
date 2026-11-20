# AgentBridge

AgentBridge runs Codex or OpenCode on your laptop. A paired phone browser can view activity and answer supported requests. SQLite stays local. For phone access, use the built-in temporary Cloudflare tunnel or private Tailscale Serve. ntfy sends attention notifications.

## Start locally

Requires Node.js 22 or newer and Codex CLI or OpenCode CLI. The adapters were developed with Codex 0.170.0 and OpenCode 2.3.2. In WSL, run:

```bash
cd /mnt/d/AgentBridge
npm ci
npm run setup
npm start
```

Open the printed loopback URL on the laptop and enter the printed token. Select an agent and a project path in WSL form, enter a task, and start it. Keep the companion process running. State and configuration are in `~/.agentbridge` unless `AGENTBRIDGE_STATE_DIR` is set.

The dashboard receives a live event stream. Activity, pending requests, and session state update as soon as the server records them, and each session shows a heartbeat so a quiet task is distinguishable from a lost connection. After a companion restart, old sessions show as disconnected and pending requests become unavailable; a request that was mid-delivery is shown as outcome unknown rather than replayed. Run `npm run smoke:stream` to check streaming, replay, heartbeat fields, and restart reconciliation against a temporary database.

The generated local token is the default. To replace it with a memorable local key, run `npm run setup -- --local-key` in an interactive terminal. Enter and confirm a printable passphrase of at least 20 characters. The key is saved locally and takes effect after restarting AgentBridge. Do not pass the key as a command argument.

## Connect an Android phone without Tailscale

Disconnect Tailscale on the phone. AgentBridge includes a local `cloudflared` binary for WSL. Start the public tunnel and companion together:

```bash
cd /mnt/d/AgentBridge
npm run remote
```

The terminal prints a temporary HTTPS **Phone address** and, when using the generated default, a local AgentBridge token. Keep the terminal open. In a laptop browser open `http://127.0.0.1:4317`, enter the token or your custom local key, and click **Show phone pairing QR**. Scan the QR code with the phone camera. The phone browser opens the current HTTPS address and pairs automatically. The QR code works once and expires after five minutes; the paired browser cookie lasts 30 days. You can still enter the displayed code manually if scanning is unavailable.

The address changes every time the tunnel restarts, so generate a fresh QR code for a new phone pairing. `npm run remote` updates the notification link automatically. The ntfy topic remains the same. After pairing, tap **Enable ntfy notifications** on the phone to open the topic in the ntfy app and subscribe once. Use **Send test notification** to check delivery. The public page requires pairing before it can read sessions or submit decisions. This quick tunnel is a temporary personal-access option. Do not share the QR code, pairing code, or local key.

## Connect through private Tailscale Serve

Install Tailscale on the laptop and phone, signed in to the same tailnet. Configure private HTTPS Serve on the machine running AgentBridge:

```bash
tailscale serve 4317
```

Serve prints a private HTTPS URL. When Tailscale runs on Windows and AgentBridge runs in WSL, verify that Windows reaches WSL's loopback port. If that bridge does not work, run Tailscale inside WSL. Use Serve rather than the public Funnel feature.

Set the notification click URL with the exact Serve URL:

```bash
npm run setup -- https://your-machine.your-tailnet.ts.net
```

Restart AgentBridge. On the laptop dashboard click **Show phone pairing QR** and scan it with the phone. The QR code expires after five minutes and works once. After pairing, tap **Enable ntfy notifications** on the phone and subscribe in the ntfy app. Notifications contain a generic alert and a link. The action details appear after you open the paired dashboard. The subscription remains on the same topic across tunnel restarts.

`npm run doctor` checks installed tools and notification configuration. It may report Tailscale missing when Tailscale runs on Windows rather than WSL.

## Monitor an interactive agent CLI session

The **Live agent CLI** panel mirrors a real interactive agent terminal through a local `tmux` session. This is separate from **＋ New task**, which starts a task through AgentBridge's Codex or OpenCode app adapter.

Keep `npm run remote` running. In another WSL terminal, launch the agent through AgentBridge from your project folder:

```bash
cd /mnt/d/AgentBridge
npm run cli:mobile -- claude /mnt/d/path/to/your/project
npm run cli:mobile -- opencode /mnt/d/path/to/your/project
npm run codex:mobile -- /mnt/d/path/to/your/project
```

Built-in agent names are `codex`, `claude`, `opencode`, `gemini`, `aider`, `crush`, and `goose`. Use `--command "my-agent --flag"` for any other interactive CLI. Extra agent flags go after `--`:

```bash
npm run cli:mobile -- claude /mnt/d/project -- --model sonnet
```

Each agent gets its own tmux session named `agentbridge-<agent>` (for example `agentbridge-claude`), so agents can run side by side. The dashboard shows the most recently launched one, using the launcher's saved metadata, and the panel title reports the detected agent. Override the name with `--session <name>` or `AGENTBRIDGE_TMUX_SESSION`. Use `--dry-run` to print the resolved command without starting tmux.

The agent opens in the laptop terminal as usual and its screen appears in the paired phone dashboard. The phone can send reviewed text, Enter, Escape, Tab, arrows, page keys, digits, `y`, or `n` keys. Claude Code menus usually accept `1`/`2`/`3` or Enter. To leave the agent running while detaching from the laptop terminal, press `Ctrl+B`, then `D`. Reattach with `tmux attach -t agentbridge-claude`.

The launcher enables tmux mouse handling for its session. On the laptop, scroll the mouse wheel to enter tmux history, then press `q` or `Escape` to return to the agent. You can also press `Ctrl+B`, then `[` to enter tmux copy mode and use `Page Up` and `Page Down`.

The agent must be launched through this command; a terminal started outside `tmux` cannot be attached or mirrored afterward. The phone shows the live TUI and lets you respond there; it does not turn interactive prompts into structured approval cards. ntfy prompt detection recognizes common Codex, Claude Code, and OpenCode prompts, but it is heuristic and may miss prompts or send a false alert, so inspect the live screen before responding. Install `tmux` in WSL if needed.

ntfy alerts are sent for AgentBridge approval requests and for live agent CLI screens that look like permission prompts. Ordinary agent messages do not trigger an alert. If an alert does not arrive, use **Send test notification** on the paired dashboard to distinguish delivery from prompt detection.

## Current limits

- The Cloudflare route was tested over the internet for anonymous rejection and paired access. A locked-screen notification and approval still need a real phone test.
- OpenCode startup, authentication, and session creation were tested on 2.3.2. A real OpenCode permission and reply still need a controlled test.
- A completed Codex permission round trip was reported by the user for the previous local build. Question replies and follow-up turns need controlled tests.
- Saved pending Codex requests become unavailable after a companion restart because their original live RPC connection is gone.
- Direct approval buttons inside notifications and automatic background startup are not installed.
- The interactive CLI mirror requires the `cli:mobile` launcher; the ntfy detector is best-effort and the displayed prompt must be reviewed before sending a response.
- The laptop must stay awake and online.

The detailed acceptance criteria are in [IMPLEMENTATION-PLAN.md](IMPLEMENTATION-PLAN.md).
