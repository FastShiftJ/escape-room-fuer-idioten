// Kleiner Dateiserver für dist/ plus Browserstart, gemeinsam genutzt von allen Tests
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const DIST = fileURLToPath(new URL('../dist/', import.meta.url)), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
export const { chromium, devices } = createRequire(import.meta.url)('playwright');
export async function start() {
  const srv = createServer(async (q, a) => { const f = normalize(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'); try { const d = await readFile(join(DIST, f)); a.writeHead(200, { 'content-type': T[extname(f)] ?? 'application/octet-stream' }); a.end(d); } catch { a.writeHead(404); a.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  return { url: `http://127.0.0.1:${srv.address().port}/`, browser, ende: async code => { await browser.close(); process.exit(code); } };
}
