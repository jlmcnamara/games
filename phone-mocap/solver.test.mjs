import assert from 'node:assert/strict';
import * as THREE from './vendor/three/build/three.module.js';
import { solveStagePoints, boneAim, boneAxis, mediapipeToStage, lowestSoleY } from './src/solver.js';
import { demoPose, DEMO_DURATION, bakeDemoClip } from './src/demo.js';
import { clipToDocument, trimClip } from './src/clip.js';

function solvedAt(time) {
  const pose = demoPose(time);
  return solveStagePoints(pose.points, { jump: pose.jump, rootX: pose.rootX, rootZ: pose.rootZ });
}

const stage = mediapipeToStage(
  [{ x: 0.25, y: -0.4, z: -0.2, visibility: 0 }],
  [{ x: 0, y: 0, z: 0, visibility: 0.8 }],
  false
);
assert.ok(Math.abs(stage[0].x - 0.25) < 1e-6);
assert.ok(Math.abs(stage[0].y - 0.4) < 1e-6);
assert.ok(Math.abs(stage[0].z - 0.2) < 1e-6);
assert.equal(stage[0].visibility, 0.8);

const mirrored = mediapipeToStage([{ x: 0.25, y: 0, z: 0, visibility: 1 }], null, true);
assert.ok(mirrored[0].x < 0);

const stand = solvedAt(0.2);
const standArm = boneAim(stand.local, 'UpperArmL');
assert.ok(standArm.y < -0.7, 'stand arm y ' + standArm.y);
const standLeg = boneAim(stand.local, 'UpperLegL');
assert.ok(standLeg.y < -0.75, 'stand leg y ' + standLeg.y);
const spine = boneAim(stand.local, 'Spine');
assert.ok(spine.y > 0.85, 'spine y ' + spine.y);
const face = boneAxis(stand.local, 'Head', new THREE.Vector3(0, 0, 1));
assert.ok(face.z > 0.5, 'face z ' + face.z);
assert.ok(Math.abs(lowestSoleY(stand.local, stand.hipsPosition)) < 0.03, 'sole ' + lowestSoleY(stand.local, stand.hipsPosition));

const jack = solvedAt(1.4);
const jackArm = boneAim(jack.local, 'UpperArmL');
const jackPose = demoPose(1.4);
const lSho = jackPose.points[11];
const lElb = jackPose.points[13];
const expected = new THREE.Vector3(lElb.x - lSho.x, lElb.y - lSho.y, lElb.z - lSho.z).normalize();
assert.ok(jackArm.dot(expected) > 0.95, 'arm roundtrip ' + jackArm.dot(expected));
assert.ok(jackArm.y > 0.75, 'jack arm y ' + jackArm.y);

const squat = solvedAt(4.95);
const thigh = boneAim(squat.local, 'UpperLegL');
const shin = boneAim(squat.local, 'LowerLegL');
const bend = Math.acos(Math.min(1, Math.max(-1, thigh.dot(shin))));
assert.ok(bend > 0.35, 'squat bend ' + bend);
assert.ok(squat.hipsPosition.y < stand.hipsPosition.y - 0.05, 'squat hips ' + squat.hipsPosition.y + ' vs ' + stand.hipsPosition.y);

const air = solvedAt(5.72);
assert.ok(air.hipsPosition.y > stand.hipsPosition.y + 0.2, 'hop hips ' + air.hipsPosition.y);
assert.ok(Math.abs(lowestSoleY(air.local, air.hipsPosition) - 0.5) < 0.08, 'hop sole ' + lowestSoleY(air.local, air.hipsPosition));

const startQ = solvedAt(0).local.UpperArmL;
const endQ = solvedAt(DEMO_DURATION).local.UpperArmL;
assert.ok(Math.abs(startQ.dot(endQ)) > 0.98, 'loop dot ' + startQ.dot(endQ));

const clip = bakeDemoClip();
assert.ok(clip.duration > 5.9 && clip.duration < 6.05, 'duration ' + clip.duration);
assert.equal(clip.tracks.length, 18);
for (const track of clip.tracks) {
  for (let i = 0; i < track.values.length; i++) {
    assert.ok(Number.isFinite(track.values[i]), track.name + ' NaN');
  }
}

const doc = clipToDocument(clip);
const parsed = THREE.AnimationClip.parse(doc.clip);
assert.equal(parsed.tracks.length, clip.tracks.length);
assert.equal(doc.bones.length, 17);

const trimmed = trimClip(clip, 1, 2);
assert.ok(trimmed.duration > 0.9 && trimmed.duration < 1.15, 'trim ' + trimmed.duration);
assert.ok(trimmed.tracks[0].times[0] < 0.02);

console.log('solver tests passed', {
  standHips: Number(stand.hipsPosition.y.toFixed(3)),
  squatHips: Number(squat.hipsPosition.y.toFixed(3)),
  airHips: Number(air.hipsPosition.y.toFixed(3)),
  jackArmY: Number(jackArm.y.toFixed(3)),
  squatBendDeg: Number((bend * 180 / Math.PI).toFixed(1))
});
