export const CLI_LABELS = {
  codex: 'Codex',
  claude: 'Claude Code',
  opencode: 'OpenCode',
  gemini: 'Gemini CLI',
  aider: 'Aider',
  crush: 'Crush',
  goose: 'Goose'
};

export const CLI_AGENTS = {
  codex: { command: 'codex', label: CLI_LABELS.codex },
  claude: { command: 'claude', label: CLI_LABELS.claude },
  opencode: { command: 'opencode', label: CLI_LABELS.opencode },
  gemini: { command: 'gemini', label: CLI_LABELS.gemini },
  aider: { command: 'aider', label: CLI_LABELS.aider },
  crush: { command: 'crush', label: CLI_LABELS.crush },
  goose: { command: 'goose', label: CLI_LABELS.goose }
};

export const DEFAULT_TMUX_CANDIDATES = [
  'agentbridge-codex',
  'agentbridge-claude',
  'agentbridge-opencode',
  'agentbridge-gemini',
  'agentbridge-aider',
  'agentbridge-custom'
];
