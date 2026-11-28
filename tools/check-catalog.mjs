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
if (!slugs.has(catalog.featured)) errors.push('featured "' + catalog.featured + '" is not a slug in the list');
const used = new Set(games.map((g) => g && g.shelf));
for (const s of shelves) if (!used.has(s)) warnings.push('shelf "' + s + '" has no games and will not show');

for (const w of warnings) console.log('note:  ' + w);
for (const e of errors) console.log('ERROR: ' + e);
console.log(games.length + ' games, ' + shelves.size + ' shelves, ' + errors.length + ' errors, ' + warnings.length + ' notes.');
process.exit(errors.length ? 1 : 0);
