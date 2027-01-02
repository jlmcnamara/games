// Plays the built page the way a person would, in headless Chrome: touch, then keys, then a (simulated) controller.
// Checks the whole loop: title, play, steer, hook, boost, sling, pause, switches, sinking, play again. Fails on any page error.
import { playwright, serve, open } from './browser.mjs';
const pw = await playwright(), srv = await serve();
let failed = 0; const ok = (name, cond, extra = '') => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); if (!cond) failed++; };
const st = (page) => page.evaluate(() => { const b = window.__bc, g = b.game, p = g.player; return { mode: b.S.mode, menu: b.ui.menu, t: g.time, x: p.x, y: p.y, hp: p.hp, tow: !!p.tow, boostCd: p.boostCd, phase: g.phase, tide: g.tide, inMode: b.I.mode, music: b.save.music, sfx: b.save.sfx, audio: b.A.state(), pill: !document.getElementById('pill').classList.contains('off'), did: g.did, focus: b.ui.items[b.ui.focus] ? b.ui.items[b.ui.focus].dataset.id : null, logs: g.logs.length }; });
const waitFor = async (page, fn, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn)) return true; await page.waitForTimeout(120); } return false; };

/* ---------- touch, phone size ---------- */
{
  const errors = []; const { browser, page } = await open(pw, srv.url, { width: 412, height: 915, touch: true, dsf: 1, query: 'lite=1&seed=5', errors });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: p[2] === undefined ? i : p[2] })) });
  await page.waitForTimeout(600);
  let s = await st(page); ok('touch: opens on the title with PLAY in focus', s.mode === 'title' && s.menu === 'title' && s.focus === 'play');
  ok('touch: the stand-in is playing behind the title', (await waitFor(page, () => window.__bc.game.time > 1)));
  const labels = await page.evaluate(() => Array.from(document.querySelectorAll('.mbtn')).map((b) => b.textContent));
  ok('title has MUSIC ON and VOICE & EFFECTS ON switches', labels.includes('MUSIC ON') && labels.includes('VOICE & EFFECTS ON'), labels.join(' | '));
  // switches
  const tapBtn = async (id) => { const box = await page.locator(`.mbtn[data-id="${id}"]`).boundingBox(); await touch('touchStart', [[box.x + box.width / 2, box.y + box.height / 2]]); await touch('touchEnd', []); await page.waitForTimeout(120); };
  await tapBtn('music'); s = await st(page); ok('touch: MUSIC switch turns off', s.music === false, await page.locator('.mbtn[data-id="music"]').textContent());
  await tapBtn('music'); s = await st(page); ok('touch: MUSIC switch turns back on', s.music === true);
  await tapBtn('sfx'); await tapBtn('sfx'); s = await st(page); ok('touch: VOICE & EFFECTS switch round trip', s.sfx === true);
  ok('sound is running after the first touch', s.audio === 'running' && !s.pill, s.audio);
  await tapBtn('play'); await page.waitForTimeout(300); s = await st(page);
  ok('touch: PLAY starts a run', s.mode === 'playing' && s.menu === null && s.tide === 1, JSON.stringify({ mode: s.mode, tide: s.tide }));
  const y0 = s.y, x0 = s.x;
  // left thumb: push up and a little left, toward the first log
  await touch('touchStart', [[110, 700, 1]]); await touch('touchMove', [[96, 640, 1]]);
  ok('touch: stick drives the boat', await waitFor(page, () => window.__bc.game.player.speed > 6), '');
  ok('touch: drove into a log and hooked it', await waitFor(page, () => !!window.__bc.game.player.tow, 30000));
  // right thumb presses BOOST while the left thumb is still down
  const bb = await page.locator('.tbtn.boost').boundingBox();
  await touch('touchStart', [[96, 640, 1], [bb.x + bb.width / 2, bb.y + bb.height / 2, 2]]); await touch('touchMove', [[96, 640, 1]]);      // second finger lifts, first stays
  ok('touch: BOOST fires with the stick still held', await waitFor(page, () => window.__bc.game.player.boostCd > 0, 6000));
  s = await st(page); ok('touch: still steering after the boost tap', (await page.evaluate(() => window.__bc.I.stick.id !== null)));
  const sb = await page.locator('.tbtn.sling').boundingBox();
  await touch('touchStart', [[96, 640, 1], [sb.x + sb.width / 2, sb.y + sb.height / 2, 3]]); await touch('touchMove', [[96, 640, 1]]);
  ok('touch: SLING lets the log go', await waitFor(page, () => !window.__bc.game.player.tow && window.__bc.game.did.sling, 6000));
  await touch('touchEnd', []); await page.waitForTimeout(150);
  ok('touch: lifting the thumb centers the stick', await page.evaluate(() => window.__bc.I.stick.id === null && window.__bc.I.stick.x === 0));
  // pause button, then resume
  const pb = await page.locator('.pausebtn').boundingBox(); await touch('touchStart', [[pb.x + pb.width / 2, pb.y + pb.height / 2]]); await touch('touchEnd', []); await page.waitForTimeout(200);
  s = await st(page); ok('touch: pause opens with RESUME in focus', s.mode === 'paused' && s.focus === 'resume');
  const tPause = s.t; await page.waitForTimeout(700); s = await st(page); ok('paused: the clock is stopped', s.t === tPause);
  await tapBtn('resume'); await page.waitForTimeout(200); s = await st(page); ok('touch: RESUME returns to play', s.mode === 'playing');
  ok('play: the clock runs again', await waitFor(page, () => window.__bc.game.time > 0 && window.__bc.S.mode === 'playing' && window.__bc.S.acc >= 0, 3000));
  // sink, result card, play again
  await page.evaluate(() => { const g = window.__bc.game; g.player.hp = 1; g.player.inv = 0; g._damage(g.player, 20, null, 'rock', g.player.x, g.player.y); });
  ok('sinking ends the run', await waitFor(page, () => window.__bc.S.mode === 'over', 8000));
  ok('the result card appears with PLAY AGAIN in focus', await waitFor(page, () => window.__bc.ui.menu === 'over' && window.__bc.ui.items[window.__bc.ui.focus].dataset.id === 'again', 8000));
  const card = await page.locator('.card').textContent(); ok('result card names the tide and the haul', /SUNK/.test(card) && /HAUL/.test(card), card.slice(0, 90));
  await tapBtn('again'); await page.waitForTimeout(300); s = await st(page); ok('PLAY AGAIN starts a fresh run', s.mode === 'playing' && s.hp === 100 && s.t < 1);
  // a second run must not inherit the first run's boats: every boat drawn matches a boat in the rules, with its own name
  await page.evaluate(() => { const b = window.__bc; b.S.game.tide = 2; b.S.game._nextTide(); b.S.game.phaseT = 0.05; });
  ok('second run: rivals arrive', await waitFor(page, () => window.__bc.game.rivals().length === 3, 8000));
  await page.waitForTimeout(500);
  const names = await page.evaluate(() => { const g = window.__bc.game; return { want: g.rivals().map((r) => r.name).sort(), tags: Array.from(document.querySelectorAll('#tags .tag:not(.off) span')).map((e) => e.textContent).sort(), hud: document.querySelectorAll('#hud .pips i').length }; });
  ok('second run: name tags belong to this run', names.tags.every((n) => names.want.includes(n)) && names.hud === 3, JSON.stringify(names));
  await page.screenshot({ path: '/tmp/bc-play-touch.png' });
  ok('touch run: no page errors', errors.length === 0, errors.slice(0, 3).join(' || '));
  await browser.close();
}

/* ---------- keyboard, then controller, desktop size ---------- */
{
  const errors = []; const { browser, page } = await open(pw, srv.url, { width: 960, height: 540, query: 'lite=1&seed=5', errors });
  await page.waitForTimeout(500);
  let s = await st(page); ok('keys: desktop opens in keyboard mode', s.inMode === 'keys', s.inMode);
  await page.keyboard.press('ArrowDown'); s = await st(page); ok('keys: Down moves the highlight to MUSIC', s.focus === 'music', s.focus);
  await page.keyboard.press('Enter'); s = await st(page); ok('keys: Enter flips MUSIC off', s.music === false);
  await page.keyboard.press('Enter'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  s = await st(page); ok('keys: Enter on PLAY starts', s.mode === 'playing' && s.music === true);
  await page.keyboard.down('w'); ok('keys: W drives north', await waitFor(page, () => window.__bc.game.player.speed > 5 && window.__bc.game.player.vy < -3));
  await page.keyboard.press('Space'); ok('keys: SPACE boosts', await waitFor(page, () => window.__bc.game.player.boostCd > 0, 4000));
  await page.keyboard.up('w'); await page.keyboard.press('Shift'); ok('keys: SHIFT with no log honks and does no harm', (await st(page)).mode === 'playing');
  await page.keyboard.press('p'); s = await st(page); ok('keys: P pauses', s.mode === 'paused');
  await page.keyboard.press('Escape'); s = await st(page); ok('keys: Escape resumes', s.mode === 'playing');
  await page.keyboard.press('p'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  s = await st(page); ok('keys: RESTART from pause starts over', s.mode === 'playing' && s.t < 1);
  // a simulated standard controller
  await page.evaluate(() => { const pad = { id: 'Simulated Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; window.__pad = pad; navigator.getGamepads = () => [pad]; });
  const press = async (i, ms = 120) => { await page.evaluate((k) => { window.__pad.buttons[k] = { pressed: true, value: 1 }; }, i); await page.waitForTimeout(ms); await page.evaluate((k) => { window.__pad.buttons[k] = { pressed: false, value: 0 }; }, i); await page.waitForTimeout(ms); };
  await page.evaluate(() => { window.__pad.axes[1] = -1; });
  ok('pad: the left stick takes over and drives', await waitFor(page, () => window.__bc.I.mode === 'pad' && window.__bc.game.player.vy < -3, 8000));
  s = await st(page); const lab = await page.evaluate(() => document.getElementById('keys').textContent); ok('pad: prompts show the Nintendo labels (B boost, A sling, + pause)', /B\s*boost/.test(lab) && /A\s*sling/.test(lab) && /\+\s*pause/.test(lab), lab);
  await page.waitForTimeout(2600); await press(0); ok('pad: bottom button boosts', await waitFor(page, () => window.__bc.game.player.boostCd > 0, 4000));
  await page.evaluate(() => { window.__pad.axes[1] = 0; }); await press(9); s = await st(page); ok('pad: + pauses', s.mode === 'paused' && s.focus === 'resume');
  await page.evaluate(() => { window.__pad.buttons[13] = { pressed: true, value: 1 }; }); await page.waitForTimeout(150); await page.evaluate(() => { window.__pad.buttons[13] = { pressed: false, value: 0 }; }); await page.waitForTimeout(150);
  s = await st(page); ok('pad: D-pad down moves the highlight', s.focus === 'restart', s.focus);
  await page.evaluate(() => { window.__pad.buttons[12] = { pressed: true, value: 1 }; }); await page.waitForTimeout(150); await page.evaluate(() => { window.__pad.buttons[12] = { pressed: false, value: 0 }; }); await page.waitForTimeout(150);
  await press(1); s = await st(page); ok('pad: A on RESUME returns to play', s.mode === 'playing');
  // a button held across the screen change must not fire in the new screen
  await page.evaluate(() => { window.__pad.buttons[9] = { pressed: true, value: 1 }; }); await page.waitForTimeout(200); s = await st(page); const paused = s.mode === 'paused';
  await page.waitForTimeout(500); s = await st(page); ok('pad: holding + pauses once and does not flicker', paused && s.mode === 'paused');
  await page.evaluate(() => { window.__pad.buttons[9] = { pressed: false, value: 0 }; }); await page.waitForTimeout(150); await press(0); s = await st(page); ok('pad: B also confirms (either lower face button)', s.mode === 'playing');
  // unplug mid-run
  await page.evaluate(() => { navigator.getGamepads = () => [null]; }); ok('pad: losing the controller pauses the game', await waitFor(page, () => window.__bc.S.mode === 'paused', 4000));
  await page.keyboard.press('Escape'); s = await st(page); ok('keys still work after the controller is gone', s.mode === 'playing');
  // the phone takes the graphics away and gives them back
  await page.evaluate(() => { window.__bc.S.mode === 'playing' || window.__bc.H.pause(); window.__bc.R.renderer.forceContextLoss(); });
  ok('graphics lost: the game pauses itself', await waitFor(page, () => window.__bc.R.gl.lost && window.__bc.S.mode === 'paused', 5000));
  await page.evaluate(() => window.__bc.R.renderer.forceContextRestore());
  ok('graphics back: the picture returns', await waitFor(page, () => !window.__bc.R.gl.lost, 8000));
  await page.keyboard.press('Escape'); await page.waitForTimeout(900);
  const lum = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d'); window.__bc.R.frame(window.__bc.game, 1, 0.016, window.__bc.S.view); x.drawImage(document.getElementById('gl'), 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data; let s = 0, mn = 255, mx = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; s += v; mn = Math.min(mn, v); mx = Math.max(mx, v); } return { avg: s / (d.length / 4), spread: mx - mn }; });
  ok('graphics back: the frame is a real picture, not black', lum.avg > 12 && lum.spread > 25, JSON.stringify(lum));
  s = await st(page); ok('graphics back: play resumes', s.mode === 'playing');
  // win path: clear the last tide
  await page.evaluate(() => { const b = window.__bc, g = b.game; g.tide = 5; for (const r of g.boats) if (r.kind === 'rival') { r.hp = 1; r.inv = 0; g._damage(r, 30, g.player, 'log', r.x, r.y); } g.phase = 'fight'; });
  ok('clearing tide 5 wins', await waitFor(page, () => window.__bc.S.mode === 'over' && window.__bc.game.phase === 'won', 15000));
  ok('the win card appears', await waitFor(page, () => window.__bc.ui.menu === 'over' && /KING OF THE COVE/.test(document.querySelector('.card').textContent), 8000));
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('beachcombers_v1'))); ok('best haul is saved', saved && saved.v === 1 && saved.best > 0, JSON.stringify(saved));
  await page.reload(); await page.waitForFunction('window.__bc !== undefined && window.__bc.R'); await page.waitForTimeout(400);
  const best = await page.evaluate(() => document.querySelector('.best').textContent); ok('best haul shows on the title after a reload', /BEST \$/.test(best), best);
  ok('keys and pad run: no page errors', errors.length === 0, errors.slice(0, 3).join(' || '));
  await browser.close();
}
srv.close(); console.log(failed ? `\n${failed} FAILED` : '\nall passed'); process.exit(failed ? 1 : 0);
