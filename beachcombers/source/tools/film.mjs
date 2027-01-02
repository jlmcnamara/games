// Plays a stand-in run and photographs the moments that matter. Usage: node tools/film.mjs [outDir] [w] [h] [lite] [clean]
import { mkdirSync } from 'node:fs';
import { playwright, serve, open } from './browser.mjs';
const out = process.argv[2] || '/tmp/bc-film', W = Number(process.argv[3] || 1280), Hh = Number(process.argv[4] || 720), lite = process.argv[5] === 'lite' ? 1 : 0, clean = process.argv[6] === 'clean' ? 1 : 0;
mkdirSync(out, { recursive: true });
const pw = await playwright(), srv = await serve(), errors = [];
const { browser, page } = await open(pw, srv.url, { width: W, height: Hh, touch: W < 700, dsf: W < 700 ? 2 : 1, query: `harness=1&auto=1&seed=${process.argv[7] || 77}&tide=${process.argv[8] || 3}&lite=${lite}&clean=${clean}&zoom=${process.argv[9] || 1}`, errors });
await page.waitForTimeout(800); await page.evaluate(() => window.__bc.start());
const shoot = async (name) => { await page.waitForTimeout(600); await page.screenshot({ path: `${out}/${name}.png`, timeout: 180000 }); console.log('shot', name, await page.evaluate(() => { const g = window.__bc.game; return `t=${g.time.toFixed(1)} hp=${g.player.hp} rivals=${g.rivals().length} tow=${!!g.player.tow}`; })); };
await page.evaluate(() => window.__bc.film(4)); await shoot('a-opening');
let n = 0;
for (const [name, until] of [['b-myhit', { type: 'hit', mine: true, power: 0.6, after: 4 }], ['c-onme', { type: 'hit', onMe: true, after: 3 }], ['d-sink', { type: 'sink', after: 10 }], ['e-myhit2', { type: 'hit', mine: true, power: 0.8, after: 5 }]]) {
  const got = await page.evaluate((u) => { for (let i = 0; i < 12; i++) if (window.__bc.film(5, u)) return true; return false; }, until); if (got) { await shoot(name); n++; } else console.log('never saw', name);
}
if (errors.length) console.log('ERRORS', errors.slice(0, 5)); await browser.close(); srv.close();
