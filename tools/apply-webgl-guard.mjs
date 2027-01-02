/* Inlines tools/webgl-guard.js into every WebGL game page. Safe to run again: it replaces the old copy.
   Usage: node tools/apply-webgl-guard.mjs [--check] */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED = ['beachcombers', 'corked-screw', 'cozy-hut', 'crash-cymbal-kid', 'crayon-surf-slide', 'el-pescador-beach-dig', 'enforcer-26',
  'fall-up', 'fat-chance', 'huell-and-the-rock', 'little-tokyo-noir', 'map-room', 'piaffe-or-perish', 'roof-club', 'roof-club-36',
  'roof-run-classic', 'shaughnessy-glow', 'skyguard-vanguard', 'skyguard-vanguard-godot', 'space-hoops', 'tagesgaehn',
  'trading-places', 'tunnel-to-china', 'whistler', 'yvr-arrivals'];
/* These still play without WebGL (2D canvas or flat art), so the guard stays quiet unless the game itself crashes. */
const OPTIONAL = ['golden-hour-california', 'mcginley-three-way', 'pocket-bowl', 'roof-run', 'the-black-cord', 'the-saturday-call', 'the-saturday-call/after-hours',
  'the-saturday-call/source', 'unfold-and-play'];

const check = process.argv.includes('--check');
const code = readFileSync(join(root, 'tools/webgl-guard.js'), 'latin1').trim();
if (/<\/script|[^\x00-\x7f]/i.test(code)) throw new Error('Guard must be ASCII and must not contain a closing script tag.');
const OLD = /\r?\n<script id="arcade-webgl-guard"[^>]*>[\s\S]*?<\/script>/;
let bad = 0;
for (const slug of [...REQUIRED, ...OPTIONAL]) {
  const file = join(root, slug, 'index.html');
  const before = readFileSync(file, 'latin1'); // latin1 round-trips every byte
  const clean = before.replace(OLD, '');
  const at = /<meta\s+charset=["']?utf-?8["']?\s*\/?>/i.exec(clean.slice(0, 4000));
  if (!at) { console.error('NO CHARSET TAG ' + slug); bad++; continue; }
  const end = at.index + at[0].length;
  if (/<script/i.test(clean.slice(0, at.index))) { console.error('SCRIPT BEFORE GUARD ' + slug); bad++; }
  const home = '../'.repeat(slug.split('/').length);
  const tag = '\n<script id="arcade-webgl-guard" data-home="' + home + '"' + (OPTIONAL.includes(slug) ? ' data-optional' : '') + '>\n' + code + '\n</script>';
  const after = clean.slice(0, end) + tag + clean.slice(end);
  if (after === before) continue;
  if (check) { console.error('OUT OF DATE ' + slug); bad++; } else { writeFileSync(file, after, 'latin1'); console.log('guarded ' + slug); }
}
process.exit(bad ? 1 : 0);
