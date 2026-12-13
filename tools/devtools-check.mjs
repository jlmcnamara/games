#!/usr/bin/env node
// Real-Chrome health check for the arcade. No npm dependencies: it drives Chrome over the
// DevTools protocol (the same protocol chrome-devtools-mcp uses), with Node 22+ built-ins only.
//
//   node tools/devtools-check.mjs whistler                 one game
//   node tools/devtools-check.mjs --all                    the launcher plus every game in games.json
//   node tools/devtools-check.mjs .                        just the launcher (index.html)
//   node tools/devtools-check.mjs --all --quick            about 20 s per game instead of 70 s
//   node tools/devtools-check.mjs skyguard-vanguard --shots shots/   also save screenshots
//
// Options: --out report.md  --json report.json  --idle 30 --play 30 (seconds)  --min-text 18
//          --net fast4g|slow4g|none  --cpu 4  --jobs 2  --chrome /path/to/chrome  --headed
// Exit code 1 means a hard failure (CSS filter/blend on a WebGL canvas, context loss, page crash).
// Methods follow the chrome-devtools-mcp skills: debug-optimize-lcp, memory-leak-debugging, a11y-debugging.
// Numbers that depend on the GPU (load time, heap growth, frame work) are approximate when Chrome runs
// headless on software GL (swiftshader). Re-run with --headed on the Beelink or a real GPU to confirm.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { spawn, execFileSync } from 'node:child_process';
import { join, extname, resolve, normalize, sep } from 'node:path';
import { tmpdir } from 'node:os';

const argv = process.argv.slice(2);
const opt = { out: null, json: null, idle: 30, play: 30, minText: null, net: 'fast4g', cpu: 4, jobs: 2, chrome: null, headed: false, shots: null, all: false, quick: false };
const slugsArg = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const next = () => argv[++i];
  if (a === '--all') opt.all = true;
  else if (a === '--quick') opt.quick = true;
  else if (a === '--headed') opt.headed = true;
  else if (a === '--out') opt.out = next();
  else if (a === '--json') opt.json = next();
  else if (a === '--idle') opt.idle = +next();
  else if (a === '--play') opt.play = +next();
  else if (a === '--min-text') opt.minText = +next();
  else if (a === '--net') opt.net = next();
  else if (a === '--cpu') opt.cpu = +next();
  else if (a === '--jobs') opt.jobs = +next();
  else if (a === '--chrome') opt.chrome = next();
  else if (a === '--shots') opt.shots = next();
  else if (a.startsWith('--')) { console.error('Unknown option ' + a); process.exit(2); }
  else slugsArg.push(a);
}
if (opt.quick) { opt.idle = 8; opt.play = 8; }

const ROOT = resolve(process.cwd());
if (!existsSync(join(ROOT, 'games.json'))) { console.error('Run this from the repo root (games.json not found).'); process.exit(2); }
const catalog = JSON.parse(readFileSync(join(ROOT, 'games.json'), 'utf8'));
const allSlugs = ['.'].concat(catalog.games.filter((g) => !/^https?:/i.test(g.url || '') && existsSync(join(ROOT, g.slug, 'index.html'))).map((g) => g.slug));
const slugs = opt.all ? allSlugs : slugsArg;
if (!slugs.length) { console.error('Give one or more game slugs, or --all.'); process.exit(2); }
for (const s of slugs) if (!existsSync(join(ROOT, s, 'index.html'))) { console.error('No ' + s + '/index.html'); process.exit(2); }

// The text floor comes from DESIGN.md (typography.tv-floor.fontSize) so the rule lives in one place.
function designFloor() {
  try {
    const t = readFileSync(join(ROOT, 'DESIGN.md'), 'utf8');
    const m = t.match(/tv-floor:[\s\S]*?fontSize:\s*(\d+(?:\.\d+)?)px/);
    if (m) return +m[1];
  } catch {}
  return 18;
}
const MIN_TEXT = opt.minText ?? designFloor();
const SAFE = 0.04; // DESIGN.md: keep text 4% in from every screen edge

// ---------- static server (gzip like GitHub Pages, so throttled transfer sizes are realistic) ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.txt': 'text/plain' };
const gzCache = new Map();
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.wasm']);
function gz(path) {
  if (!gzCache.has(path)) gzCache.set(path, gzipSync(readFileSync(path), { level: 6 }));
  return gzCache.get(path);
}
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = normalize(join(ROOT, p));
  if (f !== ROOT && !f.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { res.writeHead(404).end('not found'); return; }
  const ext = extname(f).toLowerCase();
  const h = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': 'no-store' };
  if (COMPRESSIBLE.has(ext) && /gzip/.test(req.headers['accept-encoding'] || '')) {
    const body = gz(f);
    res.writeHead(200, { ...h, 'content-encoding': 'gzip', 'content-length': body.length }).end(body);
  } else {
    const body = readFileSync(f);
    res.writeHead(200, { ...h, 'content-length': body.length }).end(body);
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port;

// ---------- Chrome ----------
function findChrome() {
  if (opt.chrome) return opt.chrome;
  for (const c of ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']) {
    try { execFileSync(c, ['--version'], { stdio: 'ignore' }); return c; } catch {}
    if (existsSync(c)) return c;
  }
  console.error('Chrome not found. Install google-chrome-stable or pass --chrome <path>.');
  process.exit(2);
}
const CHROME = findChrome();
let chromeVersion = '';
try { chromeVersion = execFileSync(CHROME, ['--version']).toString().trim(); } catch {}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class Browser {
  async start() {
    this.dir = mkdtempSync(join(tmpdir(), 'dtc-'));
    const flags = ['--remote-debugging-port=0', '--user-data-dir=' + this.dir, '--no-first-run', '--no-default-browser-check', '--no-sandbox', '--mute-audio', '--hide-scrollbars',
      '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      '--disable-features=Translate,MediaRouter', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--window-size=1920,1080'];
    if (!opt.headed) flags.unshift('--headless=new');
    this.proc = spawn(CHROME, [...flags, 'about:blank'], { stdio: 'ignore' });
    const portFile = join(this.dir, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
    if (!existsSync(portFile)) throw new Error('Chrome did not start');
    const [port, path] = readFileSync(portFile, 'utf8').trim().split('\n');
    this.ws = new WebSocket('ws://127.0.0.1:' + port + path);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = () => rej(new Error('ws failed')); });
    this.id = 0; this.pending = new Map(); this.handlers = [];
    this.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && this.pending.has(d.id)) { const { res, rej } = this.pending.get(d.id); this.pending.delete(d.id); d.error ? rej(new Error(d.error.message)) : res(d.result); }
      else if (d.method) for (const h of this.handlers) h(d);
    };
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((res, rej) => {
      const t = setTimeout(() => { this.pending.delete(id); rej(new Error('CDP timeout: ' + method)); }, 120000);
      this.pending.set(id, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
    });
  }
  async page() {
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    const events = [];
    const h = (d) => { if (d.sessionId === sessionId) events.push(d); };
    this.handlers.push(h);
    const s = (m, p) => this.send(m, p, sessionId);
    return { targetId, sessionId, events, s, close: async () => { this.handlers = this.handlers.filter((x) => x !== h); try { await this.send('Target.closeTarget', { targetId }); } catch {} } };
  }
  async stop() {
    try { this.ws.close(); } catch {}
    try { this.proc.kill('SIGKILL'); } catch {}
    await sleep(150);
    try { rmSync(this.dir, { recursive: true, force: true }); } catch {}
  }
}

// Runs before any game script: records contexts, context loss, paint and long-task timing.
const INIT_SCRIPT = `(() => {
  const w = window; if (w.__dc) return;
  const dc = w.__dc = { ctx: [], lost: 0, restored: 0, lcp: null, fcp: null, long: [], cls: 0, firstRaf: null, errors: [] };
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const c = gc.call(this, type, ...rest);
    if (c && !this.__dcSeen) {
      this.__dcSeen = true;
      dc.ctx.push({ type: String(type), canvas: this });
      this.addEventListener('webglcontextlost', () => { dc.lost++; }, true);
      this.addEventListener('webglcontextrestored', () => { dc.restored++; }, true);
    }
    return c;
  };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) dc.lcp = Math.round(e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') dc.fcp = Math.round(e.startTime); }).observe({ type: 'paint', buffered: true }); } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) dc.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) dc.cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch {}
  requestAnimationFrame(() => { dc.firstRaf = Math.round(performance.now()); });
})();`;

// Runs in the page: text size, contrast, safe area, canvas CSS. Returns plain JSON.
const ANALYZE = `((MIN, SAFE) => {
  const vw = innerWidth, vh = innerHeight;
  const R = { texts: 0, small: [], contrast: [], unresolved: 0, outside: [], canvases: [], overlays: [], ctx: [] };
  const desc = (e) => { let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; else if (e.classList && e.classList.length) s += '.' + [...e.classList].slice(0, 2).join('.'); return s; };
  const parse = (c) => {
    let m = c.match(/^rgba?\\(([^)]+)\\)$/);
    if (m) { const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    m = c.match(/^color\\(srgb ([^)]+)\\)$/);
    if (m) { const p = m[1].split(/[ \\/]+/).filter(Boolean).map(Number); return [p[0] * 255, p[1] * 255, p[2] * 255, p.length > 3 ? p[3] : 1]; }
    return null;
  };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, bot) => { const a = top[3] + bot[3] * (1 - top[3]); if (a === 0) return [0, 0, 0, 0]; return [0, 1, 2].map((i) => (top[i] * top[3] + bot[i] * bot[3] * (1 - top[3])) / a).concat(a); };
  const canv = [...document.querySelectorAll('canvas')].filter((c) => { const r = c.getBoundingClientRect(); return r.width > 50 && r.height > 50; });
  const skip = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TITLE', 'HEAD', 'OPTION']);
  const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
  const seen = new Set(); let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue.trim(); if (!t || !/[\\p{L}\\p{N}]/u.test(t)) continue; // skip pure symbols and ornaments
    const el = n.parentElement; if (!el || skip.has(el.tagName) || seen.has(el)) continue;
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) continue;
    let eff = 1, clipped = false;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      eff *= parseFloat(cs.opacity);
      if (cs.overflow !== 'visible' && e !== document.body) { const b = e.getBoundingClientRect(); if (r.right <= b.left || r.left >= b.right || r.bottom <= b.top || r.top >= b.bottom) { clipped = true; break; } }
    }
    if (clipped || eff < 0.05) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    R.texts++;
    const label = { el: desc(el), text: t.slice(0, 40), px: Math.round(fs * 10) / 10 };
    if (fs < MIN) R.small.push(label);
    if (r.left < vw * SAFE || r.right > vw * (1 - SAFE) || r.top < vh * SAFE || r.bottom > vh * (1 - SAFE)) R.outside.push(Object.assign({ x: Math.round(r.left), y: Math.round(r.top) }, label));
    // contrast: composite the backgrounds from the element up; give up when an image, gradient or canvas sits behind it
    if (cs.webkitTextFillColor === 'rgba(0, 0, 0, 0)' || cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text') { R.unresolved++; continue; }
    let fg = parse(cs.color); if (!fg) { R.unresolved++; continue; }
    fg = [fg[0], fg[1], fg[2], fg[3] * eff];
    let bg = [0, 0, 0, 0], unknown = false;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    // Walk everything painted under the text at that point (siblings too, not just ancestors), so a photo or
    // illustration sitting in a sibling layer behind the text counts as an unknown background, not as the page color.
    let layers = [];
    try { const st = document.elementsFromPoint(Math.min(Math.max(cx, 0), vw - 1), Math.min(Math.max(cy, 0), vh - 1)); const k = st.indexOf(el); if (k >= 0) layers = st.slice(k); } catch {}
    if (!layers.length) for (let e = el; e; e = e.parentElement) layers.push(e);
    for (const e of layers) {
      if (/^(img|video|svg|picture|iframe|canvas|object|embed)$/i.test(e.tagName)) { unknown = true; break; }
      const c2 = getComputedStyle(e);
      if (c2.backgroundImage !== 'none') { unknown = true; break; }
      const b = parse(c2.backgroundColor);
      if (!b) { unknown = true; break; }
      bg = over(bg, b); // earlier layers are on top
      if (bg[3] > 0.98) break;
    }
    if (!unknown && bg[3] < 0.98 && canv.some((c) => { const b = c.getBoundingClientRect(); return cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom; })) unknown = true;
    if (unknown) { R.unresolved++; continue; }
    if (bg[3] < 0.98) bg = over(bg, [255, 255, 255, 1]);
    const f = fg[3] < 1 ? over(fg, bg) : fg;
    const l1 = lum(f), l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const large = fs >= 24 || (fs >= 18.66 && parseInt(cs.fontWeight, 10) >= 700);
    if (ratio < (large ? 3 : 4.5)) R.contrast.push(Object.assign({ ratio: Math.round(ratio * 100) / 100 }, label));
  }
  const tracked = (window.__dc && window.__dc.ctx) || [];
  for (const c of document.querySelectorAll('canvas')) {
    const chain = [];
    for (let e = c; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.filter !== 'none') chain.push({ prop: 'filter', on: desc(e), value: cs.filter.slice(0, 60) });
      if (cs.mixBlendMode !== 'normal') chain.push({ prop: 'mix-blend-mode', on: desc(e), value: cs.mixBlendMode });
      if (cs.backdropFilter && cs.backdropFilter !== 'none') chain.push({ prop: 'backdrop-filter', on: desc(e), value: cs.backdropFilter.slice(0, 60) });
    }
    const t = tracked.find((x) => x.canvas === c);
    const rect = c.getBoundingClientRect();
    R.canvases.push({ el: desc(c), type: t ? t.type : 'unused', w: Math.round(rect.width), h: Math.round(rect.height), css: chain, lostNow: t && t.type.includes('webgl') ? (() => { try { return c.getContext(t.type).isContextLost(); } catch { return null; } })() : null });
  }
  const crects = canv.map((c) => ({ c, r: c.getBoundingClientRect() }));
  for (const e of document.body ? document.body.querySelectorAll('*') : []) {
    if (e.tagName === 'CANVAS' || crects.some((x) => x.c.contains(e) || e.contains(x.c))) continue;
    const cs = getComputedStyle(e);
    const flags = [];
    if (cs.mixBlendMode !== 'normal') flags.push('mix-blend-mode:' + cs.mixBlendMode);
    if (cs.filter !== 'none') flags.push('filter');
    if (cs.backdropFilter && cs.backdropFilter !== 'none') flags.push('backdrop-filter');
    if (!flags.length || cs.display === 'none') continue;
    const b = e.getBoundingClientRect();
    if (crects.some((x) => b.right > x.r.left && b.left < x.r.right && b.bottom > x.r.top && b.top < x.r.bottom && b.width > 4 && b.height > 4)) R.overlays.push({ el: desc(e), flags });
  }
  for (const t of tracked) R.ctx.push(t.type);
  R.lost = window.__dc ? window.__dc.lost : 0;
  return R;
})`;

const KEYS = [['Enter', 13], [' ', 32], ['ArrowRight', 39], ['ArrowLeft', 37], ['ArrowUp', 38], ['ArrowDown', 40], ['z', 90], ['x', 88]];
async function key(p, k, code) {
  const base = { key: k, code: k.length === 1 ? 'Key' + k.toUpperCase() : k, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code };
  if (k === ' ') base.code = 'Space';
  await p.s('Input.dispatchKeyEvent', { type: 'keyDown', text: k.length === 1 ? k : undefined, ...base });
  await p.s('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}
async function click(p, x, y) {
  await p.s('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await p.s('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
const ev = async (p, expr) => { const r = await p.s('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };

function collectIssues(events, base) {
  const errors = [], crashed = events.some((e) => e.method === 'Inspector.targetCrashed');
  const external = new Set(), failed = [];
  for (const e of events) {
    if (e.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text || '').split('\n')[0].slice(0, 160));
    else if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') errors.push('console.error: ' + e.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 160));
    else if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && !/Failed to load resource/.test(e.params.entry.text)) errors.push('log: ' + e.params.entry.text.slice(0, 160));
    else if (e.method === 'Network.loadingFailed' && !e.params.canceled) failed.push(e.params.errorText);
    else if (e.method === 'Network.responseReceived') {
      const u = e.params.response.url;
      if (!u.startsWith(base) && /^https?:/.test(u)) external.add(new URL(u).host);
      if (e.params.response.status >= 400 && u.startsWith(base) && !/\/favicon\.ico$/.test(u)) errors.push('HTTP ' + e.params.response.status + ' ' + u.replace(base, ''));
    }
  }
  return { errors: [...new Set(errors)], crashed, external: [...external], failedRequests: failed.length };
}

async function checkGame(slug) {
  const url = BASE + '/' + (slug === '.' ? '' : slug + '/');
  const name = slug === '.' ? 'launcher' : slug;
  const res = { slug: name, url, sizeBytes: statSync(join(ROOT, slug, 'index.html')).size };
  res.gzBytes = gz(join(ROOT, slug, 'index.html')).length;
  const srcText = readFileSync(join(ROOT, slug, 'index.html'), 'latin1');
  res.staticCanvasCss = [...new Set((srcText.match(/canvas[^{};]{0,60}\{[^}]{0,400}?(?:mix-blend-mode|[^-a-z]filter)\s*:[^;}]{1,60}/gi) || []).map((s) => s.replace(/\s+/g, ' ').slice(0, 120)))].slice(0, 4);
  res.staticCanvasJs = /canvas[\w.\[\]'"]{0,30}\.style\.(?:filter|mixBlendMode)/i.test(srcText);
  const b = new Browser();
  try {
    await b.start();
    // ---- pass 1: Pixel-class phone, slow CPU and network ----
    {
      const p = await b.page();
      await p.s('Page.enable'); await p.s('Runtime.enable'); await p.s('Network.enable'); await p.s('Log.enable'); await p.s('Performance.enable');
      await p.s('Network.setBypassServiceWorker', { bypass: true });
      await p.s('Page.addScriptToEvaluateOnNewDocument', { source: INIT_SCRIPT });
      await p.s('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true });
      await p.s('Emulation.setTouchEmulationEnabled', { enabled: true });
      await p.s('Emulation.setCPUThrottlingRate', { rate: opt.cpu });
      const nets = { fast4g: [9 * 1024 * 1024 / 8, 150], slow4g: [1.6 * 1024 * 1024 / 8, 400] };
      if (nets[opt.net]) await p.s('Network.emulateNetworkConditions', { offline: false, latency: nets[opt.net][1], downloadThroughput: nets[opt.net][0], uploadThroughput: nets[opt.net][0] / 4 });
      const t0 = Date.now();
      p.s('Page.navigate', { url }).catch(() => {});
      let loaded = false;
      for (let i = 0; i < 600 && !loaded; i++) { await sleep(250); loaded = p.events.some((e) => e.method === 'Page.loadEventFired'); if (p.events.some((e) => e.method === 'Inspector.targetCrashed')) break; }
      res.mobile = { loaded };
      if (loaded) {
        await sleep(3000);
        const m = await ev(p, `(() => { const n = performance.getEntriesByType('navigation')[0] || {}; const d = window.__dc || {}; const tbt = (d.long || []).reduce((a, [, du]) => a + Math.max(0, du - 50), 0); return { dcl: Math.round(n.domContentLoadedEventEnd || 0), load: Math.round(n.loadEventEnd || 0), fcp: d.fcp, lcp: d.lcp, firstRaf: d.firstRaf, tbt, longTasks: (d.long || []).length, cls: Math.round((d.cls || 0) * 1000) / 1000, transfer: n.transferSize }; })()`).catch(() => ({}));
        Object.assign(res.mobile, m);
        res.mobile.wallMs = Date.now() - t0;
        if (opt.shots) await shot(p, join(opt.shots, name + '-phone.png'));
      }
      const iss = collectIssues(p.events, BASE);
      res.mobile.crashed = iss.crashed; res.mobile.errors = iss.errors;
      await p.close();
    }
    // ---- pass 2: 1920x1080 TV, no throttling: readability, canvas CSS, context loss, heap growth ----
    {
      const p = await b.page();
      await p.s('Page.enable'); await p.s('Runtime.enable'); await p.s('Network.enable'); await p.s('Log.enable'); await p.s('HeapProfiler.enable');
      await p.s('Network.setBypassServiceWorker', { bypass: true });
      await p.s('Page.addScriptToEvaluateOnNewDocument', { source: INIT_SCRIPT });
      await p.s('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
      p.s('Page.navigate', { url }).catch(() => {});
      let loaded = false;
      for (let i = 0; i < 480 && !loaded; i++) { await sleep(250); loaded = p.events.some((e) => e.method === 'Page.loadEventFired'); if (p.events.some((e) => e.method === 'Inspector.targetCrashed')) break; }
      res.tv = { loaded };
      if (loaded) {
        await sleep(3000);
        if (opt.shots) await shot(p, join(opt.shots, name + '-tv-title.png'));
        res.tv.title = await ev(p, `document.title`).catch(() => '');
        res.tv.read = await ev(p, ANALYZE + `(${MIN_TEXT}, ${SAFE})`).catch((e) => ({ error: String(e) }));
        // heap: settle, then sample after a forced GC every 10 s through an idle phase and an attract/play phase
        const samples = [];
        const sample = async (phase, t) => {
          try { await p.s('HeapProfiler.collectGarbage'); } catch {}
          const h = await p.s('Runtime.getHeapUsage').catch(() => null);
          const d = await p.s('Memory.getDOMCounters').catch(() => null);
          if (h) samples.push({ t, phase, mb: Math.round(h.usedSize / 1048576 * 10) / 10, nodes: d && d.nodes, listeners: d && d.jsEventListeners });
        };
        const startUrl = url;
        const startPath = new URL(url).pathname;
        const samePage = (href) => { try { return new URL(href).pathname === startPath; } catch { return href === startUrl; } };
        let tt = 0;
        await sample('idle', 0);
        const phases = [['idle', opt.idle], ['play', opt.play]];
        for (const [phase, secs] of phases) {
          const end = tt + secs;
          let k = 0;
          while (tt < end) {
            const step = Math.min(10, end - tt);
            const until = Date.now() + step * 1000;
            while (Date.now() < until) {
              if (phase === 'play') {
                const [kk, code] = KEYS[k++ % KEYS.length];
                await key(p, kk, code).catch(() => {});
                if (k % 4 === 0) await click(p, 960 + ((k * 97) % 600) - 300, 540 + ((k * 53) % 300) - 150).catch(() => {});
                await sleep(400);
              } else await sleep(500);
            }
            tt += step;
            // a stray link or Escape handler can send us back to the arcade; return so the next sample is still this game
            const now = await ev(p, 'location.href').catch(() => startUrl);
            if (!samePage(now)) { res.tv.navigatedAway = now; samples.length = 0; p.s('Page.navigate', { url: startUrl }).catch(() => {}); await sleep(6000); } // a page change resets the heap baseline
            await sample(phase, tt);
          }
        }
        res.tv.samples = samples;
        res.tv.after = await ev(p, ANALYZE + `(${MIN_TEXT}, ${SAFE})`).catch(() => null);
        res.tv.fps = await ev(p, `new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(Math.round(n / ((performance.now() - t0) / 1000))); }; requestAnimationFrame(f); })`).catch(() => null);
        if (opt.shots) await shot(p, join(opt.shots, name + '-tv-after-play.png'));
      }
      const iss = collectIssues(p.events, BASE);
      Object.assign(res.tv, { crashed: iss.crashed, errors: iss.errors, external: iss.external, failedRequests: iss.failedRequests });
      await p.close();
    }
  } catch (e) {
    res.fatal = String(e && e.message || e);
  } finally { await b.stop(); }
  return res;
}
async function shot(p, file) {
  try { mkdirSync(join(file, '..'), { recursive: true }); const r = await p.s('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(r.data, 'base64')); } catch {}
}

// ---------- scoring and report ----------
function slope(samples) { // MB per minute, least squares
  const s = samples.length > 4 ? samples.filter((x) => x.t > 0) : samples; // first sample is the settled baseline
  if (s.length < 3) return 0;
  const n = s.length, mt = s.reduce((a, x) => a + x.t, 0) / n, mm = s.reduce((a, x) => a + x.mb, 0) / n;
  let num = 0, den = 0; for (const x of s) { num += (x.t - mt) * (x.mb - mm); den += (x.t - mt) ** 2; }
  return den ? Math.round(num / den * 60 * 10) / 10 : 0;
}
function summarize(r) {
  const f = []; // [severity, text]  severity: 3 fail, 2 warn, 1 info
  const rd = r.tv?.read && !r.tv.read.error ? r.tv.read : null;
  const canvasCss = [];
  for (const rec of [r.tv?.read, r.tv?.after]) if (rec && rec.canvases) for (const c of rec.canvases) for (const x of c.css) canvasCss.push(x.prop + ' on ' + x.on + ' (' + x.value + ')');
  r.canvasCss = [...new Set(canvasCss)];
  r.overlayCss = [...new Set([...(r.tv?.read?.overlays || []), ...(r.tv?.after?.overlays || [])].map((o) => o.el + ' ' + o.flags.join(',')))];
  if (r.fatal) f.push([3, 'Check failed to run: ' + r.fatal]);
  const glCss = [], flatCss = [];
  for (const rec of [r.tv?.read, r.tv?.after]) if (rec && rec.canvases) for (const c of rec.canvases) for (const x of c.css) (/webgl|webgpu/.test(c.type) ? glCss : flatCss).push(x.prop + ' on ' + x.on + ' (' + x.value + ') over ' + c.el + ' [' + c.type + ']');
  r.glCanvasCss = [...new Set(glCss)];
  if (r.glCanvasCss.length) f.push([3, 'CSS filter/blend on a WebGL canvas or its parent: ' + r.glCanvasCss.join('; ')]);
  const flat = [...new Set(flatCss)];
  if (flat.length) f.push([2, 'CSS filter/blend on a 2D canvas or its parent (fine for 2D, never copy to WebGL): ' + flat.slice(0, 3).join('; ')]);
  if (r.staticCanvasCss.length || r.staticCanvasJs) f.push([2, 'Source has a canvas rule or script using filter / mix-blend-mode (not active at sample time): ' + (r.staticCanvasCss[0] || 'canvas.style.filter in script')]);
  if (r.overlayCss.length) f.push([2, 'Blend/filter/backdrop overlay on top of a canvas: ' + r.overlayCss.slice(0, 3).join('; ')]);
  const lost = (r.tv?.after?.lost ?? r.tv?.read?.lost ?? 0);
  const lostNow = [...(r.tv?.after?.canvases || [])].some((c) => c.lostNow === true);
  if (lost || lostNow) f.push([3, 'WebGL context lost ' + lost + ' time(s)' + (lostNow ? ', still lost' : '')]);
  if (r.mobile?.crashed || r.tv?.crashed) f.push([3, 'Page crashed (out of memory or GPU process)']);
  if (r.mobile && !r.mobile.loaded) f.push([3, 'Phone pass: page did not finish loading in 150 s']);
  if (r.tv && !r.tv.loaded) f.push([3, 'TV pass: page did not finish loading in 120 s']);
  const sl = r.tv?.samples ? slope(r.tv.samples) : 0;
  r.heapSlope = sl;
  if (r.tv?.samples?.length > 2) {
    const a = r.tv.samples[0], z = r.tv.samples[r.tv.samples.length - 1];
    r.heapStart = a.mb; r.heapEnd = z.mb; r.nodesStart = a.nodes; r.nodesEnd = z.nodes;
    if (sl >= 20 && z.mb - a.mb > 20) f.push([3, 'JS heap grows ' + sl + ' MB/min (' + a.mb + ' to ' + z.mb + ' MB): likely leak']);
    else if (sl >= 5 && z.mb - a.mb > 8) f.push([2, 'JS heap grows ' + sl + ' MB/min (' + a.mb + ' to ' + z.mb + ' MB): possible leak']);
    if (a.nodes && z.nodes - a.nodes > 2000) f.push([2, 'DOM nodes grew ' + a.nodes + ' to ' + z.nodes]);
  }
  const m = r.mobile || {};
  const slowLoad = m.load || m.wallMs;
  if (m.loaded && slowLoad > 20000) f.push([3, 'Phone load ' + (slowLoad / 1000).toFixed(1) + ' s (4x CPU, ' + opt.net + ')']);
  else if (m.loaded && slowLoad > 10000) f.push([2, 'Phone load ' + (slowLoad / 1000).toFixed(1) + ' s (4x CPU, ' + opt.net + ')']);
  if (m.lcp > 4000) f.push([2, 'LCP ' + (m.lcp / 1000).toFixed(1) + ' s on phone']);
  if (m.tbt > 3000) f.push([2, 'Main thread blocked ' + (m.tbt / 1000).toFixed(1) + ' s while loading (4x CPU)']);
  const errs = [...(r.mobile?.errors || []), ...(r.tv?.errors || [])];
  r.errors = [...new Set(errs)];
  if (r.errors.length) f.push([r.errors.length > 3 ? 3 : 2, r.errors.length + ' console/network error(s): ' + r.errors.slice(0, 2).join(' | ')]);
  if (r.tv?.navigatedAway) f.push([1, 'Play input left the page (a link, Escape or Enter reached another URL: ' + r.tv.navigatedAway.replace(/^https?:\/\/[^/]+/, '') + '); heap baseline was reset']);
  if (r.tv?.external?.length) f.push([1, 'Loads from other hosts (breaks offline / slow on TV): ' + r.tv.external.join(', ')]);
  if (rd) {
    const worst = rd.small.length ? Math.min(...rd.small.map((x) => x.px)) : null;
    r.tinyCount = rd.small.length; r.tinyMin = worst; r.textCount = rd.texts;
    if (rd.small.length) f.push([rd.small.length > 10 ? 3 : 2, rd.small.length + ' of ' + rd.texts + ' text blocks under ' + MIN_TEXT + ' px at 1080p (smallest ' + worst + ' px, e.g. "' + rd.small[0].text + '")']);
    r.contrastCount = rd.contrast.length;
    if (rd.contrast.length) f.push([rd.contrast.length > 5 ? 3 : 2, rd.contrast.length + ' text blocks fail WCAG AA contrast (worst ' + Math.min(...rd.contrast.map((x) => x.ratio)) + ':1, e.g. "' + rd.contrast[0].text + '")']);
    r.outsideCount = rd.outside.length;
    if (rd.outside.length) f.push([1, rd.outside.length + ' text blocks sit inside the outer ' + SAFE * 100 + '% of the screen (TV overscan)']);
    r.unresolvedContrast = rd.unresolved;
  }
  r.findings = f.sort((a, b) => b[0] - a[0]);
  r.score = f.reduce((a, [s]) => a + (s === 3 ? 100 : s === 2 ? 20 : 3), 0) + (r.tinyCount || 0) * 0.2;
  r.hardFail = f.some(([s, t]) => s === 3 && /WebGL|context|crashed|failed to run/i.test(t));
  return r;
}
const mb = (b) => (b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(1) + ' MB');
const fmt = (v, d = 1) => (v == null || Number.isNaN(v) ? 'n/a' : (v / 1000).toFixed(d) + ' s');
function report(results) {
  const L = [];
  L.push('# Arcade DevTools check');
  L.push('');
  L.push('Run: ' + new Date().toString().replace(/ GMT.*/, '') + ' | ' + chromeVersion + ' | ' + (opt.headed ? 'headed' : 'headless, software GL (swiftshader)') + ' | ' + results.length + ' game(s)');
  L.push('Phone pass: 412x915 @2.625x, ' + opt.cpu + 'x CPU slowdown, network ' + opt.net + '. TV pass: 1920x1080, no throttling, idle ' + opt.idle + ' s then attract/play input ' + opt.play + ' s. Text floor: ' + MIN_TEXT + ' px (from DESIGN.md).');
  L.push('GPU-dependent numbers (load time, heap growth, frame rate) are approximate on software GL; hard failures (canvas CSS, context loss, errors, text size, contrast) are reliable.');
  L.push('');
  L.push('| # | Game | Issues | Phone load | LCP | Heap MB/min | Errors | Text < ' + MIN_TEXT + ' px | Contrast fails | Canvas CSS | Size (gzip) |');
  L.push('|--:|:--|:--|--:|--:|--:|--:|--:|--:|:--|--:|');
  results.forEach((r, i) => {
    const worst = r.findings.find(([s]) => s === 3) ? 'FAIL' : r.findings.find(([s]) => s === 2) ? 'warn' : 'ok';
    L.push('| ' + (i + 1) + ' | ' + r.slug + ' | ' + worst + ' (' + r.findings.filter(([s]) => s >= 2).length + ') | ' + fmt(r.mobile?.load || r.mobile?.wallMs) + ' | ' + (r.mobile?.lcp != null ? fmt(r.mobile.lcp) : 'canvas only') + ' | ' + (r.tv?.samples ? r.heapSlope : 'n/a') + ' | ' + r.errors.length + ' | ' + (r.tinyCount ?? 'n/a') + (r.tinyMin ? ' (min ' + r.tinyMin + ')' : '') + ' | ' + (r.contrastCount ?? 'n/a') + ' | ' + (r.glCanvasCss.length ? 'WEBGL' : r.canvasCss.length ? '2D only' : r.staticCanvasCss.length || r.staticCanvasJs ? 'in source' : 'no') + ' | ' + mb(r.sizeBytes) + ' (' + mb(r.gzBytes) + ') |');
  });
  L.push('');
  L.push('## Details, worst first');
  for (const r of results) {
    if (!r.findings.length) continue;
    L.push('');
    L.push('### ' + r.slug);
    for (const [s, t] of r.findings) L.push('- ' + (s === 3 ? '**FAIL**' : s === 2 ? 'warn' : 'info') + ': ' + t);
    const rd = r.tv?.read;
    if (rd && !rd.error && rd.small.length) L.push('  - smallest text: ' + rd.small.sort((a, b) => a.px - b.px).slice(0, 4).map((x) => x.px + 'px ' + x.el + ' "' + x.text + '"').join('; '));
    if (rd && !rd.error && rd.contrast.length) L.push('  - worst contrast: ' + rd.contrast.sort((a, b) => a.ratio - b.ratio).slice(0, 3).map((x) => x.ratio + ':1 ' + x.el + ' "' + x.text + '"').join('; '));
  }
  L.push('');
  L.push('## Method and limits');
  L.push('- Load: navigation timing, first/largest contentful paint, long tasks (blocking time = sum of task time over 50 ms) from the page. Canvas-only games have no LCP element, so read their load time and blocking time.');
  L.push('- Leaks: JS heap after a forced GC every 10 s, least-squares MB/min; DOM node count too. First 3 s after load is skipped. Warn at 5 MB/min, fail at 20 MB/min with real growth. GPU textures and ArrayBuffers outside the JS heap are not counted.');
  L.push('- Text and contrast read the DOM only. Text drawn into a canvas is not checked; text over a canvas, image or gradient is counted as "unresolved" for contrast and skipped. Check those by eye on a TV.');
  L.push('- Play input is generic (Enter, Space, arrows, Z, X, clicks), so it reaches the title and early play, not deep levels.');
  return L.join('\n');
}

// ---------- run ----------
console.error('Chrome: ' + chromeVersion + ' | ' + slugs.length + ' game(s) | jobs ' + opt.jobs + ' | ' + BASE);
const queue = [...slugs], results = [];
async function worker() {
  while (queue.length) {
    const slug = queue.shift();
    const t = Date.now();
    const r = summarize(await checkGame(slug));
    results.push(r);
    console.error('[' + results.length + '/' + slugs.length + '] ' + slug + ' ' + ((Date.now() - t) / 1000).toFixed(0) + 's score ' + Math.round(r.score) + (r.findings.length ? ' | ' + r.findings[0][1].slice(0, 90) : ''));
  }
}
await Promise.all(Array.from({ length: Math.max(1, Math.min(opt.jobs, slugs.length)) }, worker));
results.sort((a, b) => b.score - a.score);
const md = report(results);
if (opt.out) { mkdirSync(join(resolve(opt.out), '..'), { recursive: true }); writeFileSync(opt.out, md + '\n'); console.error('Wrote ' + opt.out); } else console.log(md);
if (opt.json) writeFileSync(opt.json, JSON.stringify(results, null, 1));
server.close();
process.exit(results.some((r) => r.hardFail) ? 1 : 0);
