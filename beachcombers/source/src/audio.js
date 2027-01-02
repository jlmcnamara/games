/* Sound, all made in the page: a surf-guitar score that changes with the fight, and every knock, splash and horn.
   No audio files and no voices. Two switches: MUSIC and VOICE & EFFECTS.
   The same graph builds on a live AudioContext (the game) or an OfflineAudioContext (tools/mix.mjs measures loudness). */

export const MIX = { menu: 0.25, play: 0.148, sfx: 0.9 };      // set from measured loudness: see NOTES.md, "Mix"

const BPM = 152, STEP = 60 / BPM / 4;
const SCALE = [0, 1, 4, 5, 7, 8, 10];                        // E Phrygian dominant: the surf scale
const deg = (d) => SCALE[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const _ = null;
/* lead lines: 4 bars of eighth notes, as scale steps. Several per section so a loop never plays the same way twice running. */
const LEAD = {
  A: [
    [0, 0, 2, 0, 3, 2, 1, 0, 4, 4, 5, 4, 3, 2, 3, _, 7, 7, 6, 5, 4, 5, 4, 3, 2, 1, 0, _, 0, _, _, _],
    [0, 2, 3, 4, 5, 4, 3, 2, 3, _, 3, 4, 5, _, 4, _, 7, _, 7, 8, 9, 8, 7, 6, 4, _, 2, _, 0, _, _, _],
    [0, 0, 0, 2, 0, 0, 3, 2, 0, 0, 0, 2, 0, 0, 4, 3, 0, 0, 0, 2, 0, 0, 3, 2, 1, 1, 1, 1, 0, _, _, _],
    [7, _, 6, 5, 4, _, 5, 4, 3, _, 2, 3, 4, _, _, _, 7, _, 8, 9, 8, _, 7, 6, 5, 4, 3, 2, 0, _, _, _]
  ],
  B: [
    [0, _, 2, 3, 4, _, 3, 2, 4, 5, 4, 3, 2, _, _, _, 0, _, 2, 3, 4, _, 6, 5, 4, _, 3, 2, 1, 0, _, _],
    [4, 4, 3, 2, 3, 3, 2, 1, 2, 2, 1, 0, 1, _, 0, _, 4, 4, 5, 6, 7, _, 6, 5, 4, 3, 2, 1, 0, _, _, _]
  ]
};
const BASS = { A: [0, 0, 12, 0, 0, 0, 10, 12], B: [0, 0, 12, 0, 0, 7, 10, 12], C: [0, _, 0, _, 0, _, 0, 0], calm: [0, _, _, _, 7, _, _, _] };
const DRUM = {
  calm: { kick: [1, 0, 0, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 0, 0, 0, 0], tom: [0, 0, 0, 0, 0.7, 0, 0.5, 0, 0, 0, 0, 0, 0.7, 0, 0.5, 0], hat: [0.3, 0, 0.18, 0, 0.3, 0, 0.18, 0, 0.3, 0, 0.18, 0, 0.3, 0, 0.18, 0] },
  fight: { kick: [1, 0, 0, 0, 0, 0, 0.8, 0, 1, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0.6, 0, 0, 0, 0, 0, 1, 0, 0, 0], hat: [0.5, 0, 0.3, 0, 0.5, 0, 0.3, 0, 0.5, 0, 0.3, 0, 0.5, 0, 0.3, 0] },
  danger: { kick: [1, 0, 0, 0, 1, 0, 0, 0.5, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.5, 0, 1, 0, 0, 0], hat: [0.5, 0.2, 0.35, 0.2, 0.5, 0.2, 0.35, 0.2, 0.5, 0.2, 0.35, 0.2, 0.5, 0.2, 0.35, 0.2], tom: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.8] },
  brk: { kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], tom: [1, 0.4, 0.4, 1, 0.4, 0.4, 1, 0.4, 1, 0.4, 0.4, 1, 0.4, 1, 0.4, 1] }
};
const SONG = [{ s: 'I', bars: 2 }, { s: 'A', bars: 4 }, { s: 'A', bars: 4, stop: true }, { s: 'B', bars: 4 }, { s: 'A', bars: 4, stop: true }, { s: 'C', bars: 2 }];

export function createAudio(ctx) {
  const sr = ctx.sampleRate, live = () => ctx.state === 'running' || typeof ctx.startRendering === 'function';
  let seed = 1234567; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  /* ----- the desk ----- */
  const master = ctx.createGain(), limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9; limiter.knee.value = 6; limiter.ratio.value = 10; limiter.attack.value = 0.003; limiter.release.value = 0.18;
  master.connect(limiter); limiter.connect(ctx.destination);
  const musicBus = ctx.createGain(), musicTone = ctx.createBiquadFilter(), musicSw = ctx.createGain(), sfxBus = ctx.createGain(), sfxSw = ctx.createGain();
  musicTone.type = 'lowpass'; musicTone.frequency.value = 18000; musicBus.gain.value = MIX.menu;
  musicBus.connect(musicTone); musicTone.connect(musicSw); musicSw.connect(master); sfxBus.gain.value = MIX.sfx; sfxBus.connect(sfxSw); sfxSw.connect(master);
  // a splashy room for the guitar: the "drip"
  const verb = ctx.createConvolver(), verbGain = ctx.createGain();
  { const n = Math.floor(sr * 1.9), ir = ctx.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n, w = rnd() * 2 - 1; lp += (w - lp) * (0.55 - t * 0.4); d[i] = lp * Math.pow(1 - t, 2.6) * (i < sr * 0.012 ? i / (sr * 0.012) : 1) * (1 + 0.5 * Math.sin(i * 0.013 * (c + 1))); } } verb.buffer = ir; }
  verbGain.gain.value = 0.3; verb.connect(verbGain); verbGain.connect(musicBus);

  /* ----- instruments, rendered once into short recordings ----- */
  const bufOf = (arr) => { const b = ctx.createBuffer(1, arr.length, sr); b.getChannelData(0).set(arr); return b; };
  const pluckCache = {};
  function pluck(midi) {              // a plucked steel string (Karplus-Strong), bright and twangy
    if (pluckCache[midi]) return pluckCache[midi];
    const f = hz(midi), N = Math.max(8, Math.round(sr / f)), n = Math.floor(sr * 1.25), out = new Float32Array(n), line = new Float32Array(N);
    let p = 0; for (let i = 0; i < N; i++) { const w = rnd() * 2 - 1; p += 0.82 * (w - p); line[i] = p; }
    const pick = Math.max(1, Math.floor(N * 0.19)); for (let i = N - 1; i >= pick; i--) line[i] -= line[i - pick] * 0.85;
    const damp = 0.9965 - Math.max(0, midi - 60) * 0.00012; let k = 0, peak = 0;
    for (let i = 0; i < n; i++) { const a = line[k], b = line[(k + 1) % N]; out[i] = a; line[k] = damp * (0.5 * a + 0.5 * b); k = (k + 1) % N; if (Math.abs(a) > peak) peak = Math.abs(a); }
    for (let i = 0; i < n; i++) { out[i] = (out[i] / (peak || 1)) * (i > n - 2000 ? (n - i) / 2000 : 1); }
    return (pluckCache[midi] = { buf: bufOf(out), rate: f / (sr / N) });
  }
  const drums = (() => {
    const mk = (dur, fn) => { const n = Math.floor(sr * dur), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = fn(i / sr, i / n); return bufOf(a); };
    let ph = 0, lp = 0, hp = 0, prev = 0;
    const kick = mk(0.32, (t, u) => { const f = 46 + 110 * Math.exp(-t * 34); ph += (2 * Math.PI * f) / sr; return (Math.sin(ph) * Math.exp(-t * 11) + (t < 0.004 ? (rnd() * 2 - 1) * 0.5 : 0)) * 0.95; });
    ph = 0; const tom = mk(0.42, (t) => { const f = 88 + 60 * Math.exp(-t * 18); ph += (2 * Math.PI * f) / sr; return (Math.sin(ph) * Math.exp(-t * 7.5) + (rnd() * 2 - 1) * Math.exp(-t * 60) * 0.25) * 0.85; });
    ph = 0; const snare = mk(0.24, (t) => { const w = rnd() * 2 - 1; lp += (w - lp) * 0.55; const hpv = w - lp; ph += (2 * Math.PI * (185 - t * 120)) / sr; return (hpv * Math.exp(-t * 19) * 0.75 + lp * Math.exp(-t * 30) * 0.5 + Math.sin(ph) * Math.exp(-t * 26) * 0.45); });
    const hat = mk(0.07, (t) => { const w = rnd() * 2 - 1; hp = 0.82 * (hp + w - prev); prev = w; return hp * Math.exp(-t * 75) * 0.5; });
    hp = 0; prev = 0; const crash = mk(1.1, (t) => { const w = rnd() * 2 - 1; hp = 0.9 * (hp + w - prev); prev = w; return hp * Math.exp(-t * 3.6) * 0.42; });
    return { kick, tom, snare, hat, crash };
  })();
  const noiseBuf = (() => { const n = sr * 2, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = rnd() * 2 - 1; return bufOf(a); })();

  function hit(buf, t, gain, dest, rate = 1) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(dest); s.start(t); return g; }
  function guitar(midi, t, vel, len) {
    const p = pluck(midi), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = p.buf; s.playbackRate.value = p.rate;
    g.gain.setValueAtTime(vel, t); if (len) { g.gain.setValueAtTime(vel, t + len); g.gain.exponentialRampToValueAtTime(0.0008, t + len + 0.06); }
    s.connect(g); g.connect(musicBus); g.connect(verb); s.start(t); if (len) s.stop(t + len + 0.08);
  }
  function bass(midi, t, vel, len) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.value = hz(midi); o2.frequency.value = hz(midi);
    f.type = 'lowpass'; f.Q.value = 2; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.008); g.gain.setValueAtTime(vel, t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o2.start(t); o.stop(t + len + 0.02); o2.stop(t + len + 0.02);
  }
  function organ(midis, t, vel, len) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 1500;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    for (const m of midis) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = hz(m); o.detune.value = (rnd() - 0.5) * 14; o.connect(f); o.start(t); o.stop(t + len + 0.02); }
    f.connect(g); g.connect(musicBus); g.connect(verb);
  }

  /* ----- the band leader: schedules a little ahead of the clock, one sixteenth at a time ----- */
  const M = { on: true, level: 'calm', want: 'calm', step: 0, next: 0, part: 0, bar: 0, lead: null, started: false, cycles: 0, lastA: -1, lastB: -1 };
  function pickLead(kind) { const pool = LEAD[kind]; let i = Math.floor(rnd() * pool.length); const key = kind === 'A' ? 'lastA' : 'lastB'; if (i === M[key]) i = (i + 1) % pool.length; M[key] = i; return pool[i]; }
  function scheduleStep(t) {
    const part = SONG[M.part], s16 = M.step % 16, bar = M.bar, lastBar = bar === part.bars - 1;
    if (s16 === 0) M.level = M.want;                                  // the fight can change the band at any bar line
    if (s16 === 0 && bar === 0) { if (part.s === 'A' || part.s === 'B') M.lead = pickLead(part.s); else M.lead = null; if (M.level !== 'calm') hit(drums.crash, t, 0.5, musicBus); }
    const lvl = M.level, sec = part.s, root = sec === 'B' ? 57 : 52;
    const stopNow = part.stop && lastBar && lvl !== 'calm';
    // drums
    const kit = sec === 'C' || sec === 'I' ? DRUM.brk : DRUM[lvl];
    if (!(stopNow && s16 >= 8 && s16 < 14)) {
      if (kit.kick && kit.kick[s16]) hit(drums.kick, t, 0.85 * kit.kick[s16], musicBus);
      if (kit.snare && kit.snare[s16]) hit(drums.snare, t, 0.6 * kit.snare[s16], musicBus);
      if (kit.tom && kit.tom[s16]) hit(drums.tom, t, 0.62 * kit.tom[s16], musicBus, s16 % 8 >= 4 ? 0.84 : 1.08);
      if (kit.hat && kit.hat[s16]) hit(drums.hat, t, 0.34 * kit.hat[s16], musicBus);
    }
    if (lastBar && lvl !== 'calm' && s16 >= 12 && sec !== 'C') hit(drums.snare, t, 0.3 + (s16 - 12) * 0.13, musicBus);      // the roll into the next part
    // bass, on the eighths
    if (s16 % 2 === 0 && !(stopNow && s16 >= 8)) {
      const pat = lvl === 'calm' ? BASS.calm : BASS[sec === 'I' ? 'C' : sec], b = pat[(s16 / 2) % 8];
      if (b !== null && b !== undefined) bass(root - 12 + b, t, lvl === 'calm' ? 0.24 : 0.28, STEP * (lvl === 'calm' ? 3.4 : 1.7));      // E2 and up: low enough to drive, high enough for a phone speaker
    }
    // lead guitar: tremolo picked in a fight, single lazy notes when it is calm
    if (M.lead) {
      const e = bar * 8 + Math.floor(s16 / 2), d = M.lead[e];
      if (d !== null && d !== undefined) {
        const m = root + 12 + deg(d);
        if (lvl === 'calm') { if (s16 % 4 === 0) guitar(m - 12, t, 0.34, STEP * 3.6); }
        else { guitar(m, t, s16 % 2 === 0 ? 0.42 : 0.3, STEP * 0.95); if (lvl === 'danger' && s16 % 2 === 0) guitar(m + 12, t, 0.16, STEP * 0.9); }
      }
    }
    if (sec === 'C' && s16 === 0 && bar === 0 && lvl !== 'calm') { guitar(52, t, 0.5, STEP * 14); guitar(59, t + 0.02, 0.4, STEP * 14); guitar(64, t + 0.04, 0.36, STEP * 14); }
    if (sec === 'B' && lvl !== 'calm' && (s16 === 2 || s16 === 10)) organ([root, root + 7, root + 12], t, 0.055, STEP * 1.5);
    if (stopNow && s16 === 8) { guitar(root, t, 0.5, STEP * 5); guitar(root + 7, t, 0.4, STEP * 5); }
    // advance
    M.step++; if (M.step % 16 === 0) { M.bar++; if (M.bar >= part.bars) { M.bar = 0; M.part++; if (M.part >= SONG.length) { M.part = 1; M.cycles++; } } }
  }
  function scheduleUntil(tEnd) { if (!M.started) { M.started = true; M.next = Math.max(M.next, ctx.currentTime + 0.06); } if (M.next < ctx.currentTime - 0.2) M.next = ctx.currentTime + 0.05; let guard = 0; while (M.next < tEnd && guard++ < 4000) { scheduleStep(M.next); M.next += STEP; } }

  /* ----- effects ----- */
  function out(pan, gain) { const g = ctx.createGain(); g.gain.value = gain; if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, pan)); g.connect(p); p.connect(sfxBus); } else g.connect(sfxBus); return g; }
  function tone(dest, t, type, f0, f1, dur, gain, attack = 0.005) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.03); }
  function noise(dest, t, dur, gain, type, f0, f1, q = 1) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(dest); s.start(t, rnd() * 1.5); s.stop(t + dur + 0.03); }
  const CUES = {
    ui: (d, t) => tone(d, t, 'triangle', 700, 700, 0.05, 0.25),
    go: (d, t) => { tone(d, t, 'triangle', 523, 523, 0.09, 0.3); tone(d, t + 0.08, 'triangle', 784, 784, 0.16, 0.3); },
    hook: (d, t) => { tone(d, t, 'square', 1180, 990, 0.07, 0.16); tone(d, t + 0.01, 'square', 1770, 1480, 0.05, 0.1); tone(d, t + 0.05, 'sawtooth', 190, 130, 0.2, 0.16); noise(d, t, 0.05, 0.2, 'bandpass', 2600, 2600, 2); },
    snap: (d, t) => { noise(d, t, 0.06, 0.5, 'highpass', 3000, 3000); tone(d, t, 'sawtooth', 620, 150, 0.16, 0.25); },
    sling: (d, t, a) => { noise(d, t, 0.3, 0.42, 'bandpass', 2600, 520, 1.3); tone(d, t, 'sine', 520, 130, 0.22, 0.22); },
    boost: (d, t) => { noise(d, t, 0.55, 0.38, 'bandpass', 380, 2600, 0.8); tone(d, t, 'sawtooth', 70, 150, 0.4, 0.22, 0.04); },
    wood: (d, t, a) => { const p = a.power || 0.5; tone(d, t, 'sine', 150, 52, 0.2, 0.9 * p); noise(d, t, 0.1, 0.7 * p, 'lowpass', 1100, 400); noise(d, t, 0.14, 0.5 * p, 'bandpass', 330, 300, 6); noise(d, t + 0.01, 0.1, 0.35 * p, 'bandpass', 560, 520, 8); if (p > 0.6) noise(d, t + 0.03, 0.2, 0.3 * p, 'highpass', 2400, 1800); },
    ram: (d, t, a) => { const p = a.power || 0.5; tone(d, t, 'sine', 110, 44, 0.22, 0.9 * p); noise(d, t, 0.22, 0.7 * p, 'bandpass', 1300, 500, 0.9); noise(d, t, 0.06, 0.5 * p, 'highpass', 3500, 3500); tone(d, t, 'square', 210, 90, 0.12, 0.25 * p); },
    rock: (d, t, a) => { const p = a.power || 0.4; tone(d, t, 'sine', 95, 48, 0.16, 0.7 * p); noise(d, t, 0.3, 0.45 * p, 'bandpass', 800, 300, 0.8); },
    knock: (d, t, a) => { const p = 0.25 + (a.power || 0.3) * 0.6; tone(d, t, 'sine', a.wood ? 240 : 170, a.wood ? 120 : 80, 0.08, 0.45 * p); noise(d, t, 0.05, 0.3 * p, 'bandpass', a.wood ? 700 : 1500, 500, 3); },
    splash: (d, t, a) => noise(d, t, 0.4, 0.3 * (a.power || 0.6), 'bandpass', 1800, 500, 0.7),
    sink: (d, t) => { noise(d, t, 0.9, 0.6, 'bandpass', 1400, 260, 0.7); tone(d, t, 'sawtooth', 160, 42, 1.3, 0.3, 0.05); for (let i = 0; i < 14; i++) { const tt = t + 0.25 + i * 0.12 + rnd() * 0.06, f = 180 + rnd() * 420; tone(d, tt, 'sine', f, f * 1.9, 0.07, 0.22); } },
    bank: (d, t) => { tone(d, t, 'sine', 784, 784, 0.16, 0.4); tone(d, t + 0.09, 'sine', 1175, 1175, 0.3, 0.4); tone(d, t + 0.09, 'triangle', 2350, 2350, 0.25, 0.12); tone(d, t + 0.18, 'sine', 1568, 1568, 0.4, 0.28); },
    theirs: (d, t) => { tone(d, t, 'triangle', 233, 233, 0.16, 0.25); tone(d, t + 0.13, 'triangle', 196, 196, 0.26, 0.25); },
    horn: (d, t) => { for (const f of [146.8, 185]) { const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 760; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.32, t + 0.12); g.gain.setValueAtTime(0.32, t + 0.85); g.gain.linearRampToValueAtTime(0.0001, t + 1.25); o.connect(lp); lp.connect(g); g.connect(d); o.start(t); o.stop(t + 1.3); } },
    wind: (d, t, a) => { tone(d, t, 'sawtooth', 80, 250, a.t || 0.55, 0.26, 0.05); tone(d, t, 'square', 466, 466, 0.1, 0.16); tone(d, t + 0.13, 'square', 466, 466, 0.1, 0.16); },
    honk: (d, t) => { tone(d, t, 'square', 349, 349, 0.2, 0.16, 0.01); tone(d, t, 'square', 440, 440, 0.2, 0.13, 0.01); },
    clear: (d, t) => [659, 831, 988, 1319].forEach((f, i) => tone(d, t + i * 0.1, 'triangle', f, f, 0.32, 0.3)),
    alarm: (d, t) => { tone(d, t, 'square', 880, 880, 0.09, 0.14); tone(d, t + 0.14, 'square', 880, 880, 0.09, 0.14); },
    gull: (d, t) => { for (let i = 0; i < 3; i++) { const tt = t + i * 0.24; tone(d, tt, 'sine', 1500 + rnd() * 200, 950, 0.19, 0.09, 0.03); tone(d, tt, 'triangle', 3000, 1900, 0.19, 0.03, 0.03); } }
  };
  const TRIM = { horn: 0.5, bank: 0.7, hook: 1.8, sling: 1.8, boost: 1.6, honk: 1.8, snap: 1.5, ui: 2, splash: 1.5, knock: 1.4, wind: 1.3, alarm: 1.2 };   // levelled against the music with tools/mix.mjs
  let sfxOn = true;
  function cue(name, arg = {}) {
    if (!sfxOn || !CUES[name] || !live()) return false;
    try { CUES[name](out(arg.pan || 0, (arg.gain === undefined ? 1 : arg.gain) * (TRIM[name] || 1)), ctx.currentTime + 0.004, arg); } catch (e) { return false; }
    return true;
  }
  /* big guitar moments, played right now rather than on the beat */
  function sting(kind) {
    if (!M.on || !live()) return; const t = ctx.currentTime + 0.01;
    if (kind === 'kill') { hit(drums.crash, t, 0.5, musicBus); [52, 59, 64].forEach((m, i) => guitar(m, t + i * 0.012, 0.42, 0.5)); }
    else if (kind === 'win') { [52, 56, 59, 64, 68, 71, 76].forEach((m, i) => guitar(m, t + i * 0.11, 0.48, 0.9)); hit(drums.crash, t + 0.77, 0.6, musicBus); [52, 59, 64, 68].forEach((m) => guitar(m, t + 0.77, 0.45, 1.2)); }
    else if (kind === 'lose') { [64, 63, 61, 58, 56, 53, 52].forEach((m, i) => guitar(m, t + i * 0.15, 0.45, 0.5)); hit(drums.tom, t + 1.05, 0.7, musicBus, 0.7); }
  }

  /* your engine: a drone that climbs with the throttle, and the wash of the hull */
  let eng = null, bed = null;
  function startBeds() {
    if (eng) return;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), wash = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = 52; o2.frequency.value = 26.2; f.type = 'lowpass'; f.frequency.value = 260; f.Q.value = 1.2; g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(sfxBus); o1.start(); o2.start();
    wash.buffer = noiseBuf; wash.loop = true; wf.type = 'bandpass'; wf.frequency.value = 900; wf.Q.value = 0.5; wg.gain.value = 0; wash.connect(wf); wf.connect(wg); wg.connect(sfxBus); wash.start();
    eng = { o1, o2, f, g, wf, wg };
    const b = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), bg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    b.buffer = noiseBuf; b.loop = true; bf.type = 'lowpass'; bf.frequency.value = 520; bg.gain.value = 0.05; lfo.frequency.value = 0.11; lg.gain.value = 0.025; lfo.connect(lg); lg.connect(bg.gain); b.connect(bf); bf.connect(bg); bg.connect(sfxBus); b.start(); lfo.start();
    bed = { bg };
  }
  function engine(thr, speed, boost, live) {
    if (!eng || ctx.state !== 'running') return; const t = ctx.currentTime, k = live ? 1 : 0;
    eng.o1.frequency.setTargetAtTime(48 + thr * 44 + speed * 1.6 + (boost ? 26 : 0), t, 0.08); eng.o2.frequency.setTargetAtTime((48 + thr * 44 + speed * 1.6) / 2, t, 0.08);
    eng.f.frequency.setTargetAtTime(220 + thr * 520 + (boost ? 500 : 0), t, 0.1); eng.g.gain.setTargetAtTime(k * (0.035 + thr * 0.075 + (boost ? 0.04 : 0)), t, 0.1);
    eng.wf.frequency.setTargetAtTime(600 + speed * 70, t, 0.15); eng.wg.gain.setTargetAtTime(k * Math.min(0.16, speed * 0.0075), t, 0.15);
  }

  let gullT = 6;
  function tick(dt) {
    if (ctx.state !== 'running') return;
    startBeds();
    if (M.on) scheduleUntil(ctx.currentTime + 0.24);
    gullT -= dt; if (gullT <= 0) { gullT = 9 + rnd() * 16; cue('gull', { pan: rnd() * 1.6 - 0.8, gain: 0.8 }); }
  }
  function setScene(scene, level) {      // scene: 'menu' | 'play' | 'pause' | 'over'
    const t = ctx.currentTime; M.want = level || 'calm';
    musicBus.gain.setTargetAtTime(scene === 'menu' ? MIX.menu : scene === 'over' ? MIX.play * 0.7 : MIX.play, t, 0.25);
    musicTone.frequency.setTargetAtTime(scene === 'pause' ? 650 : 18000, t, 0.12);
  }
  function setMusic(on) { M.on = !!on; musicSw.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.03); if (on) { M.started = false; M.next = 0; } }
  function setSfx(on) { sfxOn = !!on; sfxSw.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.03); }
  function unlock() { if (ctx.state === 'suspended' && ctx.resume) { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* stays quiet until the next press */ } } }

  return { ctx, MIX, unlock, cue, sting, engine, tick, setScene, setMusic, setSfx, scheduleUntil, state: () => ctx.state, music: M, musicBus, sfxBus, isMusicOn: () => M.on, isSfxOn: () => sfxOn };
}
