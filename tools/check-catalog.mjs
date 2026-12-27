// Checks games.json before you push. Run from the repo root:  node tools/check-catalog.mjs
// Exits with an error if anything would break the launcher or the offline worker.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';

const errors = [];
const warnings = [];
let catalog;
try {
  catalog = JSON.parse(readFileSync('games.json', 'utf8'));
} catch (e) {
  console.error('games.json is not valid JSON: ' + e.message);
  process.exit(1);
}

const shelves = new Set((catalog.shelves || []).map((s) => s && s.id));
const slugs = new Set();
const games = Array.isArray(catalog.games) ? catalog.games : [];
if (!games.length) errors.push('No games in the "games" list.');

for (const [i, g] of games.entries()) {
  const at = g && g.slug ? g.slug : '#' + i;
  if (!g || typeof g !== 'object') { errors.push(at + ': entry is not an object'); continue; }
  if (!/^[a-z0-9][a-z0-9-]*$/.test(g.slug || '')) errors.push(at + ': slug must be lowercase letters, numbers and dashes');
  if (slugs.has(g.slug)) errors.push(at + ': slug is listed twice');
  slugs.add(g.slug);
  if (!g.title) errors.push(at + ': missing title');
  if (!shelves.has(g.shelf)) errors.push(at + ': shelf "' + g.shelf + '" is not in the shelves list');
  if (!g.kind) warnings.push(at + ': no kind (the short line under the title)');
  if (!g.tagline) warnings.push(at + ': no tagline');
  if (g.tagline && g.tagline.length > 150) warnings.push(at + ': tagline is ' + g.tagline.length + ' characters; keep it under 150 for the TV');
  if (g.players !== undefined && !(Array.isArray(g.players) && g.players.length === 2 && g.players.every(Number.isInteger) && g.players[0] <= g.players[1])) errors.push(at + ': players must look like [1, 2]');
  if (g.play !== undefined && (typeof g.play !== 'string' || !g.play.trim())) errors.push(at + ': play must be a short phrase, like "1 player vs computer"');
  const CONTROLS = ['gamepad', 'remote', 'touch', 'keyboard', 'mouse'];
  if (g.controls !== undefined && !(Array.isArray(g.controls) && g.controls.every((c) => CONTROLS.includes(c)))) errors.push(at + ': controls must list only ' + CONTROLS.join(', '));
  if (g.status !== 'concept' && (!Array.isArray(g.players) || !Array.isArray(g.controls))) warnings.push(at + ': add players (people, not computer opponents) and controls');
  if (g.updated !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(g.updated)) errors.push(at + ': updated must be a date like 2026-11-27');
  if (g.status !== undefined && !['live', 'concept'].includes(g.status)) errors.push(at + ': status must be "live" or "concept"');
  for (const key of ['tint', 'accent']) if (g[key] !== undefined && !/^#[0-9a-f]{6}$/i.test(g[key])) errors.push(at + ': ' + key + ' must be a color like #1a2b3c');
  const local = !g.url || !/^https?:/i.test(g.url);
  if (local) {
    const page = g.url ? g.url.replace(/^\.?\//, '') : g.slug + '/index.html';
    if (!existsSync(page.endsWith('/') ? page + 'index.html' : page)) errors.push(at + ': no game file at ' + page);
  }
  for (const key of ['poster', 'backdrop']) {
    if (!g[key]) { warnings.push(at + ': no ' + key + ' (the launcher shows a color tile instead)'); continue; }
    if (!/^https?:/i.test(g[key]) && !existsSync(g[key])) errors.push(at + ': ' + key + ' file not found: ' + g[key]);
  }
  for (const [k, v] of Object.entries(g)) if (typeof v === 'string' && /[—–]/.test(v)) warnings.push(at + ': ' + k + ' has a long dash; use a comma or period');
}
// Catalog rules: one tile per game on the home screen.
const bySlug = new Map(games.filter((g) => g && g.slug).map((g) => [g.slug, g]));
const home = [];
for (const g of games) {
  if (!g || !g.slug) continue;
  if (g.versionOf !== undefined) {
    const main = bySlug.get(g.versionOf);
    if (!main) errors.push(g.slug + ': versionOf "' + g.versionOf + '" is not a slug in the list');
    else if (main.versionOf) errors.push(g.slug + ': versionOf must point to the main game, not to another version');
    else if (main.slug === g.slug) errors.push(g.slug + ': a game cannot be a version of itself');
    continue;
  }
  home.push(g);
}
if (bySlug.get(catalog.featured) && bySlug.get(catalog.featured).versionOf) errors.push('featured "' + catalog.featured + '" is an earlier version; feature the main game');
const key = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
for (let i = 0; i < home.length; i++) for (let j = i + 1; j < home.length; j++) {
  const a = key(home[i].title), b = key(home[j].title);
  if (!a || !b) continue;
  if (a === b) errors.push(home[i].slug + ' and ' + home[j].slug + ': same title on the home screen; rename one or mark the older one versionOf the other');
  else if (b.startsWith(a + ' ') || a.startsWith(b + ' ')) errors.push(home[i].slug + ' and ' + home[j].slug + ': titles look like two copies of one game; mark the older one versionOf the other, or rename it');
}
const homeShelf = new Map();
for (const g of home) homeShelf.set(g.shelf, (homeShelf.get(g.shelf) || 0) + 1);
for (const [s, n] of homeShelf) if (n < 3) warnings.push('shelf "' + s + '" shows only ' + n + ' game' + (n === 1 ? '' : 's') + '; fold it into another shelf or add games');
if (!slugs.has(catalog.featured)) errors.push('featured "' + catalog.featured + '" is not a slug in the list');
const used = new Set(games.map((g) => g && g.shelf));
for (const s of shelves) if (!used.has(s)) warnings.push('shelf "' + s + '" has no games and will not show');

// Pixel 8 Pro / mobile WebGL safety check. Warns only; it never changes the exit code unless --strict-webgl is passed.
// Flags: --webgl shows every WebGL game (passing ones too), --strict-webgl also exits 1 when a WebGL game has warnings.
const args = new Set(process.argv.slice(2));
const webglNotes = [];
const webglSummary = { games: 0, pass: 0, warn: 0, minified: 0 };

// Bundled libraries we never scan: vendor folders and three.js / minified library files.
const SKIP_DIRS = new Set(['lib', 'vendor', 'node_modules', 'source', 'dist']);
const SKIP_FILE = /^(three[\w.-]*\.js|.*\.min\.js|.*\.worklet\.js)$/i;
const LONG_LINE = 4000; // minified vendor/Three.js lines are longer than this; drop them so only game code is scanned

function gameFiles(page) {
  const root = page.split('/')[0];
  const out = [];
  const walk = (dir) => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = dir + '/' + e.name;
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); }
      else if (/\.(html|m?js|css)$/i.test(e.name) && !SKIP_FILE.test(e.name) && e.name !== 'build.mjs') out.push(p);
    }
  };
  if (existsSync(root) && statSync(root).isDirectory()) walk(root);
  else if (existsSync(page)) out.push(page);
  return out;
}

// Linear comment stripper (no regex backtracking): removes /* */ and <!-- --> comments, keeps line structure.
function stripComments(text) {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const a = text.indexOf('/*', i), b = text.indexOf('<!--', i);
    let start = -1, close = '';
    if (a !== -1 && (b === -1 || a < b)) { start = a; close = '*/'; }
    else if (b !== -1) { start = b; close = '-->'; }
    if (start === -1) { out += text.slice(i); break; }
    out += text.slice(i, start);
    const end = text.indexOf(close, start + 2);
    if (end === -1) break;
    const removed = text.slice(start, end);
    for (const ch of removed) if (ch === '\n') out += '\n';
    i = end + close.length;
  }
  return out;
}

const RX = {
  three: /WebGLRenderer|__THREE__|THREE\.REVISION|from ?['"]three['"]/,
  webglCtx: /getContext\(\s*['"](?:webgl2?|experimental-webgl)['"]/,
  pixi: /pixi-webgl|PIXI\.WebGLRenderer|new PIXI\.Application/,
  godot: /GodotEventListeners|godotengine\.org/,
  heavyNew: /new\s+(?:[\w$]+\s*\.\s*)?Mesh(?:Standard|Physical)Material\b/g,
  heavySwap: /\.\s*Mesh(?:Standard|Physical)Material\s*=\s*(?!>)/,
  lambertBasic: /Mesh(?:Lambert|Basic)Material/,
  canvasTex: /new\s+(?:[\w$]+\s*\.\s*)?CanvasTexture\b/,
  mipOff: /generateMipmaps\s*(?:=|:)\s*(?:false|!1)|['"]generateMipmaps['"]\s*,\s*(?:false|!1)/,
  lost: /addEventListener\(\s*['"]webglcontextlost['"]|\.onwebglcontextlost\s*=/,
  libLostBefore: /data-engine/,
  dprCall: /\.setPixelRatio\s*\(/g,
  rawDpr: /(?:width|height)\s*=\s*[^;\n]*\bdevicePixelRatio\b/,
};

function mobileCapNearby(text, name) {
  // A variable cap counts when it is built with Math.min(...) and some branch is <= 1.5 (mobile/safe mode).
  const re = new RegExp('(?:const|let|var)?\\s*\\b' + name.replace(/\$/g, '\\$') + '\\s*=\\s*([^;\\n]{0,200})', 'g');
  let m;
  while ((m = re.exec(text))) {
    const expr = m[1];
    // Math.min(...) caps, or a conditional like "safe ? 1 : lightMode ? 1.25 : 1.65" with a mobile/safe branch.
    const conditional = expr.includes('?') && /safe|mobile|phone|coarse|touch|lite|low/i.test(expr);
    if (!/Math\.min/.test(expr) && !conditional) continue;
    const nums = (expr.match(/\b\d*\.?\d+\b/g) || []).map(Number).filter((n) => n > 0 && n <= 4);
    if (nums.some((n) => n <= 1.5)) return true;
  }
  return false;
}

function checkDpr(text) {
  const problems = [];
  let m;
  let calls = 0;
  RX.dprCall.lastIndex = 0;
  while ((m = RX.dprCall.exec(text))) {
    let depth = 1, j = m.index + m[0].length;
    while (j < text.length && depth && j - m.index < 300) {
      if (text[j] === '(') depth++;
      else if (text[j] === ')') depth--;
      j++;
    }
    const arg = text.slice(m.index + m[0].length, j - 1).trim();
    if (/^(?:currentPixelRatio|1)$/.test(arg)) continue; // three.js XR internals
    calls++;
    if (/Math\.min/.test(arg)) {
      const nums = (arg.match(/\b\d*\.?\d+\b/g) || []).map(Number).filter((n) => n > 0 && n <= 4);
      if (nums.length && Math.max(...nums) <= 1.5) continue;
      if (nums.length && /(?:safe|SAFE|mobile|phone|coarse|touch|lite|low)/.test(arg) && Math.min(...nums) <= 1.5) continue;
      const vars = arg.replace(/devicePixelRatio/g, '').match(/[A-Za-z_$][\w$]*/g) || [];
      if (vars.some((v) => !['Math', 'min', 'window', 'or'].includes(v) && mobileCapNearby(text, v))) continue;
      problems.push('setPixelRatio(' + arg.slice(0, 60) + ') can go above 1.5 on phones');
    } else if (/^[\w$.]+$/.test(arg)) {
      const name = arg.split('.').pop();
      if (mobileCapNearby(text, name) || mobileCapNearby(text, arg)) continue;
      // look for a cap assigned to this variable anywhere
      const def = new RegExp('\\b' + name.replace(/\$/g, '\\$') + '\\s*=\\s*Math\\.min\\([^;\\n]{0,200}');
      const d = text.match(def);
      if (d) {
        const nums = (d[0].match(/\b\d*\.?\d+\b/g) || []).map(Number).filter((n) => n > 0 && n <= 4);
        if (nums.some((n) => n <= 1.5)) continue;
        problems.push('pixel ratio "' + arg + '" is capped above 1.5 on phones');
        continue;
      }
      if (/devicePixelRatio/.test(arg)) { problems.push('setPixelRatio(' + arg + ') is not capped'); continue; }
      problems.push('setPixelRatio(' + arg + ') has no visible mobile cap of 1.5 or less');
    } else if (/devicePixelRatio/.test(arg)) {
      problems.push('setPixelRatio(' + arg.slice(0, 60) + ') is not capped');
    }
  }
  if (!calls && RX.rawDpr.test(text) && !/Math\.min\([^;\n]{0,80}devicePixelRatio|devicePixelRatio[^;\n]{0,40}Math\.min/.test(text)) {
    // raw WebGL canvas sized straight from devicePixelRatio
    const mm = text.match(/Math\.min\([^)\n]{0,60}devicePixelRatio[^)\n]{0,60}\)|Math\.min\(\s*(?:window\.)?devicePixelRatio[^)\n]{0,60}\)/);
    if (!mm) problems.push('canvas is sized from devicePixelRatio with no cap');
  }
  return [...new Set(problems)];
}

function checkCss(css) {
  const found = new Set();
  const re = /([^{}]*)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const body = m[2];
    const sel = m[1].trim().split('\n').pop().trim().slice(-50);
    for (const d of body.matchAll(/(?<![\w-])(backdrop-filter|mix-blend-mode|filter)\s*:\s*([^;!}]+)/g)) {
      const prop = d[1], val = d[2].trim();
      if (/^(?:none|normal|unset|initial)$/.test(val)) continue;
      if (prop === 'filter' && !/blur\(/.test(val)) continue; // drop-shadow/brightness on text is cheap
      if (prop === 'backdrop-filter' && /::backdrop\b/.test(sel)) continue; // native dialog backdrop, only while a dialog is open
      found.add(prop + ' on "' + sel + '"');
    }
  }
  return [...found];
}

function scanWebglGame(g) {
  const page = (g.url ? g.url.replace(/^\.?\//, '') : g.slug + '/index.html');
  if (/^https?:/i.test(page)) return null;
  const files = gameFiles(page.endsWith('/') ? page + 'index.html' : page);
  let raw = '', code = '', css = '', longChars = 0, allChars = 0, engine = '';
  for (const f of files) {
    let s;
    try { s = readFileSync(f, 'utf8'); } catch { continue; }
    raw += s + '\n';
    allChars += s.length;
    const kept = [];
    for (const line of s.split('\n')) {
      if (line.length > LONG_LINE) { longChars += line.length; continue; }
      kept.push(line);
    }
    const text = kept.join('\n');
    if (f.endsWith('.css')) css += text + '\n';
    else {
      code += text + '\n';
      for (const st of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) css += st[1] + '\n';
    }
  }
  const isThree = RX.three.test(raw);
  const isWebgl = isThree || RX.webglCtx.test(raw) || RX.pixi.test(raw);
  if (!isWebgl) return null;
  if (RX.godot.test(raw)) engine = 'Godot';
  else if (/Phaser v|phaser\.io/.test(raw)) engine = 'Phaser';
  else if (isThree) engine = 'Three.js';
  else if (RX.pixi.test(raw)) engine = 'PixiJS';
  else engine = 'raw WebGL';

  code = stripComments(code);
  css = stripComments(css);
  const warnings = [];
  // Readable game code names Three.js classes; a minified bundle renames them, so material/texture checks can't see them.
  const readable = !isThree || /(?:[\w$]+\s*\.\s*|new\s+)(?:Mesh\w+Material|CanvasTexture|WebGLRenderer)\b/.test(code) || /\bTHREE\b/.test(code);
  const minified = isThree && !readable;

  if (isThree && readable) {
    const heavy = (code.match(RX.heavyNew) || []).length;
    const fallback = RX.heavySwap.test(code) ||
      (RX.lambertBasic.test(code) && /(?:safe|SAFE|mobile|phone|coarse|lightMode|lowEnd|lite)\w*[^\n]{0,80}\?[^\n]{0,80}Mesh(?:Lambert|Basic)Material|Mesh(?:Lambert|Basic)Material[^\n]{0,40}:[^\n]{0,60}Mesh(?:Standard|Physical)Material/.test(code));
    if (heavy && !fallback) warnings.push('uses MeshStandardMaterial/MeshPhysicalMaterial (' + heavy + 'x) with no Lambert/Basic mobile fallback');
    if (RX.canvasTex.test(code) && !RX.mipOff.test(code)) warnings.push('CanvasTexture without generateMipmaps = false (mipmaps + anisotropy cost GPU memory on phones)');
  }
  for (const p of checkDpr(code)) warnings.push(p);
  // three.js registers its own webglcontextlost listener (right after it stamps data-engine); only a game listener counts as recovery.
  let gameLost = false;
  for (const m of code.matchAll(/addEventListener\(\s*['"]webglcontextlost['"]|\.onwebglcontextlost\s*=/g)) {
    if (!RX.libLostBefore.test(code.slice(Math.max(0, m.index - 160), m.index))) gameLost = true;
  }
  if (engine === 'Godot') gameLost = true; // the Godot engine shell handles it
  if (!gameLost) warnings.push('no webglcontextlost listener in game code (no recovery after a GPU reset)');
  const fx = checkCss(css);
  if (fx.length) warnings.push('CSS effects over the WebGL canvas: ' + fx.slice(0, 3).join(', ') + (fx.length > 3 ? ' and ' + (fx.length - 3) + ' more' : ''));
  return { slug: g.slug, engine, minified, warnings };
}

for (const w of warnings) console.log('note:  ' + w);
for (const e of errors) console.log('ERROR: ' + e);
console.log(games.length + ' games, ' + shelves.size + ' shelves, ' + errors.length + ' errors, ' + warnings.length + ' notes.');
// Pixel WebGL report (separate from the catalog notes above).
for (const g of games) {
  if (!g || !g.slug) continue;
  let r;
  try { r = scanWebglGame(g); } catch (e) { webglNotes.push('webgl: ' + g.slug + ': check skipped (' + e.message + ')'); continue; }
  if (!r) continue;
  webglSummary.games++;
  if (r.minified) webglSummary.minified++;
  const tag = r.engine + (r.minified ? ', minified bundle: material/texture checks limited' : '');
  if (r.warnings.length) {
    webglSummary.warn++;
    for (const w of r.warnings) webglNotes.push('webgl: ' + r.slug + ' (' + tag + '): ' + w);
  } else {
    webglSummary.pass++;
    if (args.has('--webgl') || args.has('--strict-webgl')) webglNotes.push('webgl: ' + r.slug + ' (' + tag + '): passes');
  }
}
for (const n of webglNotes) console.log(n);
if (webglSummary.games) console.log('Pixel WebGL check: ' + webglSummary.games + ' WebGL games, ' + webglSummary.pass + ' pass, ' + webglSummary.warn + ' with warnings' + (webglSummary.minified ? ' (' + webglSummary.minified + ' minified bundles)' : '') + '.' + (args.has('--webgl') || args.has('--strict-webgl') ? '' : ' Use --webgl to list passing games.'));
process.exit(errors.length || (args.has('--strict-webgl') && webglSummary.warn) ? 1 : 0);
