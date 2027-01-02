// Opens every screen (title with the sound prompt showing, play, pause, result card) at five screen sizes and fails
// if any words or buttons fall off the screen. Also saves a picture of each for looking at.
// Usage: node tools/sizes.mjs [outDir]
import { mkdirSync } from 'node:fs';
import { playwright, serve, open } from './browser.mjs';
const out = process.argv[2] || '/tmp/bc-sizes'; mkdirSync(out, { recursive: true });
const pw = await playwright(), srv = await serve();
// phone upright, two phones on their side (with the browser bar taking its share), a desktop, and a Google TV (960x540 in CSS pixels)
const sizes = [['phone', 412, 915, true], ['side850', 850, 360, true], ['side740', 740, 340, true], ['desktop', 1280, 720, false], ['tv540', 960, 540, false]];
const offScreen = () => {
  const vh = innerHeight, vw = innerWidth, bad = [];
  for (const e of document.querySelectorAll('#menu *, #pill:not(.off), #hint.on, #hud *, .tbtn')) {
    if (e.children.length && e.tagName !== 'BUTTON') continue;            // leaves and buttons only
    if (e.closest('h1')) continue;                                        // the tilted name is judged by eye, its box overstates it
    const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) continue;
    if (b.top < -1 || b.bottom > vh + 1 || b.left < -1 || b.right > vw + 1) bad.push(`${e.className || e.tagName} "${(e.textContent || '').slice(0, 20)}" ${Math.round(b.left)},${Math.round(b.top)} to ${Math.round(b.right)},${Math.round(b.bottom)}`);
  }
  return bad;
};
let fails = 0;
for (const [id, width, height, touch] of sizes) {
  const errors = []; const { browser, page } = await open(pw, srv.url, { width, height, touch, dsf: touch ? 2 : 1, query: 'harness=1&seed=5&lite=' + (touch ? 1 : 0), errors });
  const shot = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: `${out}/${id}-${name}.png` }); const bad = await page.evaluate(offScreen); if (bad.length) { fails++; console.log(`FAIL ${id} ${name}:\n  ` + bad.join('\n  ')); } };
  await page.waitForTimeout(700);
  await page.evaluate(() => { const b = window.__bc; b.advance(6); b.ui.pill = () => {}; document.getElementById('pill').classList.remove('off'); });
  await shot('title');
  await page.evaluate(() => { const b = window.__bc; document.getElementById('pill').classList.add('off'); b.start(); b.advance(2.5); b.S.view.snap = true; });
  await shot('play');
  await page.evaluate(() => window.__bc.H.pause());
  await shot('pause');
  await page.evaluate(() => { const b = window.__bc; b.H.menu('resume', 'pause'); const g = b.game; g.player.hp = 1; g.player.inv = 0; g._damage(g.player, 20, null, 'rock', g.player.x, g.player.y); b.advance(9); });
  await page.waitForSelector('#menu.over', { timeout: 60000 }).catch(() => { fails++; console.log(`FAIL ${id}: no result card`); });
  await shot('over');
  if (errors.length) { fails++; console.log(`FAIL ${id} page errors:\n  ` + errors.slice(0, 6).join('\n  ')); }
  console.log(id, `${width}x${height}`, 'done');
  await browser.close();
}
srv.close();
console.log(fails ? `${fails} FAILED` : `all ${sizes.length} sizes clean, pictures in ${out}`);
process.exit(fails ? 1 : 0);
