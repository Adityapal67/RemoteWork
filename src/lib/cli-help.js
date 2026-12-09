export function cliVersion(pkg = {}) {
  return `${pkg.name || 'agentbridge'} ${pkg.version || '0.0.0'}`;
}

export function cliUsage(pkg = {}) {
  const version = cliVersion(pkg);
  return `${version}
Run Codex and OpenCode on this computer. Approve work from a laptop browser or a paired phone.

Usage:
  agentbridge <command> [options]

Commands:
  start              Start the local dashboard (http://127.0.0.1:4317)
  setup [url]        Create an ntfy topic and save an optional phone URL
  setup --local-key  Replace the generated laptop access key
  doctor             Check Node, agent CLIs, tmux, and tunnel tools
  remote             Start a Cloudflare Quick Tunnel plus the dashboard
  help               Show this help
  version            Print the version

Options:
  --show-token       Print the laptop access key when starting
  --local-key        Set a custom laptop key during setup (interactive)
  -h, --help         Show this help
  -v, --version      Print the version

Get started:
  1. agentbridge setup
  2. agentbridge start --show-token
  3. Open the printed URL and paste the laptop key
  4. Pair a phone with agentbridge remote, or Tailscale Serve

Docs: https://github.com/Adityapal67/RemoteWork`;
}

export function unknownCli(message, pkg = {}) {
  return `${message}\n\n${cliUsage(pkg)}`;
}
