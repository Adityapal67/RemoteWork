const COMMANDS = new Set(['help', 'version', 'setup', 'doctor', 'start', 'remote']);

export function parseCliArgs(argv) {
  const args = Array.isArray(argv) ? argv.slice(2) : [];
  const flags = new Set();
  const positionals = [];
  for (const arg of args) {
    if (arg === '--help' || arg === '-h') flags.add('help');
    else if (arg === '--version' || arg === '-v') flags.add('version');
    else if (arg === '--show-token') flags.add('show-token');
    else if (arg === '--local-key') flags.add('local-key');
    else if (arg.startsWith('-')) return { error: `Unknown option: ${arg}` };
    else positionals.push(arg);
  }
  if (flags.has('help') && positionals.length === 0) return { command: 'help', flags, rest: [] };
  if (flags.has('version') && positionals.length === 0) return { command: 'version', flags, rest: [] };
  let command = positionals[0];
  const rest = positionals.slice(1);
  if (!command) {
    if (flags.has('show-token')) command = 'start';
    else if (flags.has('local-key')) command = 'setup';
    else command = 'help';
  }
  if (!COMMANDS.has(command)) return { error: `Unknown command: ${command}` };
  if (flags.has('help') && command !== 'help') return { command: 'help', flags, rest: [] };
  if (flags.has('version') && command !== 'version' && command !== 'start' && command !== 'setup') {
    return { command: 'version', flags, rest: [] };
  }
  return { command, flags, rest };
}
