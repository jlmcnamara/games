// Turns 33 stage-space landmarks into Pip's local bone quaternions.
// Stage space: origin at the hips, +Y up, +X character-left, +Z toward the camera.
// MediaPipe world landmarks use a different axis set. mediapipeToStage converts them.

import * as THREE from '../vendor/three/build/three.module.js';
import { BONES, BONE_ORDER, SOLE_LOCAL } from './rig.js';

export const LM = {
  NOSE: 0,
  L_SHOULDER: 11,
  R_SHOULDER: 12,
  L_ELBOW: 13,
  R_ELBOW: 14,
  L_WRIST: 15,
  R_WRIST: 16,
  L_PINKY: 17,
  R_PINKY: 18,
  L_INDEX: 19,
  R_INDEX: 20,
  L_HIP: 23,
  R_HIP: 24,
  L_KNEE: 25,
  R_KNEE: 26,
  L_ANKLE: 27,
  R_ANKLE: 28,
  L_FOOT: 31,
  R_FOOT: 32
};

const BONE_LANDMARKS = {
  Hips: [LM.L_HIP, LM.R_HIP],
  Spine: [LM.L_SHOULDER, LM.R_SHOULDER, LM.L_HIP, LM.R_HIP],
  Chest: [LM.L_SHOULDER, LM.R_SHOULDER, LM.L_HIP, LM.R_HIP],
  Neck: [LM.NOSE, LM.L_SHOULDER, LM.R_SHOULDER],
  Head: [LM.NOSE, LM.L_SHOULDER, LM.R_SHOULDER],
  UpperArmL: [LM.L_SHOULDER, LM.L_ELBOW],
  LowerArmL: [LM.L_ELBOW, LM.L_WRIST],
  HandL: [LM.L_WRIST, LM.L_INDEX],
  UpperArmR: [LM.R_SHOULDER, LM.R_ELBOW],
  LowerArmR: [LM.R_ELBOW, LM.R_WRIST],
  HandR: [LM.R_WRIST, LM.R_INDEX],
  UpperLegL: [LM.L_HIP, LM.L_KNEE],
  LowerLegL: [LM.L_KNEE, LM.L_ANKLE],
  FootL: [LM.L_ANKLE, LM.L_FOOT],
  UpperLegR: [LM.R_HIP, LM.R_KNEE],
  LowerLegR: [LM.R_KNEE, LM.R_ANKLE],
  FootR: [LM.R_ANKLE, LM.R_FOOT]
};

const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _a = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _fwd = new THREE.Vector3(0, 0, 1);
const _matrix = new THREE.Matrix4();

function dirBetween(from, to, fallback) {
  if (!from || !to) return fallback.clone();
  _a.set(to.x - from.x, to.y - from.y, to.z - from.z);
  if (_a.lengthSq() < 1e-8) return fallback.clone();
  return _a.clone().normalize();
}

function quatFromBasis(x, y, z) {
  _matrix.makeBasis(x, y, z);
  return new THREE.Quaternion().setFromRotationMatrix(_matrix);
}

// Aims the bone's local +Y along dir. twistHint is pushed toward local +Z.
function quatFromY(dir, twistHint) {
  _y.copy(dir);
  if (_y.lengthSq() < 1e-8) _y.copy(_up);
  _y.normalize();
  _z.copy(twistHint);
  _z.addScaledVector(_y, -_z.dot(_y));
  if (_z.lengthSq() < 1e-8) {
    const alt = Math.abs(_y.y) > 0.85 ? _fwd : _up;
    _z.crossVectors(_y, alt);
  }
  _z.normalize();
  _x.crossVectors(_y, _z).normalize();
  _z.crossVectors(_x, _y).normalize();
  return quatFromBasis(_x.clone(), _y.clone(), _z.clone());
}

// Aims local +Z along forward and local +Y mostly along upHint.
function quatLook(forward, upHint) {
  _z.copy(forward);
  if (_z.lengthSq() < 1e-8) _z.copy(_fwd);
  _z.normalize();
  _x.crossVectors(upHint, _z);
  if (_x.lengthSq() < 1e-8) {
    const alt = Math.abs(_z.y) < 0.9 ? _up : new THREE.Vector3(1, 0, 0);
    _x.crossVectors(alt, _z);
  }
  _x.normalize();
  _y.crossVectors(_z, _x).normalize();
  _x.crossVectors(_y, _z).normalize();
  return quatFromBasis(_x.clone(), _y.clone(), _z.clone());
}

function midpoint(a, b) {
  return {
    x: (a.x + b.x) * 0.5,
    y: (a.y + b.y) * 0.5,
    z: (a.z + b.z) * 0.5
  };
}

export function mediapipeToStage(world, normalized, mirror) {
  const pts = new Array(world.length);
  for (let i = 0; i < world.length; i++) {
    const lm = world[i];
    const vis = normalized && normalized[i] && normalized[i].visibility != null
      ? normalized[i].visibility
      : (lm.visibility != null ? lm.visibility : 1);
    pts[i] = {
      x: (mirror ? -1 : 1) * lm.x,
      y: -lm.y,
      z: -lm.z,
      visibility: vis
    };
  }
  return pts;
}

export function boneConfidence(name, points) {
  if (!points) return 1;
  const ids = BONE_LANDMARKS[name] || [];
  let min = 1;
  for (const id of ids) {
    const v = points[id] && points[id].visibility;
    if (v == null) continue;
    if (v < min) min = v;
  }
  return min;
}

export function worldQuaternions(local) {
  const out = {};
  function rec(name) {
    if (out[name]) return out[name];
    const parent = BONES[name].parent;
    const q = local[name];
    out[name] = parent ? rec(parent).clone().multiply(q) : q.clone();
    return out[name];
  }
  for (const name of BONE_ORDER) rec(name);
  return out;
}

export function boneAxis(local, name, axis) {
  const world = worldQuaternions(local);
  return axis.clone().applyQuaternion(world[name]);
}

export function boneAim(local, name) {
  return boneAxis(local, name, new THREE.Vector3(0, 1, 0));
}

function positionsAt(local, hipsPosition) {
  const worldQ = worldQuaternions(local);
  const worldP = {};
  function pos(name) {
    if (worldP[name]) return worldP[name];
    const parent = BONES[name].parent;
    if (!parent) {
      worldP[name] = hipsPosition.clone();
      return worldP[name];
    }
    const localP = new THREE.Vector3(...BONES[name].position);
    worldP[name] = localP.applyQuaternion(worldQ[parent]).add(pos(parent));
    return worldP[name];
  }
  for (const name of BONE_ORDER) pos(name);
  return { worldQ, worldP };
}

export function lowestSoleY(local, hipsPosition) {
  const { worldQ, worldP } = positionsAt(local, hipsPosition);
  let minY = Infinity;
  for (const foot of ['FootL', 'FootR']) {
    minY = Math.min(minY, worldP[foot].y);
    for (const off of SOLE_LOCAL[foot]) {
      const p = new THREE.Vector3(...off).applyQuaternion(worldQ[foot]).add(worldP[foot]);
      if (p.y < minY) minY = p.y;
    }
  }
  return minY;
}

function groundHips(local, rootX, rootZ, jump) {
  const hips = new THREE.Vector3(rootX, 0, rootZ);
  const minY = lowestSoleY(local, hips);
  hips.y += (Number.isFinite(minY) ? -minY : 0) + jump;
  return hips;
}

export function solveStagePoints(points, options = {}) {
  const jump = options.jump || 0;
  const rootX = options.rootX || 0;
  const rootZ = options.rootZ || 0;
  const p = points;

  const lSho = p[LM.L_SHOULDER];
  const rSho = p[LM.R_SHOULDER];
  const lHip = p[LM.L_HIP];
  const rHip = p[LM.R_HIP];
  const hipMid = midpoint(lHip, rHip);
  const shoMid = midpoint(lSho, rSho);

  const spineDir = dirBetween(hipMid, shoMid, _up);
  const across = dirBetween(rSho, lSho, new THREE.Vector3(1, 0, 0));

  const torsoY = spineDir.clone();
  const torsoX = across.clone().addScaledVector(torsoY, -across.dot(torsoY));
  if (torsoX.lengthSq() < 1e-8) torsoX.set(1, 0, 0);
  torsoX.normalize();
  const torsoZ = new THREE.Vector3().crossVectors(torsoX, torsoY).normalize();
  torsoX.crossVectors(torsoY, torsoZ).normalize();
  const spineWorld = quatFromBasis(torsoX, torsoY, torsoZ);

  const flatForward = torsoZ.clone();
  flatForward.y = 0;
  const hipsWorld = flatForward.lengthSq() < 1e-6
    ? new THREE.Quaternion()
    : quatLook(flatForward.normalize(), _up);

  const chestWorld = spineWorld.clone();
  const neckWorld = chestWorld.clone();

  const face = dirBetween(shoMid, p[LM.NOSE], torsoZ);
  const headForward = face.clone().lerp(torsoZ, 0.35);
  if (headForward.lengthSq() < 1e-8) headForward.copy(torsoZ);
  headForward.normalize();
  const headWorld = quatLook(headForward, torsoY);

  const downL = new THREE.Vector3(0.15, -1, 0.08).normalize();
  const downR = new THREE.Vector3(-0.15, -1, 0.08).normalize();
  const legDownL = new THREE.Vector3(0.04, -1, 0.04).normalize();
  const legDownR = new THREE.Vector3(-0.04, -1, 0.04).normalize();
  const footFwd = new THREE.Vector3(0, -0.15, 1).normalize();

  const lArmDir = dirBetween(p[LM.L_SHOULDER], p[LM.L_ELBOW], downL);
  const rArmDir = dirBetween(p[LM.R_SHOULDER], p[LM.R_ELBOW], downR);
  const lForeDir = dirBetween(p[LM.L_ELBOW], p[LM.L_WRIST], lArmDir);
  const rForeDir = dirBetween(p[LM.R_ELBOW], p[LM.R_WRIST], rArmDir);

  const world = {
    Hips: hipsWorld,
    Spine: spineWorld,
    Chest: chestWorld,
    Neck: neckWorld,
    Head: headWorld,
    UpperArmL: quatFromY(lArmDir, torsoZ),
    LowerArmL: quatFromY(lForeDir, torsoZ),
    HandL: quatFromY(dirBetween(p[LM.L_WRIST], p[LM.L_INDEX] || p[LM.L_WRIST], lForeDir), torsoZ),
    UpperArmR: quatFromY(rArmDir, torsoZ),
    LowerArmR: quatFromY(rForeDir, torsoZ),
    HandR: quatFromY(dirBetween(p[LM.R_WRIST], p[LM.R_INDEX] || p[LM.R_WRIST], rForeDir), torsoZ),
    UpperLegL: quatFromY(dirBetween(p[LM.L_HIP], p[LM.L_KNEE], legDownL), torsoZ),
    LowerLegL: quatFromY(dirBetween(p[LM.L_KNEE], p[LM.L_ANKLE], legDownL), torsoZ),
    FootL: quatFromY(dirBetween(p[LM.L_ANKLE], p[LM.L_FOOT] || p[LM.L_ANKLE], footFwd), _up),
    UpperLegR: quatFromY(dirBetween(p[LM.R_HIP], p[LM.R_KNEE], legDownR), torsoZ),
    LowerLegR: quatFromY(dirBetween(p[LM.R_KNEE], p[LM.R_ANKLE], legDownR), torsoZ),
    FootR: quatFromY(dirBetween(p[LM.R_ANKLE], p[LM.R_FOOT] || p[LM.R_ANKLE], footFwd), _up)
  };

  const local = {};
  for (const name of BONE_ORDER) {
    const parent = BONES[name].parent;
    local[name] = parent
      ? world[parent].clone().invert().multiply(world[name])
      : world[name].clone();
  }

  return {
    local,
    hipsPosition: groundHips(local, rootX, rootZ, jump),
    jump
  };
}
