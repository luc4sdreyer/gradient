// Builds the page as plain JavaScript into dist/, for static hosting or publishing as an artifact.
// Development doesn't need it: tools/serve.ts strips types on the fly.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url), dist = new URL('dist/', root);
rmSync(dist, { recursive: true, force: true });
execFileSync('tsc', ['-p', 'tsconfig.build.json'], { cwd: root, stdio: 'inherit' });
const html = readFileSync(new URL('index.html', root), 'utf8');
const entry = '<script type="module" src="src/main.ts"></script>';
if (!html.includes(entry)) throw new Error(`index.html no longer loads ${entry}`);
writeFileSync(new URL('index.html', dist), html.replace(entry, entry.replace('main.ts', 'main.js')));
console.log('Built dist/');
