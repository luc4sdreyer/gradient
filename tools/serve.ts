// Minimal static file server for local play and the Playwright checks. No dependencies on purpose.
// ES modules do not load from file://, so the page needs http. TypeScript is served as JavaScript
// by stripping the types with Node's built-in stripper, which keeps every line and column in place:
// stack traces in DevTools point at the right line of the .ts source without source maps.
//
// Usage: node tools/serve.ts [--port 5173] [--host 127.0.0.1] [--root dist]
import { createServer } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

// stripTypeScriptTypes is experimental; its warning is noise here
process.removeAllListeners('warning');
process.on('warning', w => { if (w.name !== 'ExperimentalWarning') console.warn(w); });

const REPO = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.ts': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

const { values } = parseArgs({
  options: {
    port: { type: 'string', default: process.env.PORT ?? '5173' },
    host: { type: 'string', default: '127.0.0.1' },
    root: { type: 'string', default: '.' },
  },
});
const ROOT = resolve(REPO, values.root);

const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    let file = normalize(join(ROOT, path));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const ext = extname(file);
    let body: string | Buffer = await readFile(file);
    if (ext === '.ts') {
      try {
        body = stripTypeScriptTypes(body.toString('utf8'));
      } catch (err) {
        // non-erasable syntax (enum, namespace, parameter properties) or a syntax error
        console.error(`${path}: ${(err as Error).message}`);
        res.writeHead(500, { 'content-type': 'text/plain' }).end(`${path}: ${(err as Error).message}`);
        return;
      }
    }
    res.writeHead(200, {
      'content-type': TYPES[ext] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    const missing = code === 'ENOENT' || code === 'ENOTDIR';
    res.writeHead(missing ? 404 : 500).end(missing ? 'Not found' : 'Server error');
  }
});

server.listen(Number(values.port), values.host, () => {
  console.log(`Gradient: http://${values.host}:${values.port}/${values.root === '.' ? '' : ` (serving ${values.root})`}`);
});
