/* Beachcombers: the rules. No drawing, no sound, no page. Runs the same in Node (tests) and in the browser.
   World: a cove seen from above. x is east, y is south (so "up the screen" is -y). Angles turn from east toward south.
   Physics is planck (Box2D): boats and logs are rigid bodies on water with sideways grip, and a tow line is a rope joint.
   Everything the page shows or plays comes out of game.events, drained once a frame. */
import { World, Box, Circle, Polygon, Chain, RopeJoint } from 'planck';

export const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const hyp = Math.hypot;
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------- the cove ---------- */
export const MAP = {
  R: 140,
  home: { x: 0, y: 92, r: 18 },       // your boom, south shore
  poach: { x: 0, y: -92, r: 18 },     // the poachers' boom, north shore
  start: { x: 0, y: 66, a: -Math.PI / 2 },
  islands: [
    { x: -42, y: -16, r: 18 }, { x: 40, y: 14, r: 14.5 }, { x: 5, y: -51, r: 9.5 }, { x: -19, y: 48, r: 8.5 },
    { x: 78, y: -53, r: 12 }, { x: -83, y: 45, r: 13 }, { x: 83, y: 66, r: 8 }, { x: -93, y: -56, r: 9.5 }
  ],
  rocks: [
    { x: 16, y: -2, r: 2.6 }, { x: -59, y: 11, r: 3 }, { x: 53, y: -24, r: 2.6 }, { x: -24, y: -67, r: 2.6 },
    { x: 29, y: 59, r: 2.3 }, { x: 101, y: 6, r: 3.3 }, { x: -109, y: -6, r: 3 }, { x: -5, y: 18, r: 2.1 }
  ],
  docks: [{ x: 0, y: 116.5, hx: 15, hy: 10 }, { x: 0, y: -117, hx: 16, hy: 10.5 }],   // float and barge, with the log rafts tied up behind
  gates: [{ x: -56, y: -110 }, { x: 56, y: -110 }, { x: -118, y: -27 }, { x: 118, y: -21 }, { x: -120, y: 24 }, { x: 120, y: 29 }]
};

export const CLASSES = {
  jet: { hl: 3.5, hw: 1.3, hp: 100, accel: 22, turn: 2.7, dens: 1.0, ram: 1.0 },
  work: { hl: 3.9, hw: 1.55, hp: 70, accel: 17.5, turn: 2.2, dens: 1.1, ram: 0.9 },
  skiff: { hl: 2.7, hw: 1.0, hp: 40, accel: 26, turn: 3.3, dens: 0.8, ram: 0.7 },
  tug: { hl: 6.0, hw: 2.4, hp: 260, accel: 12.5, turn: 1.45, dens: 1.5, ram: 1.7 }
};

export const CAST = {
  player: { name: 'THE DOGFISH', cls: 'jet', color: 0xff6a1a, mark: 'fish', role: 'player' },
  gus: { name: 'GUMBOOT GUS', cls: 'work', color: 0xe9b308, mark: 'boot', role: 'lugger' },
  rhonda: { name: "RAMMIN' RHONDA", cls: 'jet', color: 0xe8348c, mark: 'bolt', role: 'rammer' },
  sal: { name: 'SKOOKUM SAL', cls: 'work', color: 0x16b8a6, mark: 'anchor', role: 'lugger' },
  bev: { name: 'BOOMSTICK BEV', cls: 'jet', color: 0x8b5cf6, mark: 'star', role: 'whipper' },
  sid: { name: 'SAWBILL SID', cls: 'skiff', color: 0xa3e635, mark: 'bird', role: 'rammer' },
  sue: { name: 'SAWBILL SUE', cls: 'skiff', color: 0x38bdf8, mark: 'bird', role: 'rammer' },
  doug: { name: 'DEADHEAD DOUG', cls: 'jet', color: 0xf1f5f9, mark: 'x', role: 'rammer' },
  wick: { name: 'OLD WIDOWMAKER', cls: 'tug', color: 0x20242c, mark: 'horns', role: 'boss' }
};

export const TIDES = [
  { who: ['gus'], spill: 0, dead: 2, line: 'Gumboot Gus is after your logs.' },
  { who: ['rhonda', 'sal'], spill: 4, dead: 3, line: "Rammin' Rhonda never brakes." },
  { who: ['bev', 'sid', 'sue'], spill: 5, dead: 4, line: 'Boomstick Bev throws logs. Duck.' },
  { who: ['doug', 'sal', 'bev'], spill: 6, dead: 5, line: 'Everybody wants the cove.' },
  { who: ['wick', 'sid', 'sue'], spill: 6, dead: 5, line: 'Old Widowmaker. Forty years on this water.' }
];

/* What the skippers yell. Plenty of lines, and never the same one twice in a row from a pool. */
export const BARKS = {
  spawn: ['Finders keepers!', "This cove's mine.", 'Fresh logs! Move it!', 'Hope you can swim!', 'Salvage rights, pal!', 'Nice boat. Shame about the hole.', 'Tide waits for nobody!', 'Those are MY logs!'],
  wind: ['RAMMING SPEED!', 'Brace yourself!', 'Coming through!', 'Hold still!', 'Bow first!', 'Say cheese!', 'Full throttle!', 'Mind the paint!'],
  hit: ['Ha! Felt that!', 'Timber!', 'Read the tide, rookie!', "That's how we do it up the coast!", 'Kiss my transom!', 'Bullseye!', 'You call that a hull?', 'Got you!'],
  ouch: ['My paint!', "That's a heritage hull!", 'Ow, my transom!', "You'll pay for that!", 'Mother of pearl!', 'Not the wheelhouse!', 'Hey! I just waxed that!', 'Barnacles!'],
  hook: ['Yoink!', 'My log now!', 'Thanks for finding it!', 'Mine, mine, mine!', 'Got a live one!', 'Come to papa!', 'Straight to the mill!', 'Ooh, a fat one!'],
  bank: ['Cha-ching!', 'Money in the boom!', 'Another one for the mill!', 'Count it!', 'That pays the moorage!', 'Easy money!'],
  sling: ['FORE!', 'Special delivery!', 'Catch!', 'Heads up!', 'Timber-r-r!', 'Return to sender!'],
  sink: ['Glub...', 'Abandon ship!', 'Tell my dog I love him!', "This isn't over!", 'I just waxed it!', "I can't swim! Oh. It's shallow.", 'Wet socks. I hate wet socks.', 'Man overboard! It is me!'],
  boss: ['Get off my water.', "Forty years I've combed this beach.", 'WIDOWMAKER wants a word.', 'Kids today. No respect for a tug.', 'I eat jet boats for breakfast.', 'You are in my way.'],
  flee: ["I'll be back!", 'Tactical retreat!', 'Need a patch!', 'Time out! TIME OUT!', 'Back in a jiffy!', 'Bailing! Literally bailing!']
};

export const TUNE = {
  DT: 1 / 60,
  ROPE: 8, HOOK: 8.4, REHOOK: 1.1,
  CF: 0.6, CF2: 0.05, CL: 4.6,            // hull drag: along, along squared, sideways grip
  LOG_CA: 0.18, LOG_CP: 0.42, LOG_W: 0.9, // log drag: along its length, across it, spin
  BOOST: 2.25, BOOST_T: 0.8, BOOST_CD: 2.4,
  LOG_DMG: 4.2, LOG_MIN: 3.5, RAM_DMG: 2.6, RAM_MIN: 5, ROCK_DMG: 1.1, ROCK_MIN: 9, DEAD_DMG: 12,
  HEAL: 22, SNAP: 20, STUN: 0.45, INV: 0.35, MERCY: 0.9,
  RIVAL_HIT: 0.65, RIVAL_HP: 0.8, RIVAL_HEAL: 10,                        // rivals hit you a bit softer than you hit them
  MAX_LOGS: 22, MIN_FREE: 5
};

const CAT = { BOAT: 1, LOG: 2, WALL: 4 };

export class Game {
  constructor(opts = {}) {
    this.seed = opts.seed === undefined ? 7 : opts.seed;
    this.rand = makeRng(this.seed);
    this.easy = opts.easy || 1;              // below 1 softens rivals (used by the first tides)
    this.auto = !!opts.auto;                 // true: a stand-in drives your boat (title screen, tests)
    this.world = new World({ gravity: { x: 0, y: 0 }, allowSleep: false });
    this.boats = []; this.logs = []; this.deads = []; this.floaters = [];
    this.events = []; this.hits = [];
    this.time = 0; this.tide = 0; this.phase = 'idle'; this.phaseT = 0;
    this.cash = 0; this.sunk = 0; this.banked = 0; this.bestHit = 0; this.raft = 0; this.poachRaft = 0;
    this.nextId = 1; this.trickle = 0; this.lastBark = {}; this.barkQuiet = 0;
    this.input = { mx: 0, my: 0, boost: false, sling: false };
    this.did = { hook: false, whip: false, sling: false, bank: false, boost: false };
    this._buildWalls();
    this.world.on('begin-contact', (c) => this._contact(c));
    // a log you have just thrown passes clear of your own hull, so a throw never trips over the thrower
    this.world.on('pre-solve', (c) => {
      const ua = c.getFixtureA().getBody().getUserData(), ub = c.getFixtureB().getBody().getUserData(); if (!ua || !ub) return;
      const l = ua.kind === 'log' ? ua.ref : ub.kind === 'log' ? ub.ref : null, b = ua.kind === 'boat' ? ua.ref : ub.kind === 'boat' ? ub.ref : null;
      if (l && b && !l.towedBy && l.owner === b && l.ownerT < 0.9) c.setEnabled(false);
    });
    this.player = this._addBoat('player', MAP.start.x, MAP.start.y, MAP.start.a);
    if (this.auto) this.player.ai = makeAi('ace', 1);
    const near = [[-9, 50, 0.5], [11, 38, 2.2], [-27, 22, 1.1]];
    for (const [x, y, a] of near) this._addLog(x, y, a, 10);
    for (let i = 0; i < 8; i++) this._scatterLog();
  }

  /* ----- setup ----- */
  _buildWalls() {
    const w = this.world.createBody({ type: 'static' });
    const pts = []; const N = 72;
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU; pts.push({ x: Math.cos(a) * MAP.R, y: Math.sin(a) * MAP.R }); }
    w.createFixture({ shape: new Chain(pts, true), friction: 0.1, restitution: 0.35, filterCategoryBits: CAT.WALL });
    w.setUserData({ kind: 'shore' });
    for (const it of MAP.islands) {
      const b = this.world.createBody({ type: 'static', position: { x: it.x, y: it.y } });
      b.createFixture({ shape: new Circle(it.r), friction: 0.1, restitution: 0.35, filterCategoryBits: CAT.WALL });
      b.setUserData({ kind: 'island', r: it.r });
    }
    for (const it of MAP.rocks) {
      const b = this.world.createBody({ type: 'static', position: { x: it.x, y: it.y } });
      b.createFixture({ shape: new Circle(it.r), friction: 0.1, restitution: 0.4, filterCategoryBits: CAT.WALL });
      b.setUserData({ kind: 'rock', r: it.r });
    }
    for (const d of MAP.docks) {          // your float and the poachers' barge are solid
      const b = this.world.createBody({ type: 'static', position: { x: d.x, y: d.y } });
      b.createFixture({ shape: new Box(d.hx, d.hy), friction: 0.1, restitution: 0.3, filterCategoryBits: CAT.WALL });
      b.setUserData({ kind: 'dock' });
    }
  }

  _addBoat(who, x, y, a, tier = 0) {
    const cast = CAST[who], cls = CLASSES[cast.cls];
    const body = this.world.createBody({ type: 'dynamic', position: { x, y }, angle: a, angularDamping: 1.2, linearDamping: 0 });
    const { hl, hw } = cls;
    body.createFixture({
      shape: new Polygon([{ x: hl, y: 0 }, { x: hl * 0.42, y: hw }, { x: -hl, y: hw }, { x: -hl, y: -hw }, { x: hl * 0.42, y: -hw }]),
      density: cls.dens, friction: 0.12, restitution: 0.3, filterCategoryBits: CAT.BOAT
    });
    const maxHp = Math.round(cls.hp * (who === 'player' ? 1 : TUNE.RIVAL_HP) * (1 + 0.15 * tier));
    const boat = {
      id: this.nextId++, who, kind: who === 'player' ? 'player' : 'rival', name: cast.name, color: cast.color, mark: cast.mark, cls: cast.cls,
      c: cls, tier, body, hp: maxHp, maxHp, tow: null, state: 'alive', sinkT: 0,
      ctrl: { mx: 0, my: 0, boost: false, sling: false }, boostT: 0, boostCd: 0, stun: 0, inv: 0, hookCd: 0, flash: 0, wind: 0,
      ai: null, x, y, a, px: x, py: y, pa: a, vx: 0, vy: 0, speed: 0, throttle: 0, lastHitBy: null, hauled: 0
    };
    body.setUserData({ kind: 'boat', ref: boat });
    if (boat.kind === 'rival') boat.ai = makeAi(cast.role, tier);
    this.boats.push(boat);
    return boat;
  }

  _addLog(x, y, a, len, vx = 0, vy = 0) {
    const rad = 0.72 + (len - 9) * 0.03;
    const body = this.world.createBody({ type: 'dynamic', position: { x, y }, angle: a, angularDamping: TUNE.LOG_W, linearDamping: 0 });
    body.createFixture({ shape: new Box(len / 2, rad), density: 0.62, friction: 0.25, restitution: 0.25, filterCategoryBits: CAT.LOG });
    body.setLinearVelocity({ x: vx, y: vy });
    const log = { id: this.nextId++, body, len, rad, towedBy: null, owner: null, ownerT: 99, gone: false, hitId: 0, hitT: -9, x, y, a, px: x, py: y, pa: a, vx, vy, speed: 0, roll: this.rand() * TAU, hue: this.rand() };
    body.setUserData({ kind: 'log', ref: log });
    this.logs.push(log);
    return log;
  }

  _clear(x, y, pad) {
    if (hyp(x, y) > MAP.R - pad - 6) return false;
    for (const it of MAP.islands) if (hyp(x - it.x, y - it.y) < it.r + pad) return false;
    for (const it of MAP.rocks) if (hyp(x - it.x, y - it.y) < it.r + pad * 0.6) return false;
    if (hyp(x - MAP.home.x, y - MAP.home.y) < MAP.home.r + pad) return false;
    if (hyp(x - MAP.poach.x, y - MAP.poach.y) < MAP.poach.r + pad) return false;
    return true;
  }

  _scatterLog() {
    for (let k = 0; k < 40; k++) {
      const x = (this.rand() * 2 - 1) * 95, y = -62 + this.rand() * 112;
      if (!this._clear(x, y, 9)) continue;
      if (hyp(x - MAP.start.x, y - MAP.start.y) < 16) continue;
      let ok = true; for (const l of this.logs) if (hyp(l.x - x, l.y - y) < 14) { ok = false; break; }
      if (!ok) continue;
      return this._addLog(x, y, this.rand() * TAU, 9 + Math.floor(this.rand() * 4));
    }
    return null;
  }

  _spill(n) {
    if (n <= 0) return;
    const side = this.rand() < 0.5 ? -1 : 1, y0 = -32 + this.rand() * 56;
    for (let i = 0; i < n && this.logs.length < TUNE.MAX_LOGS; i++) {
      const x = side * (120 - i * 2.5), y = y0 + (i - n / 2) * 7 + this.rand() * 3;
      if (hyp(x, y) > MAP.R - 8) continue;
      this._addLog(x, y, (this.rand() - 0.5) * 0.8, 9 + Math.floor(this.rand() * 5), -side * (9 + this.rand() * 6), (this.rand() - 0.5) * 3);
    }
    this.events.push({ type: 'spill', side, y: y0 });
  }

  _setDeads(n) {
    while (this.deads.length < n) {
      let placed = false;
      for (let k = 0; k < 40 && !placed; k++) {
        const x = (this.rand() * 2 - 1) * 100, y = (this.rand() * 2 - 1) * 66;
        if (!this._clear(x, y, 12)) continue;
        if (hyp(x - this.player.x, y - this.player.y) < 34) continue;
        let ok = true; for (const d of this.deads) if (hyp(d.x - x, d.y - y) < 26) { ok = false; break; }
        if (!ok) continue;
        this.deads.push({ id: this.nextId++, x, y, r: 0.9, live: true, t: 0 }); placed = true;
      }
      if (!placed) break;
    }
  }

  /* ----- public ----- */
  start() { this.tide = 0; this._nextTide(); }
  drain() { const e = this.events; this.events = []; return e; }
  rivals() { return this.boats.filter((b) => b.kind === 'rival' && b.state === 'alive'); }
  freeLogs() { return this.logs.filter((l) => !l.towedBy && !l.gone); }

  _nextTide() {
    this.tide++; this.phase = 'intro'; this.phaseT = this.tide === 1 ? 1.6 : 2.6;
    const T = TIDES[this.tide - 1];
    this.events.push({ type: 'tide', n: this.tide, line: T.line, who: T.who.map((w) => CAST[w].name) });
  }

  _spawnTide() {
    const T = TIDES[this.tide - 1];
    const gates = MAP.gates.slice();
    // farthest gates from the player first, so nobody appears on top of you
    gates.sort((a, b) => hyp(b.x - this.player.x, b.y - this.player.y) - hyp(a.x - this.player.x, a.y - this.player.y));
    T.who.forEach((who, i) => {
      const g = gates[i % gates.length];
      const a = Math.atan2(-g.y, -g.x);
      const seen = this.boats.filter((b) => b.who === who).length;
      const boat = this._addBoat(who, g.x * 0.96, g.y * 0.96, a, seen);
      boat.ai.delay = 0.6 + i * 0.5;
      this.events.push({ type: 'spawn', id: boat.id, boat });
      if (i === 0) this._bark(boat, who === 'wick' ? 'boss' : 'spawn', true);
    });
    this._spill(T.spill);
    this._setDeads(T.dead);
    while (this.freeLogs().length < TUNE.MIN_FREE + 2 && this.logs.length < TUNE.MAX_LOGS) if (!this._scatterLog()) break;
  }

  _bark(boat, pool, force) {
    if (!force && (this.barkQuiet > 0 || this.rand() > 0.55)) return;
    const lines = BARKS[pool]; let i = Math.floor(this.rand() * lines.length);
    if (this.lastBark[pool] === i) i = (i + 1) % lines.length;
    this.lastBark[pool] = i; this.barkQuiet = 1.4;
    this.events.push({ type: 'bark', id: boat.id, text: lines[i], pool });
  }

  /* ----- one fixed step ----- */
  step(dt = TUNE.DT) {
    if (this.phase === 'won' || this.phase === 'lost' || this.phase === 'idle') { this._coast(dt); return; }
    this.time += dt; this.barkQuiet -= dt;
    // phases
    if (this.phase === 'intro') { this.phaseT -= dt; if (this.phaseT <= 0) { this.phase = 'fight'; this._spawnTide(); } }
    else if (this.phase === 'clear') { this.phaseT -= dt; if (this.phaseT <= 0) { if (this.tide >= TIDES.length) { this.phase = 'won'; this.events.push({ type: 'won' }); } else this._nextTide(); } }

    // controls
    const p = this.player;
    if (p.state === 'alive') {
      if (this.auto) this._think(p, dt);
      else { p.ctrl.mx = this.input.mx; p.ctrl.my = this.input.my; p.ctrl.boost = this.input.boost; p.ctrl.sling = this.input.sling; }
      this.input.boost = false; this.input.sling = false;
    }
    for (const b of this.boats) if (b.kind === 'rival' && b.state === 'alive') this._think(b, dt);
    for (const b of this.boats) this._drive(b, dt);
    for (const l of this.logs) this._logDrag(l, dt);

    for (const b of this.boats) { b.px = b.x; b.py = b.y; b.pa = b.a; }
    for (const l of this.logs) { l.px = l.x; l.py = l.y; l.pa = l.a; }
    this.world.step(dt, 8, 3);
    this._read(dt);

    this._resolveHits();
    this._hooks();
    this._banks();
    this._deadheads(dt);
    this._sinking(dt);

    if (this.phase === 'fight') {
      if (p.state !== 'alive') { this.phase = 'lost'; this.events.push({ type: 'lost' }); }
      else if (this.rivals().length === 0 && !this.boats.some((b) => b.kind === 'rival' && b.state === 'sinking')) {
        this.phase = 'clear'; this.phaseT = 3.4;
        const bonus = 200 * this.tide; this.cash += bonus;
        const heal = Math.min(p.maxHp - p.hp, 15); p.hp += heal;
        this.events.push({ type: 'clear', n: this.tide, bonus, heal, last: this.tide >= TIDES.length });
      }
      this.trickle -= dt;
      if (this.trickle <= 0) { this.trickle = 5; if (this.freeLogs().length < TUNE.MIN_FREE && this.logs.length < TUNE.MAX_LOGS) this._spill(1); }
    }
  }

  _read(dt) {            // copy the bodies back out so the page never touches planck
    for (const b of this.boats) { if (b.state === 'sunk') { b.speed = 0; continue; } const q = b.body.getPosition(), v = b.body.getLinearVelocity(); b.x = q.x; b.y = q.y; b.a = b.body.getAngle(); b.vx = v.x; b.vy = v.y; b.speed = hyp(v.x, v.y); }
    for (const l of this.logs) { const q = l.body.getPosition(), v = l.body.getLinearVelocity(); l.x = q.x; l.y = q.y; l.a = l.body.getAngle(); l.vx = v.x; l.vy = v.y; l.speed = hyp(v.x, v.y); l.roll += l.speed * dt * 0.25; l.ownerT += dt; }
  }

  _coast(dt) {           // after the whistle: keep the water alive, nobody drives
    this.time += dt;
    for (const b of this.boats) { b.ctrl.mx = 0; b.ctrl.my = 0; b.ctrl.boost = false; b.ctrl.sling = false; this._drive(b, dt); }
    for (const l of this.logs) this._logDrag(l, dt);
    for (const b of this.boats) { b.px = b.x; b.py = b.y; b.pa = b.a; }
    for (const l of this.logs) { l.px = l.x; l.py = l.y; l.pa = l.a; }
    this.world.step(dt, 6, 2);
    this._read(dt);
    this.hits.length = 0;
    this._sinking(dt);
  }

  /* ----- boats ----- */
  _drive(b, dt) {
    if (b.boostCd > 0) b.boostCd -= dt; if (b.boostT > 0) b.boostT -= dt;
    if (b.stun > 0) b.stun -= dt; if (b.inv > 0) b.inv -= dt; if (b.hookCd > 0) b.hookCd -= dt; if (b.flash > 0) b.flash -= dt;
    if (b.state === 'sunk') { b.throttle = 0; return; }
    if (b.state !== 'alive') { b.throttle = 0; const v = b.body.getLinearVelocity(); b.body.setLinearVelocity({ x: v.x * 0.96, y: v.y * 0.96 }); b.body.setAngularVelocity(b.body.getAngularVelocity() * 0.96); return; }
    const body = b.body, c = b.c, m = body.getMass();
    const a = body.getAngle(), fx = Math.cos(a), fy = Math.sin(a);
    const v = body.getLinearVelocity(), vf = v.x * fx + v.y * fy, vr = -v.x * fy + v.y * fx;
    let mx = b.ctrl.mx, my = b.ctrl.my, mag = hyp(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; mag = 1; }
    if (mag < 0.12) mag = 0;
    // boost and sling are single presses
    if (b.ctrl.boost && b.boostCd <= 0) { b.boostT = TUNE.BOOST_T; b.boostCd = TUNE.BOOST_CD; this.events.push({ type: 'boost', id: b.id }); if (b === this.player) this.did.boost = true; }
    if (b.ctrl.sling) { if (b.tow) this._sling(b); else if (b === this.player) this.events.push({ type: 'honk', id: b.id }); }
    b.ctrl.boost = false; b.ctrl.sling = false;
    const stunned = b.stun > 0;
    let thr = mag * (stunned ? 0.45 : 1);
    if (b.boostT > 0) thr = Math.max(thr, 0.9);
    b.throttle = thr;
    let acc = c.accel * thr * (b.boostT > 0 ? TUNE.BOOST : 1);
    if (b.kind === 'rival') acc *= 0.93;                            // you are a hair quicker than anyone your size
    const Ff = acc - TUNE.CF * vf - TUNE.CF2 * vf * Math.abs(vf), Fr = -TUNE.CL * vr;
    body.applyForceToCenter({ x: m * (Ff * fx - Fr * fy), y: m * (Ff * fy + Fr * fx) }, true);
    // steering: turn the bow toward where the stick points; better with way on
    let wDes = 0;
    if (mag > 0) {
      const want = Math.atan2(my, mx), diff = wrap(want - a);
      const grip = 0.5 + 0.5 * Math.min(1, Math.abs(vf) / 6);
      wDes = clamp(diff * 5.5, -c.turn, c.turn) * grip;
    }
    const auth = stunned ? 0.18 : 1;
    body.applyTorque(body.getInertia() * 13 * (wDes - body.getAngularVelocity()) * auth, true);
  }

  _logDrag(l, dt) {
    if (l.gone) return;
    const body = l.body, m = body.getMass(), a = body.getAngle(), ax = Math.cos(a), ay = Math.sin(a);
    const v = body.getLinearVelocity(), va = v.x * ax + v.y * ay, vp = -v.x * ay + v.y * ax;
    const Fa = -TUNE.LOG_CA * va, Fp = -TUNE.LOG_CP * vp;
    // a slow current keeps free logs drifting toward the middle so the cove never goes dead
    let cx = 0, cy = 0;
    if (!l.towedBy) { const d = hyp(l.x, l.y); if (d > 98) { cx = (-l.x / d) * 0.5; cy = (-l.y / d) * 0.5; } }
    body.applyForceToCenter({ x: m * (Fa * ax - Fp * ay + cx), y: m * (Fa * ay + Fp * ax + cy) }, true);
  }

  _hook(b, l, end) {
    const joint = this.world.createJoint(new RopeJoint({ maxLength: TUNE.ROPE + (b.c.hl > 5 ? 3 : 0), localAnchorA: { x: -b.c.hl + 0.3, y: 0 }, localAnchorB: { x: end * (l.len / 2 - 0.2), y: 0 }, collideConnected: true }, b.body, l.body));
    b.tow = { log: l, joint, end }; l.towedBy = b; l.owner = b; l.ownerT = 0;
    this.events.push({ type: 'hook', id: b.id, log: l.id });
    if (b === this.player) this.did.hook = true; else if (hyp(b.x - this.player.x, b.y - this.player.y) < 60) this._bark(b, 'hook');
  }

  _unhook(b, why) {
    if (!b.tow) return null;
    const l = b.tow.log; this.world.destroyJoint(b.tow.joint); b.tow = null; l.towedBy = null; l.ownerT = 0; b.hookCd = TUNE.REHOOK;
    if (why) this.events.push({ type: why, id: b.id, log: l.id });
    return l;
  }

  _sling(b) {
    const l = this._unhook(b, null); if (!l) return;
    const v = l.body.getLinearVelocity(), s = hyp(v.x, v.y);
    // a sling adds a kick along the way the log is already going, so a good whip throws far
    if (s > 2) {
      let dx = v.x / s, dy = v.y / s; const k = Math.min(9, 3 + s * 0.38), sp = s + k;
      // a little help with the aim: if someone is nearly in line, the throw leans toward where they will be
      let best = null, bc = Math.cos(b.kind === 'player' ? 0.3 : 0.16);
      for (const o of this.boats) { if (o === b || o.state !== 'alive' || o.kind === b.kind) continue; const ox = o.x - l.x, oy = o.y - l.y, od = hyp(ox, oy); if (od > 70 || od < 4) continue; const t = od / sp, px = ox + o.vx * t * 0.8, py = oy + o.vy * t * 0.8, pd = hyp(px, py), c = (px * dx + py * dy) / pd; if (c > bc) { bc = c; best = [px / pd, py / pd]; } }
      if (best) { dx = best[0]; dy = best[1]; }
      l.body.setLinearVelocity({ x: dx * sp, y: dy * sp }); l.body.setAngularVelocity(l.body.getAngularVelocity() * 0.4);
    }
    this.events.push({ type: 'sling', id: b.id, log: l.id, speed: s });
    if (b === this.player) this.did.sling = true; else this._bark(b, 'sling');
  }

  _hooks() {
    for (const b of this.boats) {
      if (b.state !== 'alive' || b.tow || b.hookCd > 0) continue;
      if (b.ai && b.ai.noHook > 0) continue;
      const sx = b.x - Math.cos(b.a) * (b.c.hl - 0.3), sy = b.y - Math.sin(b.a) * (b.c.hl - 0.3);
      let best = null, bd = TUNE.HOOK, bend = 1;
      for (const l of this.logs) {
        if (l.towedBy || l.gone) continue;
        if (l.speed > 6 && l.owner !== b) continue;                                 // nobody catches a log in flight
        const ex = Math.cos(l.a) * (l.len / 2), ey = Math.sin(l.a) * (l.len / 2);
        const d1 = hyp(l.x + ex - sx, l.y + ey - sy), d2 = hyp(l.x - ex - sx, l.y - ey - sy);
        if (d1 < bd) { bd = d1; best = l; bend = 1; }
        if (d2 < bd) { bd = d2; best = l; bend = -1; }
      }
      if (best) this._hook(b, best, bend);
    }
  }

  _banks() {
    for (const l of this.logs) {
      if (l.gone) continue;
      const own = l.towedBy || (l.ownerT < 6 ? l.owner : null);
      if (!own || own.state !== 'alive') continue;
      const z = own.kind === 'player' ? MAP.home : MAP.poach;
      if (hyp(l.x - z.x, l.y - z.y) > z.r - 2) continue;
      if (l.towedBy) this._unhook(l.towedBy, null);
      l.gone = true; this.world.destroyBody(l.body);
      own.hauled++;
      if (own.kind === 'player') {
        const heal = Math.min(own.maxHp - own.hp, TUNE.HEAL); own.hp += heal; this.cash += 100; this.banked++; this.raft++; this.did.bank = true;
        this.events.push({ type: 'bank', id: own.id, x: l.x, y: l.y, heal, cash: 100, mine: true });
      } else {
        own.hp = Math.min(own.maxHp, own.hp + TUNE.RIVAL_HEAL); this.poachRaft++;
        this.events.push({ type: 'bank', id: own.id, x: l.x, y: l.y, heal: TUNE.RIVAL_HEAL, cash: 0, mine: false });
        this._bark(own, 'bank');
      }
    }
    if (this.logs.some((l) => l.gone)) this.logs = this.logs.filter((l) => !l.gone);
  }

  _deadheads(dt) {
    for (const d of this.deads) {
      if (!d.live) { d.t -= dt; if (d.t <= 0) { d.live = true; } continue; }
      for (const b of this.boats) {
        if (b.state !== 'alive' || b.speed < 6) continue;
        if (hyp(b.x - d.x, b.y - d.y) > d.r + b.c.hw + 0.5) continue;
        d.live = false; d.t = 14 + this.rand() * 8;
        const v = b.body.getLinearVelocity(); b.body.setLinearVelocity({ x: v.x * 0.45, y: v.y * 0.45 });
        b.body.applyAngularImpulse(b.body.getInertia() * (this.rand() < 0.5 ? -2.4 : 2.4), true);
        this._damage(b, TUNE.DEAD_DMG, null, 'dead', d.x, d.y);
        break;
      }
    }
  }

  /* ----- collisions ----- */
  _contact(c) {
    const fa = c.getFixtureA(), fb = c.getFixtureB(), A = fa.getBody(), B = fb.getBody();
    const ua = A.getUserData(), ub = B.getUserData(); if (!ua || !ub) return;
    const wm = c.getWorldManifold(null); if (!wm || !wm.pointCount) return;
    const pt = wm.points[0], n = wm.normal;
    const va = A.getLinearVelocityFromWorldPoint(pt), vb = B.getLinearVelocityFromWorldPoint(pt);
    const closing = (va.x - vb.x) * n.x + (va.y - vb.y) * n.y;       // speed A is driving into B
    if (closing < 1.5) return;
    const la = A.getLinearVelocity(), lb = B.getLinearVelocity();        // speeds going in, before the bounce
    this.hits.push({ ua, ub, A, B, x: pt.x, y: pt.y, nx: n.x, ny: n.y, closing, sa: hyp(la.x, la.y), sb: hyp(lb.x, lb.y) });
  }

  _resolveHits() {
    for (const h of this.hits) {
      const ka = h.ua.kind, kb = h.ub.kind;
      if (ka === 'log' && kb === 'boat') this._logHitsBoat(h.ua.ref, h.ub.ref, h, h.sa);
      else if (ka === 'boat' && kb === 'log') this._logHitsBoat(h.ub.ref, h.ua.ref, h, h.sb);
      else if (ka === 'boat' && kb === 'boat') this._boatHitsBoat(h.ua.ref, h.ub.ref, h);
      else if (ka === 'boat' || kb === 'boat') { const b = ka === 'boat' ? h.ua.ref : h.ub.ref; this._boatHitsWall(b, h); }
      else if (ka === 'log' && kb === 'log') { if (h.closing > 5) this.events.push({ type: 'knock', x: h.x, y: h.y, power: Math.min(1, h.closing / 20), wood: true }); }
      else if (h.closing > 5) this.events.push({ type: 'knock', x: h.x, y: h.y, power: Math.min(1, h.closing / 22), wood: ka === 'log' || kb === 'log' });
    }
    this.hits.length = 0;
  }

  _logHitsBoat(l, b, h, logSpeed) {
    if (b.state !== 'alive' || l.gone) return;
    const owner = l.towedBy || (l.ownerT < 5 ? l.owner : null);
    if (owner === b) return;                                     // your own log never hurts you
    if (h.closing < TUNE.LOG_MIN) { if (h.closing > 2.5) this.events.push({ type: 'knock', x: h.x, y: h.y, power: 0.2, wood: true }); return; }
    // a drifting log you drive into yourself is a bump, not a weapon
    const logDriven = logSpeed > 5 || !!l.towedBy;
    if (!logDriven || (l.hitId === b.id && this.time - l.hitT < 1.1)) { this.events.push({ type: 'knock', x: h.x, y: h.y, power: Math.min(0.6, h.closing / 24), wood: true }); return; }
    let dmg = (h.closing - TUNE.LOG_MIN) * TUNE.LOG_DMG * (0.8 + l.len / 50);
    if (!owner) dmg *= 0.6;
    l.hitId = b.id; l.hitT = this.time;
    this._damage(b, dmg, owner, 'log', h.x, h.y);
  }

  _boatHitsBoat(a, b, h) {
    if (a.state !== 'alive' || b.state !== 'alive') return;
    const bow = (boat) => { const lp = boat.body.getLocalPoint({ x: h.x, y: h.y }); const f = boat.body.getLocalVector(boat.body.getLinearVelocity()); return lp.x > boat.c.hl * 0.45 && f.x > 4; };
    const ab = bow(a), bb = bow(b), over = Math.max(0, h.closing - TUNE.RAM_MIN);
    if (over <= 0) { this.events.push({ type: 'knock', x: h.x, y: h.y, power: 0.25, wood: false }); return; }
    const base = over * TUNE.RAM_DMG;
    if (ab && !bb) { this._damage(b, base * a.c.ram * (a.boostT > 0 ? 1.15 : 1), a, 'ram', h.x, h.y); this._damage(a, base * 0.28 * b.c.ram, b, 'recoil', h.x, h.y); }
    else if (bb && !ab) { this._damage(a, base * b.c.ram * (b.boostT > 0 ? 1.15 : 1), b, 'ram', h.x, h.y); this._damage(b, base * 0.28 * a.c.ram, a, 'recoil', h.x, h.y); }
    else { this._damage(a, base * 0.6 * b.c.ram, b, 'ram', h.x, h.y); this._damage(b, base * 0.6 * a.c.ram, a, 'ram', h.x, h.y); }
  }

  _boatHitsWall(b, h) {
    if (b.state !== 'alive') return;
    if (h.closing < TUNE.ROCK_MIN) { if (h.closing > 4) this.events.push({ type: 'knock', x: h.x, y: h.y, power: 0.2, wood: false }); return; }
    this._damage(b, (h.closing - TUNE.ROCK_MIN) * TUNE.ROCK_DMG + 2, null, 'rock', h.x, h.y);
  }

  _damage(b, dmg, by, how, x, y) {
    if (b.state !== 'alive' || b.inv > 0 || dmg < 1) return;
    if (by && by.kind === 'rival' && b.kind === 'rival') dmg *= 0.5;           // rivals barely dent each other
    if (by && by.kind === 'rival' && b.kind === 'player') dmg *= TUNE.RIVAL_HIT * this.easy * (this.tide <= 1 ? 0.7 : 1);
    if (how === 'recoil') dmg = Math.min(dmg, 14);
    dmg = Math.min(dmg, how === 'log' ? 62 : 48);
    // no one-shot deaths: from a full hull it always takes you four hits or more to go down
    if (b.kind === 'player') dmg = Math.min(dmg, by && by.who === 'wick' ? 34 : how === 'log' ? 30 : 26);
    dmg = Math.round(dmg);
    if (dmg < 1) return;
    b.hp -= dmg; b.inv = b.kind === 'player' ? TUNE.MERCY : TUNE.INV; b.flash = 0.28;
    if (dmg >= 12) b.stun = TUNE.STUN;
    if (by) b.lastHitBy = by;
    const power = Math.min(1.5, dmg / 36);
    this.events.push({ type: 'hit', id: b.id, by: by ? by.id : 0, how, dmg, x, y, power, mine: !!by && by.kind === 'player', onMe: b.kind === 'player' });
    if (by && by.kind === 'player' && how === 'log') { this.did.whip = true; this.cash += 25; if (dmg > this.bestHit) this.bestHit = dmg; }
    if (by && by.kind === 'player' && how === 'ram') this.cash += 15;
    if (b.ai) { b.ai.provoked = 8; if (by) b.ai.grudge = by; }
    if (b.tow && dmg >= TUNE.SNAP && how !== 'recoil') { this._unhook(b, 'snap'); }
    if (b.kind === 'rival' && how !== 'recoil') this._bark(b, 'ouch');
    if (by && by.kind === 'rival' && b.kind === 'player' && how !== 'recoil') this._bark(by, 'hit');
    if (b.hp <= 0) this._sink(b, by);
  }

  _sink(b, by) {
    b.hp = 0; b.state = 'sinking'; b.sinkT = 2.6;
    if (b.tow) this._unhook(b, null);
    for (let f = b.body.getFixtureList(); f; f = f.getNext()) f.setSensor(true);
    if (b.kind === 'rival') {
      this.sunk++;
      const mine = !by || by.kind === 'player';
      const cash = mine ? 250 * this.tide : 0; this.cash += cash;
      this.events.push({ type: 'sink', id: b.id, by: by ? by.id : 0, x: b.x, y: b.y, cash, name: b.name, boss: b.who === 'wick', mine });
      this._bark(b, 'sink', true);
    } else this.events.push({ type: 'sink', id: b.id, by: by ? by.id : 0, x: b.x, y: b.y, cash: 0, name: b.name, me: true, killer: by ? by.name : '' });
  }

  _sinking(dt) {
    let gone = false;
    for (const b of this.boats) {
      if (b.state !== 'sinking') continue;
      b.sinkT -= dt;
      if (b.sinkT <= 0) { b.state = 'sunk'; this.world.destroyBody(b.body); gone = true; this.floaters.push({ id: b.id, x: b.x, y: b.y, t: 0, color: b.color, me: b.kind === 'player' }); this.events.push({ type: 'gone', id: b.id, x: b.x, y: b.y }); }
    }
    if (gone) this.boats = this.boats.filter((b) => b.state !== 'sunk' || b.kind === 'player');
    for (const f of this.floaters) f.t += dt;
    if (this.floaters.length > 6) this.floaters.shift();
  }

  /* ----- rival brains (and the stand-in that drives your boat on the title screen and in tests) ----- */
  _target(b) {
    if (b.kind === 'rival') { const g = b.ai.grudge; if (g && g.state === 'alive' && g.kind === 'player') return g; return this.player.state === 'alive' ? this.player : null; }
    let best = null, bd = 1e9;
    for (const r of this.boats) { if (r.kind !== 'rival' || r.state !== 'alive') continue; const d = hyp(r.x - b.x, r.y - b.y); if (d < bd) { bd = d; best = r; } }
    return best;
  }

  _nearLog(b, maxD) {
    let best = null, bd = maxD || 1e9;
    for (const l of this.logs) {
      if (l.towedBy || l.gone) continue;
      if (b.kind === 'rival' && hyp(l.x - MAP.home.x, l.y - MAP.home.y) < MAP.home.r + 6) continue;
      if (l.speed > 9) continue;
      let taken = false; for (const o of this.boats) if (o !== b && o.ai && o.ai.log === l && o.state === 'alive') { taken = true; break; }
      if (taken) continue;
      const d = hyp(l.x - b.x, l.y - b.y); if (d < bd) { bd = d; best = l; }
    }
    return best;
  }

  _steer(b, tx, ty, thr) {
    // go around islands and rocks instead of through them
    const dx = tx - b.x, dy = ty - b.y, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d;
    let bx = tx, by = ty, block = 1e9;
    const look = Math.min(d, 46);
    const test = (it, pad) => {
      const ox = it.x - b.x, oy = it.y - b.y, t = ox * ux + oy * uy; if (t < 0 || t > look + it.r) return;
      const px = ox - ux * t, py = oy - uy * t, off = hyp(px, py), need = it.r + pad; if (off > need || t > block) return;
      block = t; const side = (ux * oy - uy * ox) > 0 ? -1 : 1;       // pass on the side we are already on
      bx = it.x + (-uy * side) * (need + 5); by = it.y + (ux * side) * (need + 5);
    };
    for (const it of MAP.islands) test(it, b.c.hl + 5);
    for (const it of MAP.rocks) test(it, b.c.hl + 3);
    for (const dd of this.deads) if (dd.live && b.ai && b.ai.skill > 0.45) test(dd, 3.5);
    // stay off the shore
    const r = hyp(bx, by); if (r > MAP.R - 12) { bx *= (MAP.R - 12) / r; by *= (MAP.R - 12) / r; }
    const pr = hyp(b.x, b.y); let ex = bx - b.x, ey = by - b.y; const ed = hyp(ex, ey) || 1; ex /= ed; ey /= ed;
    if (pr > MAP.R - 16) { ex -= (b.x / pr) * 0.9; ey -= (b.y / pr) * 0.9; }
    // do not bunch up with the other rivals
    for (const o of this.boats) { if (o === b || o.state !== 'alive' || o.kind !== b.kind) continue; const sx = b.x - o.x, sy = b.y - o.y, sd = hyp(sx, sy); if (sd < 11 && sd > 0.1) { ex += (sx / sd) * 0.7; ey += (sy / sd) * 0.7; } }
    const em = hyp(ex, ey) || 1;
    b.ctrl.mx = (ex / em) * thr; b.ctrl.my = (ey / em) * thr;
  }

  _think(b, dt) {
    const ai = b.ai; ai.t -= dt; ai.clock += dt; if (ai.provoked > 0) ai.provoked -= dt; if (ai.noHook > 0) ai.noHook -= dt;
    if (ai.parked) { b.ctrl.mx = 0; b.ctrl.my = 0; return; }           // tests park a boat to hit it
    if (ai.delay > 0) { ai.delay -= dt; this._steer(b, 0, 0, 0.6); return; }
    const T = this._target(b);
    // stuck against something: back the bow off for a moment
    if (b.speed < 1.6 && b.throttle > 0.5) { ai.stuck += dt; if (ai.stuck > 1.1) { ai.stuck = 0; ai.mode = 'unstick'; ai.t = 0.9; ai.side = this.rand() < 0.5 ? -1 : 1; } } else ai.stuck = 0;
    if (ai.mode === 'unstick') { const a = b.a + ai.side * 2.1; b.ctrl.mx = Math.cos(a); b.ctrl.my = Math.sin(a); if (ai.t <= 0) ai.mode = 'idle'; return; }
    const role = ai.role, hurt = b.hp < b.maxHp * (role === 'ace' ? 0.55 : 0.34), free = this._nearLog(b);
    if (!T) {              // nobody to fight: the stand-in stocks up and patches the hull between tides
      if (role === 'ace' && b.tow && b.hp < b.maxHp) { this._steer(b, MAP.home.x, MAP.home.y, 1); return; }
      if (role === 'ace' && !b.tow && free) { this._steer(b, free.x + Math.cos(free.a) * free.len * 0.7, free.y + Math.sin(free.a) * free.len * 0.7, 0.9); return; }
      this._steer(b, 0, 30, b.speed > 6 ? 0 : 0.35); ai.mode = 'idle'; return;
    }
    const dT = hyp(T.x - b.x, T.y - b.y);
    if (role === 'ace') {
      for (const r of this.boats) {
        if (r.kind !== 'rival' || r.state !== 'alive' || r.ai.mode !== 'ram' || (r.ai.phase !== 1 && r.ai.phase !== 2)) continue;
        const rx = b.x - r.x, ry = b.y - r.y, rd = hyp(rx, ry); if (rd > 42) continue;
        const hx = Math.cos(r.a), hy = Math.sin(r.a); if ((rx * hx + ry * hy) / (rd || 1) < 0.5) continue;
        const side = (hx * ry - hy * rx) > 0 ? 1 : -1;               // step off the line, to the side we are already on
        b.ctrl.mx = -hy * side; b.ctrl.my = hx * side; if (r.ai.phase === 2 && rd < 24) b.ctrl.boost = true;
        return;
      }
    }

    // pick what to do when the last thing finished
    if (ai.mode === 'idle' || (ai.mode === 'seek' && (b.tow || !ai.log || ai.log.towedBy || ai.log.gone)) || (ai.mode === 'haul' && !b.tow)) {
      ai.log = null;
      const wantsLog = role === 'lugger' || role === 'whipper' || role === 'ace' || (role === 'boss' && ai.turn % 2 === 0);
      if (b.tow) {
        if (hurt && role !== 'boss') { ai.mode = 'haul'; if (b.kind === 'rival') this._bark(b, 'flee'); }
        else { ai.mode = 'whip'; ai.phase = 0; ai.side = this.rand() < 0.5 ? -1 : 1; ai.throw = this.rand() < (role === 'ace' ? 0.6 : ai.skill - 0.1); }
      } else if (free && (wantsLog || hurt) && hyp(free.x - b.x, free.y - b.y) < (role === 'rammer' ? 45 : 140)) { ai.mode = 'seek'; ai.log = free; }
      else if (role === 'lugger' && ai.skill < 0.4 && this.tide <= 1) { ai.mode = 'wander'; ai.t = 1.5; }   // Gus without a log just putters
      else { ai.mode = 'ram'; ai.phase = 0; }
      ai.turn++;
    }

    if (ai.mode === 'wander') { this._steer(b, T.x * 0.5, T.y * 0.5 - 10, 0.6); if (ai.t <= 0) ai.mode = 'idle'; return; }

    if (ai.mode === 'seek') {
      const l = ai.log, ex = Math.cos(l.a) * (l.len / 2), ey = Math.sin(l.a) * (l.len / 2);
      // run past the nearer end so the stern hook swings by it
      const e1 = hyp(l.x + ex - b.x, l.y + ey - b.y) < hyp(l.x - ex - b.x, l.y - ey - b.y) ? 1 : -1;
      const tx = l.x + ex * e1 * 1.25, ty = l.y + ey * e1 * 1.25, d = hyp(tx - b.x, ty - b.y);
      this._steer(b, tx + ((tx - b.x) / (d || 1)) * 6, ty + ((ty - b.y) / (d || 1)) * 6, d < 14 ? 0.7 : 1);
      if (role === 'rammer' && !hurt && dT < 30) { ai.mode = 'ram'; ai.phase = 0; }     // forget the log, you are right there
      return;
    }

    if (ai.mode === 'haul') {
      const z = b.kind === 'player' ? MAP.home : MAP.poach;
      this._steer(b, z.x, z.y, 1);
      return;
    }

    /* the log attack, the same move you make: charge straight at them, then swerve. The log keeps going.
       Good skippers let go of it in the swerve, which turns the swing into a throw. */
    if (ai.mode === 'whip') {
      if (!b.tow) { ai.mode = 'idle'; return; }
      const l = b.tow.log, lead = Math.min(0.7, dT / 40) * ai.skill, tx = T.x + T.vx * lead, ty = T.y + T.vy * lead;
      const d = hyp(tx - b.x, ty - b.y) || 1, ux = (tx - b.x) / d, uy = (ty - b.y) / d;
      if (ai.phase === 0) {
        this._steer(b, tx, ty, 1);
        const lined = Math.abs(wrap(Math.atan2(uy, ux) - b.a)) < 0.3, trailing = ((b.x - l.x) * ux + (b.y - l.y) * uy) > l.len * 0.4;
        // throwers swerve early and let go; everyone else buzzes you and swerves at the last second
        if (d < (ai.throw ? 24 : 13.5) && d > 7 && lined && trailing && b.speed > 8) {
          ai.phase = 1; ai.t = 0.75; ai.hx = -uy * ai.side; ai.hy = ux * ai.side; ai.ux = ux; ai.uy = uy;
          this.events.push({ type: 'wind', id: b.id, t: 0.5, log: true });
          if (b.kind === 'rival' && ai.throw) this._bark(b, 'sling');
        }
        if (d < 7) { ai.phase = 2; ai.t = 1.2; }                       // overran them: go around again
      } else if (ai.phase === 1) {
        b.ctrl.mx = ai.hx + ai.ux * 0.25; b.ctrl.my = ai.hy + ai.uy * 0.25;
        if (ai.throw && ai.t < 0.5) { b.ctrl.sling = true; ai.throw = false; ai.noHook = 0.8; }
        if (ai.t <= 0) { ai.phase = 2; ai.t = 0.8 + (1 - ai.skill) * 1.6; }
      } else {
        this._steer(b, b.x + Math.cos(b.a) * 30, b.y + Math.sin(b.a) * 30, 0.85);
        if (ai.t <= 0) { ai.phase = 0; ai.side = -ai.side; ai.mode = 'idle'; }
      }
      return;
    }

    // ram: line up, rev (the warning), charge in a straight line, then peel away
    if (ai.mode === 'ram') {
      const slow = role === 'boss' ? 1.0 : 0.6;
      if (ai.phase === 0) {
        const lead = Math.min(0.9, dT / 26), tx = T.x + T.vx * lead * ai.skill, ty = T.y + T.vy * lead * ai.skill;
        this._steer(b, tx, ty, 1);
        const want = Math.atan2(ty - b.y, tx - b.x), off = Math.abs(wrap(want - b.a));
        if (dT < 38 && dT > 9 && off < 0.42 && b.boostCd <= 0.2) { ai.phase = 1; ai.t = slow + (1 - ai.skill) * 0.25; b.wind = ai.t; this.events.push({ type: 'wind', id: b.id, t: ai.t }); this._bark(b, role === 'boss' ? 'boss' : 'wind'); }
        if (hurt && free && role !== 'boss' && role !== 'ace') ai.mode = 'idle';
      } else if (ai.phase === 1) {
        const tx = T.x + T.vx * 0.45 * ai.skill, ty = T.y + T.vy * 0.45 * ai.skill, d = hyp(tx - b.x, ty - b.y) || 1;
        b.ctrl.mx = ((tx - b.x) / d) * 0.28; b.ctrl.my = ((ty - b.y) / d) * 0.28; b.wind = ai.t;
        if (ai.t <= 0) { ai.phase = 2; ai.t = 1.25; ai.hx = (tx - b.x) / d; ai.hy = (ty - b.y) / d; b.ctrl.boost = true; b.wind = 0; }
      } else if (ai.phase === 2) {
        b.ctrl.mx = ai.hx; b.ctrl.my = ai.hy;                    // committed: no steering, so a sidestep works
        if (ai.t <= 0) { ai.phase = 3; ai.t = 1.1 + (1 - ai.skill) * 1.5; ai.side = this.rand() < 0.5 ? -1 : 1; }
      } else {
        const a = Math.atan2(ai.hy, ai.hx) + ai.side * 1.0; this._steer(b, b.x + Math.cos(a) * 40, b.y + Math.sin(a) * 40, 0.75);
        if (ai.t <= 0) { ai.phase = 0; ai.mode = 'idle'; }
      }
    }
  }
}

function makeAi(role, tier) {
  const skill = clamp(({ lugger: 0.3, rammer: 0.55, whipper: 0.65, boss: 0.7, ace: 0.8 }[role] || 0.5) + tier * 0.15, 0, 0.95);
  return { role, skill, mode: 'idle', phase: 0, t: 0, clock: 0, delay: 0, log: null, side: 1, turn: 0, throw: false, provoked: 0, grudge: null, stuck: 0, slingCd: 0, noHook: 0, hx: 0, hy: 0, ux: 0, uy: 0 };
}
