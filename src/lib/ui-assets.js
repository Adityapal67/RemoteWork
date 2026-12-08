import { readFileSync } from 'node:fs';

export function loadUiAssets(base = import.meta.url) {
  return {
    html: readFileSync(new URL('../ui.html', base), 'utf8'),
    css: readFileSync(new URL('../ui.css', base), 'utf8'),
    js: readFileSync(new URL('../ui.js', base), 'utf8')
  };
}
