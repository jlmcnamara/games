// Captures standardized playtest screenshots and reports page errors.
// Run from the repo root:
//   node tools/playtest-shot.mjs roof-club
//   node tools/playtest-shot.mjs roof-club --click-play --out /tmp/playtest-verify
//   node tools/playtest-shot.mjs --all-smoke --out /tmp/playtest-smoke
//   node tools/playtest-shot.mjs roof-club --url http://127.0.0.1:8080
//
// Viewports: desktop 1280x720, 1080p TV 1920x1080, phone 412x915 (touch, DPR 2).
// Exits 1 on console.error, uncaught page errors, or HTTP >= 400 unless --allow-errors.
// A screenshot-tool failure is reported as a screenshot error, not as a game page error.
// A missing, tiny, or single-flat-colour screenshot still fails.
// A few known harmless console messages are listed in ALLOWED_ERRORS with a reason.
// Needs Playwright:  npm install -D playwright && npx playwright install chromium
// Or set PLAYWRIGHT_PATH to a Playwright package folder.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import {
  existsSync, mkdirSync, readFileSync, statSync, writeFileSync
} from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VIEWPORTS = [
  { id: 'desktop', width: 1280, height: 720, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  { id: 'tv', width: 1920, height: 1080, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  { id: 'phone', width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
];
const GL_ARGS = [
  '--ignore-gpu-blocklist',
  '--enable-webgl',
  '--enable-webgl2',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-gpu-sandbox',
  '--disable-dev-shm-usage'
];
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json'
};
const PLAY_NAME = /^(play|start|play now|start game|tap to play|play match)\b/i;
// Known harmless messages. Anything else still fails the run.
const ALLOWED_ERRORS = [
  {
    slug: 'crash-cymbal-kid',
    match: /THREE\.WebGLProgram: Shader Error[\s\S]*objectNormal/,
    reason: 'Headless Chrome logs a MeshBasicMaterial ink-outline shader warning; the game still draws and plays.'
  },
  {
    slug: 'skyguard-vanguard-godot',
    match: /pillowfortGodotBridge|javascript_bridge_singleton\.cpp/,
    reason: 'The Godot build looks up an optional Pillowfort JavaScript bridge that this standalone export does not register; keyboard, mouse and controller still work.'
  }
];

function isAllowedError(slug, message) {
  return ALLOWED_ERRORS.some((rule) => rule.slug === slug && rule.match.test(message));
}

const USAGE = `Usage (from the repo root):
  node tools/playtest-shot.mjs <slug> [more slugs]
  node tools/playtest-shot.mjs --all-smoke

Options:
  --out <dir>        Screenshot folder (default: playtest-out)
  --url <base>       Use a running static server instead of starting one
  --click-play       Click a primary Play/Start button and capture a post-start frame
  --wait <ms>        Extra wait after load, and after Play (default: 1500)
  --allow-errors     Report errors but still exit 0
  --help             Show this help

Playwright is required. If it is missing:
  npm install -D playwright && npx playwright install chromium
Or point PLAYWRIGHT_PATH at an existing Playwright install.`;

function parseArgs(argv) {
  const opts = {
    slugs: [],
    allSmoke: false,
    out: 'playtest-out',
    url: '',
    clickPlay: false,
    wait: 1500,
    allowErrors: false,
    help: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--all-smoke') opts.allSmoke = true;
    else if (a === '--click-play') opts.clickPlay = true;
    else if (a === '--allow-errors') opts.allowErrors = true;
    else if (a === '--out' || a === '--url' || a === '--wait') {
      const v = argv[++i];
      if (v === undefined) throw new Error(a + ' needs a value');
      if (a === '--out') opts.out = v;
      else if (a === '--url') opts.url = v.replace(/\/+$/, '');
      else {
        opts.wait = Number(v);
        if (!Number.isFinite(opts.wait) || opts.wait < 0) throw new Error('--wait must be a number of milliseconds');
      }
    } else if (a.startsWith('-')) throw new Error('unknown flag ' + a);
    else opts.slugs.push(a);
  }
  return opts;
}

function loadCatalog() {
  const path = join(ROOT, 'games.json');
  if (!existsSync(path)) return { games: [] };
  return JSON.parse(readFileSync(path, 'utf8'));
}

function gamePage(slug, catalog) {
  const g = (catalog.games || []).find((x) => x && x.slug === slug);
  if (g && g.url) {
    if (/^https?:/i.test(g.url)) return { error: slug + ' is hosted off-site at ' + g.url };
    return { page: g.url.replace(/^\.?\//, ''), slug };
  }
  const page = slug.replace(/\/+$/, '') + '/index.html';
  if (!existsSync(join(ROOT, page))) return { error: 'no game file at ' + page };
  return { page, slug };
}

function smokeTargets(catalog) {
  const out = [];
  for (const g of catalog.games || []) {
    if (!g || !g.slug || g.hidden) continue;
    const t = gamePage(g.slug, catalog);
    if (t.error) continue;
    out.push(t);
  }
  return out;
}

function playwrightHint() {
  return 'Playwright is not installed.\n' +
    'Install it with:\n' +
    '  npm install -D playwright\n' +
    '  npx playwright install chromium\n' +
    'Or set PLAYWRIGHT_PATH to a Playwright package folder.';
}

function resolvePlaywrightEntry(p) {
  if (!p) return null;
  const abs = resolve(p);
  if (existsSync(abs) && statSync(abs).isFile()) return abs;
  const pkgPath = join(abs, 'package.json');
  if (!existsSync(pkgPath)) {
    for (const name of ['index.mjs', 'index.js']) {
      const f = join(abs, name);
      if (existsSync(f)) return f;
    }
    return null;
  }
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  let rel = pkg.module || pkg.main || 'index.js';
  const exp = pkg.exports;
  if (typeof exp === 'string') rel = exp;
  else if (exp && typeof exp === 'object') {
    const dot = exp['.'] !== undefined ? exp['.'] : exp;
    if (typeof dot === 'string') rel = dot;
    else if (dot && typeof dot === 'object') rel = dot.import || dot.default || dot.require || rel;
    if (rel && typeof rel === 'object') rel = rel.default || rel.import || 'index.js';
  }
  return resolve(abs, rel);
}

async function importFrom(entry) {
  if (!entry || !existsSync(entry)) return null;
  try { return await import(pathToFileURL(entry).href); } catch { return null; }
}

async function loadPlaywright() {
  const tried = [];
  const tryPath = async (label, p) => {
    tried.push(label);
    const entry = resolvePlaywrightEntry(p);
    return importFrom(entry);
  };

  if (process.env.PLAYWRIGHT_PATH) {
    const mod = await tryPath('PLAYWRIGHT_PATH', process.env.PLAYWRIGHT_PATH);
    if (mod) return mod.chromium ? mod : (mod.default || mod);
  }

  for (const name of ['playwright', 'playwright-core']) {
    try {
      const mod = await import(name);
      if (mod && (mod.chromium || (mod.default && mod.default.chromium))) return mod.chromium ? mod : mod.default;
    } catch { tried.push(name); }
  }

  const requireRoots = [import.meta.url, pathToFileURL(join(process.cwd(), 'package.json')).href];
  for (const root of requireRoots) {
    const req = createRequire(root);
    for (const name of ['playwright', 'playwright-core']) {
      try {
        const resolved = req.resolve(name);
        const mod = await importFrom(resolved);
        if (mod && (mod.chromium || (mod.default && mod.default.chromium))) return mod.chromium ? mod : mod.default;
      } catch { tried.push(name + ' via ' + root); }
    }
  }

  try {
    const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
    for (const name of ['playwright', 'playwright-core']) {
      const mod = await tryPath('global ' + name, join(globalRoot, name));
      if (mod && (mod.chromium || (mod.default && mod.default.chromium))) return mod.chromium ? mod : mod.default;
    }
  } catch { /* npm may be missing */ }

  const err = new Error(playwrightHint());
  err.code = 'NO_PLAYWRIGHT';
  throw err;
}

function startStaticServer(root) {
  const server = createServer((req, res) => {
    try {
      const u = new URL(req.url || '/', 'http://127.0.0.1');
      let rel = decodeURIComponent(u.pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      rel = rel.replace(/^\/+/, '');
      const file = resolve(root, rel);
      if (file !== root && !file.startsWith(root + sep)) {
        res.writeHead(403); res.end('forbidden'); return;
      }
      let target = file;
      if (existsSync(target) && statSync(target).isDirectory()) target = join(target, 'index.html');
      if (!existsSync(target) || !statSync(target).isFile()) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('not found');
        return;
      }
      const type = MIME[extname(target).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
      res.end(readFileSync(target));
    } catch (e) {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(String(e && e.message || e));
    }
  });
  return new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolveListen({ server, base: 'http://127.0.0.1:' + port });
    });
  });
}

function pngSize(buf) {
  if (!buf || buf.length < 24) return null;
  if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function expectedShotSize(vp) {
  return {
    width: vp.width * vp.deviceScaleFactor,
    height: vp.height * vp.deviceScaleFactor
  };
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/* Playwright PNGs are 8-bit RGB or RGBA. Return null if the file is another shape. */
function decodePngPixels(buf) {
  if (!buf || buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50) return null;
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idat = [];
  while (offset + 8 <= buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const start = offset + 8;
    const end = start + len;
    if (end + 4 > buf.length) return null;
    if (type === 'IHDR') {
      width = buf.readUInt32BE(start);
      height = buf.readUInt32BE(start + 4);
      bitDepth = buf[start + 8];
      colorType = buf[start + 9];
      if (buf[start + 12] !== 0) return null;
    } else if (type === 'IDAT') {
      idat.push(buf.subarray(start, end));
    } else if (type === 'IEND') {
      break;
    }
    offset = end + 4;
  }
  const channels = colorType === 2 ? 3 : colorType === 6 ? 4 : colorType === 0 ? 1 : 0;
  if (!width || !height || bitDepth !== 8 || !channels || !idat.length) return null;
  let inflated;
  try { inflated = inflateSync(Buffer.concat(idat)); } catch { return null; }
  const stride = width * channels;
  if (inflated.length < (stride + 1) * height) return null;
  const pixels = Buffer.alloc(stride * height);
  let src = 0;
  for (let y = 0; y < height; y++) {
    const filter = inflated[src++];
    const row = y * stride;
    const prev = (y - 1) * stride;
    for (let x = 0; x < stride; x++) {
      const raw = inflated[src++];
      const left = x >= channels ? pixels[row + x - channels] : 0;
      const up = y > 0 ? pixels[prev + x] : 0;
      const upLeft = y > 0 && x >= channels ? pixels[prev + x - channels] : 0;
      let val = raw;
      if (filter === 1) val = (raw + left) & 255;
      else if (filter === 2) val = (raw + up) & 255;
      else if (filter === 3) val = (raw + ((left + up) >> 1)) & 255;
      else if (filter === 4) val = (raw + paeth(left, up, upLeft)) & 255;
      else if (filter !== 0) return null;
      pixels[row + x] = val;
    }
  }
  return { width, height, channels, pixels };
}

/* A blank page is one flat colour. Dark or simple title screens still have text, art, or UI. */
function isFlatColourShot(buf) {
  const img = decodePngPixels(buf);
  if (!img) return false;
  const { width, height, channels, pixels } = img;
  const total = width * height;
  const r0 = pixels[0];
  const g0 = channels === 1 ? pixels[0] : pixels[1];
  const b0 = channels === 1 ? pixels[0] : pixels[2];
  let different = 0;
  const limit = 8;
  for (let i = 0; i < total; i++) {
    const o = i * channels;
    const r = pixels[o];
    const g = channels === 1 ? r : pixels[o + 1];
    const b = channels === 1 ? r : pixels[o + 2];
    if (Math.abs(r - r0) > 12 || Math.abs(g - g0) > 12 || Math.abs(b - b0) > 12) {
      different++;
      if (different > limit) return false;
    }
  }
  return true;
}

async function launchBrowser(pw) {
  const chromium = pw.chromium;
  // Prefer Chromium's own GL path. Forcing SwiftShader hangs screenshots on some games
  // such as Map Room, while the default path still renders WebGL here and on CI.
  const attempts = [
    { headless: true },
    { headless: true, args: GL_ARGS },
    { headless: true, channel: 'chrome' },
    { headless: true, channel: 'chrome', args: GL_ARGS }
  ];
  if (process.env.CHROME_PATH) {
    attempts.push({ headless: true, executablePath: process.env.CHROME_PATH });
    attempts.push({ headless: true, executablePath: process.env.CHROME_PATH, args: GL_ARGS });
  }
  for (const p of ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) {
    if (existsSync(p)) {
      attempts.push({ headless: true, executablePath: p });
      attempts.push({ headless: true, executablePath: p, args: GL_ARGS });
    }
  }
  let last;
  for (const opts of attempts) {
    try { return await chromium.launch(opts); } catch (e) { last = e; }
  }
  throw new Error('Could not launch Chromium for Playwright. ' + (last && last.message || last) +
    '\nInstall a browser with:  npx playwright install chromium');
}

async function clickPlay(page, vp) {
  const groups = [
    page.locator('button.primary, [data-act="play"]'),
    page.getByRole('button', { name: PLAY_NAME }),
    page.locator('button, [role="button"], a.btn, .btn').filter({ hasText: PLAY_NAME })
  ];
  for (const group of groups) {
    const n = await group.count();
    for (let i = 0; i < n; i++) {
      const loc = group.nth(i);
      try {
        if (!await loc.isVisible()) continue;
        const box = await loc.boundingBox();
        if (!box || box.width < 2 || box.height < 2) continue;
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        // Animated WebGL menus often never become "stable", so click by point.
        if (vp && vp.hasTouch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        return true;
      } catch {
        try { await loc.dispatchEvent('click'); return true; } catch { /* next candidate */ }
      }
    }
  }
  return false;
}

function attachCollectors(page, bag) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') bag.consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    bag.pageErrors.push(err && err.message ? err.message : String(err));
  });
  page.on('response', (res) => {
    const status = res.status();
    if (status >= 400) bag.httpErrors.push(status + ' ' + res.url());
  });
}

async function capturePng(page, context, path, vp) {
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await page.screenshot({ path, type: 'png', timeout: 90000 });
      return;
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  // Headless Chrome on a busy runner sometimes refuses Playwright's screenshot.
  // A direct DevTools capture still writes a real frame when the page is alive.
  // Ask for the same device-pixel size Playwright uses, so a phone shot stays 2x.
  try {
    const client = await context.newCDPSession(page);
    const params = { format: 'png', fromSurface: true };
    if (vp) {
      params.clip = {
        x: 0,
        y: 0,
        width: vp.width,
        height: vp.height,
        scale: vp.deviceScaleFactor || 1
      };
    }
    const { data } = await client.send('Page.captureScreenshot', params);
    writeFileSync(path, Buffer.from(data, 'base64'));
    return;
  } catch (e) {
    last = e;
  }
  throw last;
}

async function captureViewportOnce(browser, target, vp, opts, base) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.deviceScaleFactor,
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    serviceWorkers: 'block'
  });
  const page = await context.newPage();
  const bag = { consoleErrors: [], pageErrors: [], httpErrors: [], shotErrors: [] };
  attachCollectors(page, bag);
  const url = base + '/' + target.page;
  const shots = [];
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    await page.waitForSelector('canvas, body', { timeout: 8000 }).catch(() => {});
    if (opts.wait) await new Promise((r) => setTimeout(r, opts.wait));
    const dir = join(opts.out, target.slug);
    mkdirSync(dir, { recursive: true });
    const titlePath = join(dir, vp.id + '.png');
    try {
      await capturePng(page, context, titlePath, vp);
      shots.push(titlePath);
    } catch (e) {
      bag.shotErrors.push(e && e.message ? e.message : String(e));
    }

    if (opts.clickPlay) {
      const clicked = await clickPlay(page, vp);
      if (!clicked) bag.pageErrors.push('click-play: no Play/Start button found');
      else {
        if (opts.wait) await new Promise((r) => setTimeout(r, opts.wait));
        const playPath = join(dir, vp.id + '-play.png');
        try {
          await capturePng(page, context, playPath, vp);
          shots.push(playPath);
        } catch (e) {
          bag.shotErrors.push(e && e.message ? e.message : String(e));
        }
      }
    }
  } catch (e) {
    bag.pageErrors.push(e && e.message ? e.message : String(e));
  }
  await context.close();
  return { bag, shots };
}

async function captureViewport(browser, target, vp, opts, base) {
  let result = await captureViewportOnce(browser, target, vp, opts, base);
  const shotFailed = (result.bag.shotErrors && result.bag.shotErrors.length) || result.shots.length === 0;
  if (shotFailed) {
    result = await captureViewportOnce(browser, target, vp, opts, base);
  }
  const { bag, shots } = result;

  const shotNotes = [];
  for (const path of shots) {
    if (!existsSync(path)) { shotNotes.push('missing screenshot ' + path); continue; }
    const buf = readFileSync(path);
    const size = pngSize(buf);
    const want = expectedShotSize(vp);
    const cssSized = size && size.width === vp.width && size.height === vp.height;
    const deviceSized = size && size.width === want.width && size.height === want.height;
    if (!size) shotNotes.push(path + ' is not a PNG');
    else if (!cssSized && !deviceSized) {
      shotNotes.push(path + ' is ' + size.width + 'x' + size.height + ', expected ' + want.width + 'x' + want.height);
    } else if (buf.length < 2000) shotNotes.push(path + ' is too small to be a real frame (' + buf.length + ' bytes)');
    else if (isFlatColourShot(buf)) shotNotes.push(path + ' is a single flat colour, not a real frame');
  }
  return { vp, shots, bag, shotNotes };
}

function reportTarget(target, results) {
  const errors = [];
  console.log(target.slug + '  ' + target.page);
  for (const r of results) {
    for (const shot of r.shots) console.log('  shot  ' + r.vp.id + '  ' + shot);
    for (const n of r.shotNotes) errors.push(target.slug + ' ' + r.vp.id + ': ' + n);
    for (const m of r.bag.shotErrors || []) errors.push(target.slug + ' ' + r.vp.id + ': screenshot: ' + m);
    for (const m of r.bag.consoleErrors) {
      if (isAllowedError(target.slug, m)) {
        console.log('  allow  ' + r.vp.id + '  ' + m.split('\n')[0]);
        continue;
      }
      errors.push(target.slug + ' ' + r.vp.id + ': console.error: ' + m);
    }
    for (const m of r.bag.pageErrors) {
      if (isAllowedError(target.slug, m)) {
        console.log('  allow  ' + r.vp.id + '  ' + m.split('\n')[0]);
        continue;
      }
      errors.push(target.slug + ' ' + r.vp.id + ': pageerror: ' + m);
    }
    for (const m of r.bag.httpErrors) errors.push(target.slug + ' ' + r.vp.id + ': HTTP ' + m);
  }
  return errors;
}

async function main() {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); }
  catch (e) {
    console.error(e.message);
    console.error(USAGE);
    process.exit(2);
  }
  if (opts.help || (!opts.allSmoke && !opts.slugs.length)) {
    console.log(USAGE);
    process.exit(opts.help ? 0 : 2);
  }

  const catalog = loadCatalog();
  const targets = [];
  if (opts.allSmoke) targets.push(...smokeTargets(catalog));
  for (const slug of opts.slugs) {
    const t = gamePage(slug, catalog);
    if (t.error) {
      console.error('ERROR: ' + t.error);
      process.exit(1);
    }
    if (!targets.some((x) => x.slug === t.slug)) targets.push(t);
  }
  if (!targets.length) {
    console.error('No games to capture.');
    process.exit(1);
  }

  let pw;
  try { pw = await loadPlaywright(); }
  catch (e) {
    console.error(e.message);
    process.exit(2);
  }

  mkdirSync(opts.out, { recursive: true });
  let server = null;
  let base = opts.url;
  if (!base) {
    const started = await startStaticServer(ROOT);
    server = started.server;
    base = started.base;
    console.log('serving ' + ROOT + ' at ' + base);
  } else {
    console.log('using ' + base);
  }

  const browser = await launchBrowser(pw);
  const allErrors = [];
  let shotCount = 0;
  try {
    for (const target of targets) {
      const results = [];
      for (const vp of VIEWPORTS) results.push(await captureViewport(browser, target, vp, opts, base));
      const errors = reportTarget(target, results);
      allErrors.push(...errors);
      for (const r of results) shotCount += r.shots.length;
    }
  } finally {
    await browser.close();
    if (server) await new Promise((r) => server.close(r));
  }

  const faviconHits = allErrors.filter((e) => /favicon\.ico/i.test(e));
  for (const e of allErrors) console.log('ERROR: ' + e);
  console.log(targets.length + ' game' + (targets.length === 1 ? '' : 's') + ', ' +
    shotCount + ' screenshots, ' + allErrors.length + ' errors, ' +
    faviconHits.length + ' favicon.ico issues.');

  const summary = {
    games: targets.map((t) => t.slug),
    screenshots: shotCount,
    errors: allErrors,
    faviconIco: faviconHits.length
  };
  writeFileSync(join(opts.out, 'report.json'), JSON.stringify(summary, null, 2));

  if (allErrors.length && !opts.allowErrors) process.exit(1);
}

main().catch((e) => {
  console.error(e && e.stack || e);
  process.exit(1);
});
