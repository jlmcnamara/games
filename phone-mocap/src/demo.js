// A built-in move so Pip can be tested with no camera and no video file.
// Landmarks are in stage space (hips at the origin, +Y up, +X character-left, +Z toward the camera).

import { solveStagePoints } from './solver.js';
import { samplesToClip, CLIP_FPS } from './clip.js';

export const DEMO_DURATION = 6;

const STAND = { armL: 0.08, armR: 0.08, bendL: 0.2, bendR: 0.2, wave: 0, spread: 0.05, knee: 0.08, jump: 0 };
const JACK = { armL: 1, armR: 1, bendL: 0.06, bendR: 0.06, wave: 0, spread: 0.3, knee: 0.12, jump: 0 };
const WAVE = { armL: 0.8, armR: 0.1, bendL: 0.9, bendR: 0.2, wave: 0, spread: 0.05, knee: 0.08, jump: 0 };
const SQUAT = { armL: 0.4, armR: 0.4, bendL: 0.5, bendR: 0.5, wave: 0, spread: 0.16, knee: 1, jump: 0 };
const CROUCH = { armL: 0.7, armR: 0.7, bendL: 0.28, bendR: 0.28, wave: 0, spread: 0.1, knee: 0.5, jump: 0.02 };
const AIR = { armL: 0.95, armR: 0.95, bendL: 0.12, bendR: 0.12, wave: 0, spread: 0.14, knee: 0.14, jump: 0.5 };

const KEYS = [
  [0, STAND],
  [0.4, STAND],
  [1.15, JACK],
  [1.7, JACK],
  [2.25, STAND],
  [2.7, WAVE],
  [3.9, WAVE],
  [4.3, STAND],
  [4.75, SQUAT],
  [5.15, SQUAT],
  [5.4, CROUCH],
  [5.72, AIR],
  [6, STAND]
];

function smooth(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function lerpParams(a, b, t) {
  const out = {};
  for (const key of Object.keys(a)) out[key] = a[key] + (b[key] - a[key]) * t;
  return out;
}

export function paramsAt(time) {
  const t = Math.min(DEMO_DURATION, Math.max(0, time));
  let i = 0;
  while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const [t0, a] = KEYS[i];
  const [t1, b] = KEYS[i + 1];
  const u = smooth((t - t0) / Math.max(1e-4, t1 - t0));
  const p = lerpParams(a, b, u);
  if (t > 2.8 && t < 3.85) {
    const envIn = smooth((t - 2.8) / 0.18);
    const envOut = 1 - smooth((t - 3.55) / 0.3);
    p.wave = Math.sin((t - 2.8) * 14) * envIn * envOut;
  }
  return p;
}

function norm(v) {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function scale(a, s) {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

function mix(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t
  };
}

export function poseFromParams(p) {
  const pts = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  const torso = 0.52;
  const lHip = { x: 0.12, y: 0, z: 0 };
  const rHip = { x: -0.12, y: 0, z: 0 };
  const lSho = { x: 0.22, y: torso, z: 0 };
  const rSho = { x: -0.22, y: torso, z: 0 };

  function arm(side, raise, bend, wave) {
    const elev = raise * Math.PI;
    const dir = norm({
      x: Math.sin(elev) * side * 0.98,
      y: -Math.cos(elev),
      z: 0.06
    });
    const shoulder = side > 0 ? lSho : rSho;
    const elbow = add(shoulder, scale(dir, 0.3));
    const bendTarget = norm({
      x: dir.x * 0.2 + side * wave * 0.9,
      y: dir.y * 0.1,
      z: 0.45 + bend
    });
    const fore = norm(mix(dir, bendTarget, Math.min(1, 0.12 + bend * 0.78)));
    const wrist = add(elbow, scale(fore, 0.26));
    const hand = add(wrist, scale(fore, 0.1));
    return { elbow, wrist, hand };
  }

  function leg(side, spread, knee) {
    const hip = side > 0 ? lHip : rHip;
    const kneePt = {
      x: hip.x + side * (0.03 + spread * 0.55),
      y: -0.42 + knee * 0.2,
      z: 0.02 + knee * 0.34
    };
    const ankle = {
      x: hip.x + side * (0.04 + spread),
      y: -0.8 + knee * 0.38,
      z: 0.03 + knee * 0.02
    };
    const foot = { x: ankle.x, y: ankle.y - 0.02, z: ankle.z + 0.16 };
    return { knee: kneePt, ankle, foot };
  }

  const L = arm(1, p.armL, p.bendL, p.wave);
  const R = arm(-1, p.armR, p.bendR, 0);
  const LL = leg(1, p.spread, p.knee);
  const RR = leg(-1, p.spread, p.knee);
  const put = (index, point) => {
    pts[index] = { x: point.x, y: point.y, z: point.z, visibility: 1 };
  };

  put(0, { x: 0, y: torso + 0.24, z: 0.1 });
  put(11, lSho);
  put(12, rSho);
  put(13, L.elbow);
  put(14, R.elbow);
  put(15, L.wrist);
  put(16, R.wrist);
  put(17, L.hand);
  put(19, L.hand);
  put(18, R.hand);
  put(20, R.hand);
  put(23, lHip);
  put(24, rHip);
  put(25, LL.knee);
  put(26, RR.knee);
  put(27, LL.ankle);
  put(28, RR.ankle);
  put(31, LL.foot);
  put(32, RR.foot);
  return pts;
}

export function demoPose(time) {
  const params = paramsAt(time);
  return {
    points: poseFromParams(params),
    jump: params.jump,
    rootX: 0,
    rootZ: 0
  };
}

export function bakeDemoSamples() {
  const samples = [];
  const steps = Math.round(DEMO_DURATION * CLIP_FPS);
  for (let i = 0; i <= steps; i++) {
    const t = i / CLIP_FPS;
    const pose = demoPose(t);
    const solved = solveStagePoints(pose.points, {
      jump: pose.jump,
      rootX: pose.rootX,
      rootZ: pose.rootZ
    });
    samples.push({ t, local: solved.local, hips: solved.hipsPosition });
  }
  return samples;
}

export function bakeDemoClip() {
  return samplesToClip(bakeDemoSamples(), 'PipMove');
}
