// Checks games.json before you push. Run from the repo root:  node tools/check-catalog.mjs
// Exits with an error if anything would break the launcher or the offline worker.
import { readFileSync, existsSync } from 'node:fs';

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

for (const w of warnings) console.log('note:  ' + w);
for (const e of errors) console.log('ERROR: ' + e);
console.log(games.length + ' games, ' + shelves.size + ' shelves, ' + errors.length + ' errors, ' + warnings.length + ' notes.');
process.exit(errors.length ? 1 : 0);
