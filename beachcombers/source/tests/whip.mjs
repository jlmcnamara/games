// Scripted maneuvers with a log on the line: how fast and how wide does it swing?
import { Game, TUNE, MAP } from '../src/sim.js';
function run(turnDeg, label) {
  const g = new Game({ seed: 3 }); g.phase = 'fight'; g.tide = 1;      // no rivals, just water
  const p = g.player; p.body.setTransform({ x: -60, y: 95 }, 0);
  const l = g._addLog(-74, 95, 0, 11); g.step(); g._hook(p, l, 1);
  let maxLog = 0, maxSide = 0, maxBoat = 0, t = 0; const out = [];
  const dir0 = 0, dir1 = (turnDeg * Math.PI) / 180;
  for (let i = 0; i < 60 * 7; i++) {
    t = i / 60; const a = t < 3 ? dir0 : dir1;
    g.input.mx = Math.cos(a); g.input.my = Math.sin(a); g.step(); g.drain();
    if (t >= 3) { maxLog = Math.max(maxLog, l.speed); const fx = Math.cos(p.a), fy = Math.sin(p.a); const rx = l.x - p.x, ry = l.y - p.y; maxSide = Math.max(maxSide, Math.abs(-rx * fy + ry * fx)); }
    maxBoat = Math.max(maxBoat, p.speed);
    if (i % 20 === 0 && t >= 2.6 && t < 5.4) out.push(`${t.toFixed(2)}s boat ${p.speed.toFixed(1)} log ${l.speed.toFixed(1)} dist ${Math.hypot(l.x - p.x, l.y - p.y).toFixed(1)}`);
  }
  console.log(label, 'boat top', maxBoat.toFixed(1), 'log top', maxLog.toFixed(1), 'max swing to the side', maxSide.toFixed(1));
  return out;
}
console.log(run(90, 'turn 90 ').join('\n')); run(150, 'turn 150'); run(180, 'turn 180'); run(45, 'turn 45 ');
// sling range: whip 120 degrees, release at peak log speed
{ const g = new Game({ seed: 3 }); g.phase = 'fight'; g.tide = 1; const p = g.player; p.body.setTransform({ x: -60, y: 95 }, 0); const l = g._addLog(-74, 95, 0, 11); g.step(); g._hook(p, l, 1);
  let rel = null, peak = 0;
  for (let i = 0; i < 60 * 9; i++) { const t = i / 60, a = t < 3 ? 0 : -2.1; g.input.mx = Math.cos(a); g.input.my = Math.sin(a);
    if (!rel && t > 3.2) { if (l.speed < peak - 0.3 && peak > 12) { g.input.sling = true; rel = { x: l.x, y: l.y, s: l.speed }; } peak = Math.max(peak, l.speed); }
    g.step(); g.drain(); }
  console.log('sling: released at', rel && rel.s.toFixed(1), 'm/s, flew', rel && Math.hypot(l.x - rel.x, l.y - rel.y).toFixed(1), 'm'); }
// straight line speeds
{ const g = new Game({ seed: 3 }); g.phase = 'fight'; g.tide = 1; const p = g.player; p.body.setTransform({ x: -120, y: 100 }, 0); let v3 = 0;
  for (let i = 0; i < 60 * 6; i++) { g.input.mx = 1; g.input.my = 0; if (i === 240) g.input.boost = true; g.step(); g.drain(); if (i === 60) v3 = p.speed; if (i === 239) console.log('free boat: 1s', v3.toFixed(1), '4s', p.speed.toFixed(1)); if (i === 280) console.log('boost peak', p.speed.toFixed(1)); } }
