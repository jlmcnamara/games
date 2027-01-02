// The rules, tested without a page. Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, TUNE, MAP, TIDES, CLASSES } from '../src/sim.js';

const still = (seed = 3) => { const g = new Game({ seed }); g.phase = 'intro'; g.phaseT = 1e9; g.tide = 2; return g; };      // water, logs, nobody arriving
const run = (g, secs, fn) => { const all = []; for (let i = 0; i < Math.round(secs * 60); i++) { if (fn) fn(i / 60); g.step(); for (const e of g.drain()) all.push(e); } return all; };
const place = (b, x, y, a) => { b.body.setTransform({ x, y }, a); b.body.setLinearVelocity({ x: 0, y: 0 }); b.body.setAngularVelocity(0); b.x = b.px = x; b.y = b.py = y; b.a = b.pa = a; };
const clearLogs = (g) => { for (const l of g.logs) g.world.destroyBody(l.body); g.logs = []; };

test('same seed, same game', () => {
  const sig = (seed) => { const g = new Game({ seed, auto: true }); g.start(); run(g, 60); return [g.player.x.toFixed(4), g.player.y.toFixed(4), g.player.hp, g.cash, g.logs.length, g.boats.length].join('|'); };
  assert.equal(sig(11), sig(11)); assert.notEqual(sig(11), sig(12));
});

test('driving past a log hooks it, and the line never stretches', () => {
  const g = still(); clearLogs(g); place(g.player, -100, -85, 0); const l = g._addLog(-80, -82, 0, 10);
  const ev = run(g, 3, () => { g.input.mx = 1; g.input.my = 0; });
  assert.ok(ev.some((e) => e.type === 'hook' && e.id === g.player.id), 'hooked'); assert.equal(g.player.tow.log, l);
  let worst = 0;
  run(g, 8, (t) => { const a = t * 1.3; g.input.mx = Math.cos(a); g.input.my = Math.sin(a); const p = g.player, sx = p.x - Math.cos(p.a) * (p.c.hl - 0.3), sy = p.y - Math.sin(p.a) * (p.c.hl - 0.3), ex = l.x + Math.cos(l.a) * g.player.tow.end * (l.len / 2 - 0.2), ey = l.y + Math.sin(l.a) * g.player.tow.end * (l.len / 2 - 0.2); worst = Math.max(worst, Math.hypot(ex - sx, ey - sy)); });
  assert.ok(worst < TUNE.ROPE + 0.6, 'rope held at ' + worst.toFixed(2));
});

test('your own log never hurts you, towed or just thrown', () => {
  const g = still(); clearLogs(g); place(g.player, -60, 80, 0); g._addLog(-70, 80, 0, 10); g.step(); g._hooks();
  assert.ok(g.player.tow);
  const ev = run(g, 10, (t) => { const a = t * 2.4; g.input.mx = Math.cos(a); g.input.my = Math.sin(a); if (Math.abs(t - 5) < 0.01) g.input.sling = true; });
  assert.ok(!ev.some((e) => e.type === 'hit' && e.onMe && e.how === 'log')); assert.equal(g.player.hp, 100);
});

test('buzz a rival and swerve at the last second: the log keeps going and wrecks them', () => {
  const g = still(); clearLogs(g); place(g.player, -80, 80, 0); g._addLog(-92, 80, 0, 11); g.step(); g._hooks();
  const r = g._addBoat('rhonda', -20, 80, Math.PI / 2); r.ai.parked = true;                   // parked broadside, engine off
  const hp0 = r.hp;
  let turned = false;
  const ev = run(g, 6, () => { if (r.x - g.player.x < 12.5) turned = true; if (!turned) { g.input.mx = 1; g.input.my = 0; } else { g.input.mx = 0.15; g.input.my = -1; } });
  const hits = ev.filter((e) => e.type === 'hit' && e.mine && e.how === 'log');
  assert.ok(hits.length >= 1, 'the log landed'); assert.ok(r.hp <= hp0 - 15, 'it hurt: ' + (hp0 - r.hp)); assert.ok(g.did.whip); assert.ok(g.cash > 0);
});

test('swerve early and sling: the log flies on its own and still counts as yours', () => {
  const g = still(); clearLogs(g); place(g.player, -80, 80, 0); g._addLog(-92, 80, 0, 11); g.step(); g._hooks();
  const r = g._addBoat('rhonda', -20, 80, Math.PI / 2); r.ai.parked = true; const hp0 = r.hp; let turned = 0;
  const ev = run(g, 6, (t) => { if (!turned && r.x - g.player.x < 27) turned = t; if (!turned) { g.input.mx = 1; g.input.my = 0; } else { g.input.mx = 0.1; g.input.my = -1; if (Math.abs(t - turned - 0.3) < 0.009) g.input.sling = true; } });
  assert.ok(ev.some((e) => e.type === 'sling')); assert.ok(ev.some((e) => e.type === 'hit' && e.mine && e.how === 'log'), 'the thrown log landed'); assert.ok(r.hp < hp0); assert.equal(g.player.tow, null); assert.equal(g.player.hp, 100);
});

test('a boosted bow hit hurts the rammed boat far more than the rammer', () => {
  const g = still(); clearLogs(g); place(g.player, -60, 80, 0); const r = g._addBoat('sal', -22, 80, Math.PI / 2); r.ai.parked = true; const hp0 = r.hp;
  const ev = run(g, 3, (t) => { g.input.mx = 1; g.input.my = 0; if (t < 0.02) g.input.boost = true; });
  const dealt = hp0 - r.hp, took = 100 - g.player.hp;
  assert.ok(dealt >= 15, 'dealt ' + dealt); assert.ok(took < dealt * 0.5, 'took ' + took + ' dealt ' + dealt); assert.ok(ev.some((e) => e.type === 'hit' && e.how === 'ram'));
});

test('no single hit takes more than a third of your hull, and hits cannot stack inside the mercy window', () => {
  const g = still();
  const rival = g._addBoat('wick', 100, 0, 0); rival.ai.parked = true;
  g._damage(g.player, 500, rival, 'log', 0, 0); assert.ok(g.player.hp >= 66, 'hp ' + g.player.hp);
  g._damage(g.player, 500, rival, 'ram', 0, 0); assert.ok(g.player.hp >= 66, 'mercy window');
  let hits = 1; while (g.player.state === 'alive' && hits < 20) { g.player.inv = 0; g._damage(g.player, 500, rival, 'log', 0, 0); hits++; }
  assert.ok(hits >= 3, 'took ' + hits + ' hits to sink');
});

test('a log towed into your boom pays, patches the hull and joins the raft; the poachers get nothing from it', () => {
  const g = still(); clearLogs(g); g.player.hp = 50; place(g.player, 0, 40, Math.PI / 2); g._addLog(0, 28, Math.PI / 2, 10); g.step(); g._hooks(); assert.ok(g.player.tow);
  const ev = run(g, 7, () => { g.input.mx = 0.25; g.input.my = 1; });
  const b = ev.find((e) => e.type === 'bank'); assert.ok(b && b.mine, 'banked'); assert.equal(g.player.hp, 50 + TUNE.HEAL); assert.equal(g.cash, 100); assert.equal(g.raft, 1); assert.equal(g.poachRaft, 0); assert.equal(g.logs.length, 0); assert.equal(g.player.tow, null);
});

test('a rival revs before it charges, every time', () => {
  const g = new Game({ seed: 9, auto: true }); g.tide = 1; g._nextTide(); const winds = new Map(), late = [];
  for (let i = 0; i < 60 * 90; i++) { g.step(); for (const e of g.drain()) { if (e.type === 'wind' && !e.log) winds.set(e.id, g.time); if (e.type === 'boost') { const b = g.boats.find((q) => q.id === e.id); if (b && b.kind === 'rival') { const w = winds.get(e.id); if (w === undefined || g.time - w < 0.55 || g.time - w > 2) late.push(g.time - (w || 0)); } } } if (g.phase === 'lost' || g.phase === 'won') break; }
  assert.ok(winds.size > 0, 'someone charged'); assert.deepEqual(late, []);
});

test('the tides run one to five, each ends once, and a sinking ends the run once', () => {
  const g = new Game({ seed: 4 }); g.start(); const seen = [], ends = [];
  for (let i = 0; i < 60 * 80; i++) {
    g.step();
    for (const e of g.drain()) { if (e.type === 'tide') seen.push(e.n); if (e.type === 'clear') seen.push('c' + e.n); if (e.type === 'won' || e.type === 'lost') ends.push(e.type); }
    if (g.phase === 'fight') for (const r of g.rivals()) { r.hp = 1; r.inv = 0; g._damage(r, 5, g.player, 'log', r.x, r.y); }   // sink each tide as it arrives
    if (g.phase === 'won') break;
  }
  assert.deepEqual(seen, [1, 'c1', 2, 'c2', 3, 'c3', 4, 'c4', 5, 'c5']); run(g, 2); assert.deepEqual(ends, ['won']); assert.equal(g.sunk, TIDES.reduce((n, t) => n + t.who.length, 0));
  const h = new Game({ seed: 4 }); h.start(); run(h, 4); h.player.hp = 1; h.player.inv = 0; h._damage(h.player, 9, null, 'rock', 0, 0); const ev = run(h, 6);
  assert.equal(ev.filter((e) => e.type === 'lost').length, 1); assert.equal(h.phase, 'lost'); assert.equal(h.player.state, 'sunk');
});

test('nobody leaves the cove or drives through an island, and the numbers stay sane', () => {
  for (const seed of [2, 8]) {
    const g = new Game({ seed, auto: true }); g.tide = 3; g._nextTide();
    for (let i = 0; i < 60 * 120; i++) {
      g.step(); g.drain();
      if (i % 30) continue;
      for (const b of g.boats) { if (b.state === 'sunk') continue; assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.a)); assert.ok(Math.hypot(b.x, b.y) < MAP.R + 1, 'in the cove'); for (const it of MAP.islands) assert.ok(Math.hypot(b.x - it.x, b.y - it.y) > it.r - 1.2, 'not inside an island'); assert.ok(b.speed < 45, 'speed ' + b.speed); }
      for (const l of g.logs) { assert.ok(Math.hypot(l.x, l.y) < MAP.R + 3); assert.ok(l.speed < 60, 'log speed ' + l.speed); }
      assert.ok(g.logs.length <= TUNE.MAX_LOGS);
      if (g.phase === 'lost' || g.phase === 'won') break;
    }
  }
});

test('stand-in players can win it and can lose it, and no run drags on', () => {
  let wins = 0, losses = 0, longest = 0; const tides = [];
  for (let s = 1; s <= 14; s++) {
    const g = new Game({ seed: s * 13 + 1, auto: true }); g.start(); let n = 0;
    while (g.phase !== 'won' && g.phase !== 'lost' && n++ < 60 * 60 * 14) { g.step(); g.drain(); }
    if (g.phase === 'won') wins++; else if (g.phase === 'lost') losses++; longest = Math.max(longest, g.time); tides.push(g.tide);
  }
  console.log(`  stand-in: ${wins} wins, ${losses} losses of 14, longest ${Math.round(longest)} s, tides reached ${tides.join(' ')}`);
  assert.ok(wins >= 1, 'it can be won'); assert.ok(losses >= 1, 'it can be lost'); assert.ok(wins + losses === 14, 'every run ended'); assert.ok(tides.filter((t) => t >= 2).length >= 12, 'tide 1 is gentle');
});
