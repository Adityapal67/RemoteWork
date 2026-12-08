export function quoteShell(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}
