// Not a test: plays whole games with the stand-in at the wheel and prints what happened, for tuning.
import { Game, TUNE, TIDES } from '../src/sim.js';
const runs = Number(process.argv[2] || 12);
let wins = 0; const rows = [];
for (let s = 1; s <= runs; s++) {
  const g = new Game({ seed: s * 13 + 1, auto: true }); g.start();
  const st = { hits: 0, myDmg: 0, took: 0, whips: 0, rams: 0, slings: 0, hooks: 0, banks: 0, maxLog: 0, how: {} };
  let steps = 0;
  while (g.phase !== 'won' && g.phase !== 'lost' && steps < 60 * 60 * 12) {
    g.step(); steps++;
    for (const l of g.logs) if (l.towedBy === g.player && l.speed > st.maxLog) st.maxLog = l.speed;
    for (const e of g.drain()) {
      if (e.type === 'hit') { st.hits++; if (e.mine) { st.myDmg += e.dmg; if (e.how === 'log') st.whips++; if (e.how === 'ram') st.rams++; } if (e.onMe) { st.took += e.dmg; st.how[e.how] = (st.how[e.how] || 0) + e.dmg; } }
      if (e.type === 'sling' && e.id === g.player.id) st.slings++;
      if (e.type === 'hook' && e.id === g.player.id) st.hooks++;
      if (e.type === 'bank' && e.mine) st.banks++;
    }
  }
  if (g.phase === 'won') wins++;
  rows.push(`seed ${String(s).padStart(2)} ${g.phase.padEnd(5)} tide ${g.tide} t=${(g.time).toFixed(0).padStart(4)}s hp=${String(Math.max(0, g.player.hp)).padStart(3)} sunk=${g.sunk} cash=${g.cash} whips=${st.whips} rams=${st.rams} slings=${st.slings} hooks=${st.hooks} banks=${st.banks} took=${st.took} ${JSON.stringify(st.how)} maxLog=${st.maxLog.toFixed(1)}`);
}
console.log(rows.join('\n')); console.log('stand-in wins', wins, 'of', runs);
