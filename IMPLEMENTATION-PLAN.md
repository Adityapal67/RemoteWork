# AgentBridge implementation handoff

## Connectivity update

The owner's Android phone loses general internet access whenever Tailscale connects. AgentBridge now supports a temporary Cloudflare Quick Tunnel through `npm run remote`. The companion remains on loopback and the phone uses normal mobile internet. The tunnel URL changes after restart and the launcher updates the configured ntfy click URL. Anonymous API access is rejected and a single-use pairing code creates a browser session. The public route was tested for anonymous rejection and paired access. Locked-phone notifications and actual approvals still need the owner's Android device. Tailscale Serve remains an optional private route.

Build for one owner, one awake laptop, several concurrent sessions and one paired phone. Keep agent execution, credentials and SQLite on the laptop. Target zero additional monthly hosting expense for personal use within service limits. Model usage and connectivity still cost whatever the owner already pays.

## Release contract

From a laptop CLI the owner selects a trusted project, enters a task, watches activity and can answer locally. Closing this CLI leaves the companion running. Over cellular the paired phone shows the same sessions, last observed activity, time and connection health. An attention notification opens the current request. One tap on Approve once inside that authenticated page answers the original request. A separate form handles agent questions. Both clients show the actual outcome. Direct approval inside the notification is a later feature requiring separate platform and authentication tests.

### Existing interactive Codex CLI monitor (new MVP path)

For work started in the interactive Codex TUI, launch Codex inside the named local `tmux` session using `npm run codex:mobile -- <project-path>`. AgentBridge mirrors the live terminal screen to its paired phone dashboard and sends user-reviewed text or a limited set of keys back to that same TUI. A heuristic ntfy alert links to the terminal view when visible text resembles a permission prompt. This path does not attach to terminals already running outside tmux, and the alert detector is not authoritative. The phone user must inspect the actual TUI before responding. A later iteration can add a real terminal emulator and provider-specific structured approval support.

## Build order and gates

1. **Prove Codex locally.** Installed CLI observed during review was 0.170.0 and labels App Server experimental. Generate schemas from the binary, record the tested version and launch a child over stdio from the companion. Implement initialization, project selection, thread creation, first prompt, subsequent turns, notifications, server requests and shutdown. In a disposable project use a harmless operation that actually prompts under the configured policy. Exercise approve and deny, capture sanitized protocol fixtures and check a visible outcome. Preserve the user's sandbox and approval settings. Fail clearly on incompatible versions or policy. A mock passing cannot close this gate.
2. **Prove remote reach and push early.** Serve a minimal local page on loopback and expose only that page through private Tailscale Serve HTTPS. On Windows/WSL first test which environment owns the agent and which owns Serve. Verify the proxy can reach the loopback listener after WSL restarts. Pair the phone and turn Wi-Fi off. Send one generic ntfy alert with a link to the private inbox. Test with the phone locked and dashboard closed. Measure observed delay and verify the page opens in the paired browser. Record OS, VPN and notification settings. Never expose the agent protocol port.
3. **Implement durable sessions and approvals.** One TypeScript companion owns the agent processes. CLI and mobile dashboard both call it. Store sessions, turns, ordered events, requests, device sessions and a notification outbox in SQLite. Commit a request, event and outbox entry together. Namespace native request IDs by adapter connection generation and session/turn where available. Give each request a unique public ID and immutable action details. Atomically claim a pending request on authenticated POST before replying on its originating connection. Duplicate decisions return current state. A local and remote race has one winner. If a crash makes delivery ambiguous, mark unknown and reconcile only against authoritative provider state. Never replay blindly. Mark unreachable old requests unavailable. A saved thread is history, not proof its pending RPC survived.
4. **Implement the phone and CLI views.** Fastify serves a same-origin React dashboard, snapshot API, SSE stream and decision/input endpoints. A snapshot includes a database event cursor. Replay events strictly after that cursor, deduplicate by ID and reload a snapshot if history expired. Show provider-reported activity, last event time, heartbeat and pending action separately. A quiet test run remains quiet. A missing heartbeat means connection lost. Distinguish decision submitted, provider-confirmed resolution, subsequent progress and turn completion. Show exact command, directory, scope or diff before approval. Unsupported request types must retain a supported local resolution path or terminate visibly. Never convert arbitrary text into a permission decision.
5. **Pair and operate safely.** Exchange an expiring single-use pairing secret for a revocable Secure, HttpOnly, SameSite browser session. Rate-limit pairing, check origin and CSRF protection on writes, validate Host and serve plain escaped agent output. A GET or notification preview can never approve. Keep local CLI credentials private to the OS user. Publish only a generic alert to a random high-entropy ntfy topic, with no secrets, command text or tokens in links. Retry transient push failures with backoff and suppress resolved alerts. Limit activity retention and omit raw transcripts by default. Provide device revocation, health diagnostics and explicit startup instructions. Closing the lid or losing internet may make the dashboard unreachable. Offline phones cannot authorize work.
6. **Add OpenCode and release.** Pin an installed server version, bind it locally, inspect its API and implement the same lifecycle with provider-specific reply semantics. Verify denial scope before labeling a button. Treat question forms, attachment to existing sessions and interrupts as independent capabilities. Enable each only after a real round trip. Package setup, start, pair, status and doctor commands. Run the companion as the user in the same environment as the agents. Startup restores history and never silently restarts previous tasks.

## Release evidence for Sol

- Two active sessions request approval concurrently. Each response reaches only its intended operation. Local and phone clients racing on one request cause at most one dispatch.
- A stale link, revoked device, expired pairing code, forged cross-origin request and notification link preview cannot authorize anything.
- Kill the companion immediately before and after dispatch. The UI shows uncertainty where appropriate and recovery causes no duplicate action.
- Disconnect and reconnect SSE during request creation. The pending item is present exactly once after reconnect. Simulate ntfy failure and verify the inbox still works.
- On the actual phone over cellular demonstrate activity, a locked-screen notification, approve, deny, a question reply where supported, and observed subsequent progress. Test laptop sleep and wake. Record which parts needed human device access.
- Deliver a tested-version and capability table, setup instructions, sanitized test results and known limitations. Label every untested OS/provider combination. Ship the first adapter independently if the second needs further integration.

## References

- https://developers.openai.com/codex/app-server/
- https://opencode.ai/docs/api
- https://opencode.ai/docs/permissions
- https://tailscale.com/docs/features/tailscale-serve
- https://tailscale.com/docs/account/manage-plans/free-plans-discounts
- https://docs.ntfy.sh/publish/
- https://docs.ntfy.sh/subscribe/phone/
