export const CLI_PROMPT_PATTERNS = {
  codex: /(?:approval required|allow once|allow for this session|run this command\?|would you like to run|do you want to run|permission required|\[y\/n\])/i,
  claude: /(?:do you want to proceed\?|do you want to make this edit|do you want to allow|allow this tool|yes, allow|❯\s*1\.\s*yes|esc to cancel)/i,
  opencode: /(?:allow once|allow always|permission required|reject)/i
};

export const GENERIC_PROMPT = /(?:\(y\/n\)|\[y\/n\]|\[y\/N\]|yes\/no|esc to cancel)/i;

export function looksLikePermissionPrompt(text, agent) {
  const tail = String(text || '').slice(-800);
  return Boolean((CLI_PROMPT_PATTERNS[agent]?.test(tail)) || GENERIC_PROMPT.test(tail));
}
