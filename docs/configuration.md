# Configuration

Environment variables override files in the state directory.

| Variable | Default | Purpose |
|---|---|---|
| `AGENTBRIDGE_STATE_DIR` | `~/.agentbridge` | Token, SQLite, config |
| `AGENTBRIDGE_PORT` | `4317` | Loopback listen port |
| `AGENTBRIDGE_NTFY_TOPIC` | `config.json` `ntfyTopic` | ntfy topic |
| `AGENTBRIDGE_NTFY_URL` | `https://ntfy.sh` | ntfy server origin (`config.json` `ntfyUrl`) |
| `AGENTBRIDGE_PUBLIC_URL` | saved non-trycloudflare URL | Phone origin for QR and ntfy Click |
| `AGENTBRIDGE_TMUX_SESSION` | `agentbridge-codex` | Preferred tmux session name |
| `AGENTBRIDGE_SHOW_TOKEN` | unset | Print the laptop token at startup when `1` |
| `GITHUB_TOKEN` | unset | Optional token for `setup:cloudflared` GitHub API |

`npm run setup` writes `config.json` (mode 0600) and creates a random ntfy topic when missing. `npm run setup -- --local-key` replaces `token` in an interactive terminal. `npm start -- --show-token` prints the generated token once.

Temporary trycloudflare hostnames are not reused across restarts; `AGENTBRIDGE_PUBLIC_URL` from `npm run remote` wins for that process.
