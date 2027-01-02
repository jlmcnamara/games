// Measures the mix on the built page: renders the real music and effects through the real desk, offline, and reports
// integrated loudness (ITU-R BS.1770, as LUFS) and peaks. Usage: node tools/mix.mjs
import { playwright, serve, open } from './browser.mjs';
const pw = await playwright(), srv = await serve();
const { browser, page, errors } = await open(pw, srv.url, { width: 480, height: 320, query: 'lite=1&harness=1' });
const res = await page.evaluate(async () => {
  function lufs(buf) {
    const fs = buf.sampleRate, ch = []; for (let c = 0; c < buf.numberOfChannels; c++) ch.push(buf.getChannelData(c));
    const biq = (x, b0, b1, b2, a1, a2) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
    const kw = (x) => {
      let f0 = 1681.974450955533, G = 3.999843853973347, Qv = 0.7071752369554196, K = Math.tan(Math.PI * f0 / fs), Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416), a0 = 1 + K / Qv + K * K;
      const s1 = biq(x, (Vh + Vb * K / Qv + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Qv + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Qv + K * K) / a0);
      f0 = 38.13547087602444; Qv = 0.5003270373238773; K = Math.tan(Math.PI * f0 / fs); a0 = 1 + K / Qv + K * K;
      return biq(s1, 1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Qv + K * K) / a0);
    };
    const w = ch.map(kw), blk = Math.round(0.4 * fs), hop = Math.round(0.1 * fs), ms = [];
    for (let s = 0; s + blk <= w[0].length; s += hop) { let sum = 0; for (const x of w) { let e = 0; for (let i = s; i < s + blk; i++) e += x[i] * x[i]; sum += e / blk; } ms.push(sum); }
    const L = (z) => -0.691 + 10 * Math.log10(z || 1e-12), abs = ms.filter((z) => L(z) > -70); if (!abs.length) return -99;
    const rel = L(abs.reduce((a, b) => a + b, 0) / abs.length) - 10, g = abs.filter((z) => L(z) > rel);
    return L(g.reduce((a, b) => a + b, 0) / g.length);
  }
  const peak = (buf) => { let p = 0; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > p) p = Math.abs(d[i]); } return 20 * Math.log10(p || 1e-9); };
  const sr = 44100, out = {};
  for (const [name, scene, level, secs] of [['menu', 'menu', 'calm', 40], ['play calm', 'play', 'calm', 40], ['play fight', 'play', 'fight', 60], ['play danger', 'play', 'danger', 60]]) {
    const off = new OfflineAudioContext(2, sr * secs, sr), A = window.__bc.makeAudio(off); A.setSfx(false); A.music.want = level; A.music.level = level; A.musicBus.gain.value = scene === 'menu' ? A.MIX.menu : A.MIX.play; A.scheduleUntil(secs - 0.5);
    const buf = await off.startRendering(); out[name] = { lufs: +lufs(buf).toFixed(2), peak: +peak(buf).toFixed(1) };
  }
  for (const cue of ['wood', 'ram', 'rock', 'knock', 'sink', 'bank', 'hook', 'sling', 'boost', 'horn', 'wind', 'clear', 'honk', 'alarm', 'snap', 'ui', 'go', 'gull', 'theirs', 'splash']) {
    const off = new OfflineAudioContext(2, sr * 2.4, sr), A = window.__bc.makeAudio(off); A.setMusic(false);
    A.cue(cue, { power: 1 }); const buf = await off.startRendering(); out['fx ' + cue] = { lufs: +lufs(buf).toFixed(1), peak: +peak(buf).toFixed(1) };
  }
  return out;
});
for (const k in res) console.log(k.padEnd(14), 'LUFS', String(res[k].lufs).padStart(7), ' peak dBFS', String(res[k].peak).padStart(6));
if (errors.length) console.log('errors:', errors.slice(0, 3));
await browser.close(); srv.close();
