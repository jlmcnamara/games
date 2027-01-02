// Opens the built page in headless Chrome with software WebGL. Every browser tool here starts from this.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PW = process.env.PLAYWRIGHT_PATH || '/home/claude/.npm-global/lib/node_modules/playwright';
export const ARGS = ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required', '--disable-dev-shm-usage', '--no-sandbox'];
export async function playwright() { const m = await import(pathToFileURL(join(PW, 'index.mjs')).href); return m.chromium ? m : m.default; }
export function serve(dir = join(ROOT, 'dist')) {
  return new Promise((ok) => { const s = createServer((req, res) => { const p = join(dir, decodeURIComponent(req.url.split('?')[0]).replace(/^\/beachcombers\//, '/').replace(/\/$/, '/index.html')); if (!existsSync(p)) { res.writeHead(404); res.end('no'); return; } res.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' }); res.end(readFileSync(p)); }); s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/beachcombers/`, close: () => s.close() })); });
}
export async function open(pw, base, { width = 1280, height = 720, query = 'harness=1&seed=5', touch = false, dsf = 1, errors = [], ua, reduce = false } = {}) {
  const b = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ARGS });
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: dsf, hasTouch: touch, isMobile: touch, userAgent: ua, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(base + (query ? '?' + query : ''));
  await page.waitForFunction('window.__bc !== undefined && window.__bc.R', null, { timeout: 90000 });
  return { browser: b, page, errors };
}
