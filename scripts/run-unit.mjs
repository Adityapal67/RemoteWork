import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const folder = fileURLToPath(new URL('./lib/', import.meta.url));
const files = (await readdir(folder)).filter(name => name.endsWith('.test.mjs')).sort();
if (!files.length) throw Error('No unit tests found');
for (const name of files) {
  await import(pathToFileURL(join(folder, name)).href);
}
console.log(`ran ${files.length} unit tests`);
