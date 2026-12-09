# Security policy

AgentBridge binds to loopback. Remote reach is an explicit Cloudflare Quick Tunnel or Tailscale Serve.

## Please report

- Pairing bypass, cookie theft, or CSRF that can approve an agent request
- Anything that lets a GET, ntfy preview, or unauthenticated client authorize work
- Path traversal or command injection in project paths / tmux send-keys
- Leakage of the laptop token, pairing codes, command text, or diffs in ntfy payloads

## Please do not report

- The Cloudflare Quick Tunnel URL being guessable; treat it as public ingress and pair only your devices
- Laptop sleep making the dashboard unreachable; that is expected

## How to report

Open a private advisory on GitHub if available, or email the maintainer listed on the repository. Include OS, Node version, and `npm run doctor` output when it does not contain secrets.

## Handling secrets

- Laptop token: `~/.agentbridge/token` (mode 0600)
- Device cookies: HttpOnly, SameSite=Strict, rotated
- ntfy topic: random, no secrets in the topic name or click URL beyond a request id
