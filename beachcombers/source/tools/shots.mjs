// Takes pictures of the game at the sizes it claims, at set moments, for looking at. Usage: node tools/shots.mjs [outDir] [lite]
import { mkdirSync } from 'node:fs';
import { playwright, serve, open } from './browser.mjs';
const out = process.argv[2] || '/tmp/bc-shots', lite = process.argv[3] === 'lite' ? 1 : 0; mkdirSync(out, { recursive: true });
const pw = await playwright(), srv = await serve();
// desktop and phone upright are the claimed sizes; "wide" adds a phone on its side and a Google TV (960x540 in CSS pixels)
const all = [{ id: 'desktop', width: 1280, height: 720 }, { id: 'phone', width: 412, height: 915, touch: true, dsf: 2 }, { id: 'phone-wide', width: 915, height: 412, touch: true, dsf: 2 }, { id: 'tv540', width: 960, height: 540, dsf: 2 }];
const sizes = process.argv.includes('wide') ? all.slice(2) : process.argv.includes('all') ? all : all.slice(0, 2);
let bad = 0;
for (const sz of sizes) {
  const errors = []; const { browser, page } = await open(pw, srv.url, { ...sz, query: `harness=1&seed=5&lite=${sz.touch ? 1 : lite}`, errors });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__bc.advance(6)); await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${sz.id}-1-title.png` });
  await page.evaluate(() => { window.__bc.start(); window.__bc.advance(2.2); }); await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${sz.id}-2-start.png` });
  // drive north through the first log, then swing around
  await page.evaluate(() => { const g = window.__bc.game; for (let i = 0; i < 60 * 5; i++) { g.input.mx = i < 150 ? -0.35 : 0.9; g.input.my = i < 150 ? -1 : -0.2; g.step(); } const ev = g.drain(); window.__bc.R.fx(ev, g); }); await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${sz.id}-3-towing.png` });
  await page.evaluate(() => { const b = window.__bc; b.S.game = new b.game.constructor({ seed: 21, auto: true }); b.S.game.tide = 2; b.S.game._nextTide(); b.advance(26); b.S.view.snap = true; }); await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/${sz.id}-4-fight.png` });
  if (errors.length) { bad++; console.log(sz.id, 'ERRORS:\n' + errors.slice(0, 8).join('\n')); } else console.log(sz.id, 'ok');
  await browser.close();
}
srv.close(); process.exit(bad ? 1 : 0);
