/* Beachcombers: the page. Wires the rules, the picture, the sound and the controls together and runs the loop.
   Flags for testing: ?lite=1 or 0 (phone or high setting), ?harness=1 (a test drives the clock through window.__bc),
   ?seed=N, ?tide=N (start at that tide), ?auto=1 (a stand-in drives your boat), ?shadows=0, ?bloom=0. */
import { Game, TUNE, TIDES, MAP } from './sim.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { makeInput } from './input.js';
import { makeUI } from './ui.js';

const Q = new URLSearchParams(location.search), guard = window.__arcadeGL;
const LITE = Q.get('lite') === '1' ? true : Q.get('lite') === '0' ? false : guard ? !!guard.lite : /Android/i.test(navigator.userAgent);
const HARNESS = Q.get('harness') === '1';
if (Q.get('clean') === '1') document.documentElement.classList.add('clean');      // pictures with no words on them
const ARCADE = /(^|\.)github\.io$/.test(location.hostname) || /\/beachcombers\/(index\.html)?$/.test(location.pathname);
const app = document.getElementById('app'), canvas = document.getElementById('gl'), splash = document.getElementById('splash');

/* ----- what is kept between visits: best haul, the two sound switches, which hints you no longer need ----- */
const KEY = 'beachcombers_v1';
function loadSave() {
  const d = { v: 1, best: 0, bestTide: 0, music: true, sfx: true, runs: 0, ease: 1, learned: {} };
  try { const raw = JSON.parse(localStorage.getItem(KEY) || 'null'); if (raw && raw.v === 1) { Object.assign(d, raw); d.found = true; } } catch (e) { /* no storage here: play without it */ }
  return d;
}
function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* fine */ } }
const save = loadSave();
/* on a claude.ai page a new version reloads the page: hand the save across so nothing is lost where storage is missing */
try {
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => save);
  if (hot && hot.ready) hot.ready((d) => { if (!d || d.v !== 1 || save.found) return; Object.assign(save, d); if (A) { A.setMusic(save.music); A.setSfx(save.sfx); } if (ui && S.mode === 'title') ui.title(menuState()); });
} catch (e) { /* fine */ }

const ZOOM = Math.max(0.4, Math.min(1.6, Number(Q.get('zoom') || 1)));          // closer or farther camera, for pictures
const S = { mode: 'boot', game: null, acc: 0, last: 0, stop: 0, slow: 1, slowT: 0, view: { title: true, over: false, snap: true, calm: false, zoom: ZOOM }, alarm: 0, frame: 0, overAt: 0 };
let R, A, I, ui;
const ax = [0, 0], sp = { x: 0, y: 0, behind: false };

function boot() {
  R = createRenderer(canvas, { lite: LITE, shadows: Q.get('shadows') !== '0', bloom: Q.get('bloom') !== '0' });
  const AC = window.AudioContext || window.webkitAudioContext;
  A = createAudio(new AC()); A.setMusic(save.music); A.setSfx(save.sfx);
  R.gl.onLost = () => { if (S.mode === 'playing') pause(); };
  ui = makeUI(app, H);
  I = makeInput(app, H);
  ui.setMode('touch', I.labels());
  if (!('ontouchstart' in window) && !(navigator.maxTouchPoints > 0)) { I.mode = 'keys'; ui.setMode('keys', I.labels()); }
  // browsers only start sound on a finished press, so listen for the release as well as the touch
  for (const t of ['pointerup', 'touchend', 'click', 'keyup']) window.addEventListener(t, () => A.unlock(), { passive: true });
  window.addEventListener('resize', resize); window.addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();
  toTitle();
  S.last = performance.now();
  window.requestAnimationFrame(frame);
  setTimeout(() => splash.classList.add('gone'), 120); setTimeout(() => splash.remove(), 900);
}

function resize() {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  const pr = Math.min(window.devicePixelRatio || 1, LITE ? 1.25 : 2);
  R.resize(w, h, pr);
}

/* ----- the three screens ----- */
function menuState() { return { music: save.music, sfx: save.sfx, best: save.best, bestTide: save.bestTide, arcade: ARCADE, padLine: padLine() }; }
function padLine() { const p = I ? I.pad : null; if (!p) return ''; return p.status === 'ready' ? 'Controller ready.' : p.status === 'unmapped' ? 'Controller found, but this browser reports an unknown button layout.' : p.status === 'blocked' ? 'This page cannot read controllers here. Touch and keys still work.' : ''; }

/* behind the title a stand-in fights the second tide, so the first thing you see is the game being played */
function attract() { const g = new Game({ seed: Q.get('seed') ? Number(Q.get('seed')) : 1 + Math.floor(Math.random() * 9999), auto: true }); g.tide = 1; g._nextTide(); g.phaseT = 0.4; return g; }
function toTitle() {
  S.mode = 'title'; S.game = attract();
  S.view = { title: true, over: false, snap: true, calm: true, zoom: ZOOM }; S.slow = 1; S.stop = 0;
  ui.playing(false); ui.title(menuState()); A.setScene('menu', 'calm'); I.needRelease();
}
function startRun() {
  const seed = Q.get('seed') ? Number(Q.get('seed')) : 1 + Math.floor(Math.random() * 1e6);
  S.game = new Game({ seed, easy: save.ease, auto: Q.get('auto') === '1' });
  const t0 = Math.max(1, Math.min(TIDES.length, Number(Q.get('tide') || 1))); S.game.tide = t0 - 1; S.game._nextTide();
  S.mode = 'playing'; S.view = { title: false, over: false, snap: true, calm: false, zoom: ZOOM }; S.acc = 0; S.slow = 1; S.stop = 0;
  ui.close(); ui.playing(true); A.setScene('play', 'calm'); A.cue('go'); I.needRelease(); I.clear(); save.runs++; store();
}
function pause() { if (S.mode !== 'playing') return; S.mode = 'paused'; I.clear(); ui.pause(menuState()); A.setScene('pause', A.music.want); A.engine(0, 0, false, false); I.needRelease(); }
function resume() { if (S.mode !== 'paused') return; S.mode = 'playing'; ui.close(); A.setScene('play', A.music.want); S.last = performance.now(); S.acc = 0; I.needRelease(); }
function finish(won) {
  const g = S.game; S.mode = 'over'; S.view.over = true; S.overAt = performance.now();
  const newBest = g.cash > save.best; if (newBest) { save.best = g.cash; save.bestTide = g.tide; }
  // the cove eases off after a sinking and stiffens after a win, a notch at a time
  save.ease = won ? Math.min(1.15, save.ease + 0.1) : Math.max(0.6, save.ease - 0.08); store();
  const killer = g.player.lastHitBy ? g.player.lastHitBy.name : '';
  const line = won ? 'Every rival is on the bottom. The cove is yours.' : killer ? `${killer} put you on the bottom in tide ${g.tide}.` : `The cove took you in tide ${g.tide}.`;
  ui.playing(false);
  setTimeout(() => { if (S.mode === 'over') { ui.over({ won, line, cash: g.cash, sunk: g.sunk, banked: g.banked, tide: g.tide, newBest }, menuState()); I.needRelease(); } }, won ? 1600 : 2300);
  A.setScene('over', 'calm'); A.sting(won ? 'win' : 'lose'); A.engine(0, 0, false, false);
}

/* ----- what the controls and menus call ----- */
const H = {
  unlock() { if (A) { A.unlock(); } },
  playing: () => S.mode === 'playing',
  menuActive: () => ui.menuActive(),
  menuMove: (d) => ui.move(d),
  menuGo: () => ui.go(),
  back() { if (S.mode === 'paused') resume(); },
  pause() { if (S.mode === 'playing') pause(); else if (S.mode === 'paused') resume(); },
  boost() { if (S.mode === 'playing') S.game.input.boost = true; },
  sling() { if (S.mode === 'playing') S.game.input.sling = true; },
  blur() { if (S.mode === 'playing' && !HARNESS) pause(); },
  mode(m) { ui.padLabels = I.labels(); ui.setMode(m, I.labels()); },
  stick: (x, y, dx, dy) => ui.stick(x, y, dx, dy),
  padChanged() { if (ui) { ui.padLabels = I.labels(); if (I.mode === 'pad') ui.setMode('pad', I.labels()); ui.padLine(padLine()); } },
  padLost() { if (S.mode === 'playing') pause(); },
  cue: (n) => A.cue(n),
  menu(id, kind) {
    A.cue('ui');
    if (id === 'play' || id === 'again' || id === 'restart') startRun();
    else if (id === 'resume') resume();
    else if (id === 'quit') toTitle();
    else if (id === 'arcade') { location.href = '../'; }
    else if (id === 'music') { save.music = !save.music; A.setMusic(save.music); store(); ui.refreshSwitches(save); }
    else if (id === 'sfx') { save.sfx = !save.sfx; A.setSfx(save.sfx); store(); ui.refreshSwitches(save); if (save.sfx) A.cue('go'); }
  }
};

/* ----- events from the rules become sound, words and shakes ----- */
function pan(x, z) { R.toScreen(x, z, 0, sp); return (sp.x / R.cam.w) * 2 - 1; }
function near(x, z) { const p = S.game.player, d = Math.hypot(x - p.x, z - p.y); return Math.max(0.12, 1 - d / 120); }
function handle(ev) {
  if (S.mode === 'title') return;            // the fight behind the title is seen, not heard
  const g = S.game, live = S.mode === 'playing', p = g.player;
  for (const e of ev) {
    switch (e.type) {
      case 'hit': {
        const a = { power: Math.max(0.35, e.power), pan: pan(e.x, e.y), gain: e.onMe || e.mine ? 1 : near(e.x, e.y) * 0.6 };
        A.cue(e.how === 'log' || e.how === 'dead' ? 'wood' : e.how === 'rock' ? 'rock' : 'ram', a);
        if (!live) break;
        if (e.onMe) { ui.hurt(e.power); ui.float(e.x, e.y, '-' + e.dmg, 'onme'); buzz(e.power > 0.6 ? 60 : 30); if (e.how === 'dead') ui.toast('DEADHEAD!', 'bad'); }
        else if (e.mine) { ui.float(e.x, e.y, '-' + e.dmg, 'mine'); if (e.power > 0.55) { S.stop = Math.max(S.stop, 0.045 + e.power * 0.03); } }
        else if (e.how !== 'recoil') ui.float(e.x, e.y, '-' + e.dmg, 'them');
        if (e.onMe && e.power > 0.5) S.stop = Math.max(S.stop, 0.05);
        break;
      }
      case 'knock': A.cue('knock', { power: e.power, wood: e.wood, pan: pan(e.x, e.y), gain: near(e.x, e.y) }); break;
      case 'sink':
        A.cue('sink', { pan: pan(e.x, e.y), gain: e.me ? 1 : Math.max(0.5, near(e.x, e.y)) });
        if (!live) break;
        if (!e.me) { A.sting('kill'); ui.toast(e.mine ? `SUNK: ${e.name}  +${'$' + e.cash}` : `${e.name} SANK`); if (e.mine) { S.slow = 0.3; S.slowT = 0.5; ui.float(e.x, e.y, 'SUNK!', 'mine'); } }
        else buzz(200);
        break;
      case 'gone': A.cue('splash', { power: 0.8, pan: pan(e.x, e.y), gain: near(e.x, e.y) }); break;
      case 'bank': A.cue(e.mine ? 'bank' : 'theirs', { pan: pan(e.x, e.y), gain: e.mine ? 1 : near(e.x, e.y) * 0.7 }); if (live && e.mine) { ui.float(e.x, e.y, '+$' + e.cash + (e.heal ? '  HULL +' + e.heal : ''), 'cash'); learn('bank'); } break;
      case 'hook': if (e.id === p.id) { A.cue('hook'); if (live) learn('hook'); } else { const b = g.boats.find((q) => q.id === e.id); if (b) A.cue('hook', { pan: pan(b.x, b.y), gain: near(b.x, b.y) * 0.5 }); } break;
      case 'snap': A.cue('snap', { gain: e.id === p.id ? 1 : 0.4 }); if (live && e.id === p.id) ui.toast('LINE SNAPPED!', 'bad'); break;
      case 'sling': A.cue('sling', { gain: e.id === p.id ? 1 : 0.5 }); break;
      case 'boost': A.cue('boost', { gain: e.id === p.id ? 1 : 0.35 }); break;
      case 'honk': A.cue('honk'); break;
      case 'wind': { const b = g.boats.find((q) => q.id === e.id); if (b) A.cue('wind', { t: e.t, pan: pan(b.x, b.y), gain: Math.max(0.35, near(b.x, b.y)) }); break; }
      case 'tide': A.cue('horn'); if (live) ui.banner('TIDE ' + e.n, e.line, 2600); break;
      case 'clear': A.cue('clear'); if (live && !e.last) ui.banner('TIDE CLEARED', '+$' + e.bonus + (e.heal ? '   HULL +' + e.heal : ''), 2400); break;
      case 'bark': if (live) ui.bark(e.id, e.text); break;
      case 'won': if (live) finish(true); break;
      case 'lost': if (live) finish(false); break;
      default: break;
    }
  }
}
function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not here */ } }
function learn(k) { if (!save.learned[k]) save.learned[k] = 0; save.learned[k]++; }

/* one line of help at a time, only until you have done the thing */
function hint() {
  const g = S.game, p = g.player, d = g.did, L = save.learned, fresh = (k) => (L[k] || 0) < 3;
  if (g.phase === 'intro' && g.tide === 1) return null;
  if (!p.tow && !d.hook && fresh('hook')) return 'Drive close to a log to hook it';
  if (p.tow && !d.whip && !d.sling && fresh('whip')) return 'Buzz a rival and swerve at the last second. Your log slams them.';
  if (p.tow && !d.sling && fresh('sling')) return 'Or swerve early and hit {sling}. The log flies.';
  if (p.hp < 62 && !d.bank && fresh('bank')) return p.tow ? 'Tow that log home to your boom to patch the hull' : 'Hull low. Tow a log home to your boom.';
  if (!d.boost && g.time > 25 && fresh('boost')) return '{boost} rams. Hit them bow first.';
  return null;
}

/* ----- the loop ----- */
function frame(now) {
  window.requestAnimationFrame(frame);
  let dt = Math.min(0.1, Math.max(0, (now - S.last) / 1000)); S.last = now; S.frame++;
  I.poll(now);
  const g = S.game, p = g.player, run = S.mode === 'playing' || S.mode === 'title' || S.mode === 'over';
  if (S.mode === 'paused') { if (S.frame % 2) return; ui.hud(g, 0); R.frame(g, 1, 0, S.view); A.tick(dt); return; }
  if (S.mode === 'title' && LITE && S.frame % 2) { A.tick(dt); return; }          // phones draw the title at half rate
  if (S.mode === 'title' && LITE) dt = Math.min(0.1, dt * 2);
  if (S.mode === 'playing') { I.axes(ax); g.input.mx = ax[0]; g.input.my = ax[1]; }
  if (run && !HARNESS) {
    if (S.slowT > 0) { S.slowT -= dt; if (S.slowT <= 0) S.slow = 1; }
    if (S.stop > 0) S.stop -= dt;
    else { S.acc += dt * S.slow; let n = 0; while (S.acc >= TUNE.DT && n < 6) { g.step(TUNE.DT); S.acc -= TUNE.DT; n++; } if (S.acc > TUNE.DT * 3) S.acc = 0; }
  }
  const ev = g.drain();
  if (ev.length) { R.fx(ev, g); handle(ev); }
  if (S.mode === 'title' && (g.phase === 'won' || g.phase === 'lost')) { S.game = attract(); S.view.snap = true; }
  const alpha = HARNESS ? 1 : Math.min(1, S.acc / TUNE.DT);
  R.frame(S.game, alpha, dt * (S.stop > 0 ? 0.15 : S.slow), S.view); S.view.snap = false;
  if (S.mode === 'playing') {
    ui.hud(g, dt); ui.hint(hint());
    const needLog = !p.tow, needHome = !!p.tow && (p.hp < 70 || !g.did.bank);
    ui.tags(g, R, needLog, needHome);
    if (g.did.whip) save.learned.whip = Math.max(save.learned.whip || 0, 1); if (g.did.sling) save.learned.sling = Math.max(save.learned.sling || 0, 1); if (g.did.boost) save.learned.boost = Math.max(save.learned.boost || 0, 1);
    const lvl = g.phase !== 'fight' ? 'calm' : p.hp < p.maxHp * 0.3 || g.tide >= 5 ? 'danger' : 'fight'; if (A.music.want !== lvl) A.setScene('play', lvl);
    A.engine(p.throttle, p.speed, p.boostT > 0, p.state === 'alive');
    if (p.hp < p.maxHp * 0.3 && p.state === 'alive') { S.alarm -= dt; if (S.alarm <= 0) { S.alarm = 1.1; A.cue('alarm', { gain: 0.7 }); } }
  }
  A.tick(dt); ui.pill(A.state() !== 'running' && (save.music || save.sfx));
}

/* ----- a handle for the tests ----- */
window.__bc = {
  S, H, get game() { return S.game; }, get R() { return R; }, get A() { return A; }, get ui() { return ui; }, get I() { return I; }, LITE, save,
  start: () => startRun(), title: () => toTitle(), makeAudio: createAudio,
  /* for pictures: step the rules and draw every frame in between, so spray and foam are where they would really be */
  film(sec, until) {
    const match = (ev) => until && ev.some((e) => e.type === until.type && (!until.mine || e.mine) && (!until.onMe || e.onMe) && (!until.power || e.power >= until.power));
    const stepOnce = () => { S.game.step(TUNE.DT); const ev = S.game.drain(); if (ev.length) { R.fx(ev, S.game); handle(ev); } return match(ev); };
    const draw = (dt) => { R.frame(S.game, 1, dt, S.view); if (S.mode === 'playing') { ui.hud(S.game, dt); ui.tags(S.game, R, !S.game.player.tow, false); } };
    for (let i = 0; i < Math.round(sec * 10); i++) { let hit = false; for (let k = 0; k < 6 && !hit; k++) hit = stepOnce(); draw(0.1); if (hit) { for (let f = 0; f < (until.after || 3); f++) { stepOnce(); stepOnce(); draw(1 / 30); } return true; } }
    return !until;
  },
  advance(sec) { const n = Math.round(sec / TUNE.DT); for (let i = 0; i < n; i++) { if (S.mode === 'playing') { I.axes(ax); S.game.input.mx = ax[0]; S.game.input.my = ax[1]; } S.game.step(TUNE.DT); const ev = S.game.drain(); if (ev.length) { R.fx(ev, S.game); handle(ev); } } return S.game.time; }
};

async function go() {
  try { if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('400 40px "Bowlby One"'), document.fonts.load('700 20px "Barlow Condensed"')]), new Promise((r) => setTimeout(r, 1200))]); } catch (e) { /* the fallback face will do */ }
  boot();
}
go();
