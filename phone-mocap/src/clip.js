import * as THREE from '../vendor/three/build/three.module.js';
import { BONE_ORDER } from './rig.js';

export const CLIP_FPS = 30;

// three.js r170 Quaternion has no negate(). Flipping every component picks the same rotation.
export function flipQuat(q) {
  q.x = -q.x;
  q.y = -q.y;
  q.z = -q.z;
  q.w = -q.w;
  return q;
}

export function samplesToClip(samples, name = 'PipMove') {
  if (!samples.length) throw new Error('There are no frames to save.');
  const times = new Float32Array(samples.length);
  const position = new Float32Array(samples.length * 3);
  const quats = {};
  for (const bone of BONE_ORDER) quats[bone] = new Float32Array(samples.length * 4);
  const previous = {};

  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    times[i] = sample.t;
    position[i * 3] = sample.hips.x;
    position[i * 3 + 1] = sample.hips.y;
    position[i * 3 + 2] = sample.hips.z;
    for (const bone of BONE_ORDER) {
      const q = sample.local[bone].clone().normalize();
      if (previous[bone] && previous[bone].dot(q) < 0) flipQuat(q);
      previous[bone] = q;
      const offset = i * 4;
      quats[bone][offset] = q.x;
      quats[bone][offset + 1] = q.y;
      quats[bone][offset + 2] = q.z;
      quats[bone][offset + 3] = q.w;
    }
  }

  const tracks = [new THREE.VectorKeyframeTrack('Hips.position', times, position)];
  for (const bone of BONE_ORDER) {
    tracks.push(new THREE.QuaternionKeyframeTrack(bone + '.quaternion', times, quats[bone]));
  }
  return new THREE.AnimationClip(name, times[times.length - 1], tracks);
}

// Keeps frames whose time is inside [start, end] and shifts the clip to begin at 0.
export function trimClip(clip, start, end) {
  const duration = clip.duration || 0;
  const s = Math.max(0, Math.min(start, Math.max(0, duration - 1 / CLIP_FPS)));
  const e = Math.max(s + 1 / CLIP_FPS, Math.min(duration, end));
  const tracks = [];
  for (const track of clip.tracks) {
    const size = track.getValueSize();
    const times = [];
    const values = [];
    for (let i = 0; i < track.times.length; i++) {
      const t = track.times[i];
      if (t < s - 1e-4 || t > e + 1e-4) continue;
      times.push(t - s);
      for (let k = 0; k < size; k++) values.push(track.values[i * size + k]);
    }
    if (!times.length) continue;
    tracks.push(new track.constructor(track.name, new Float32Array(times), new Float32Array(values)));
  }
  return new THREE.AnimationClip(clip.name || 'PipMove', -1, tracks);
}

export function clipToDocument(clip) {
  return {
    format: 'mcnamara-pip-clip',
    version: 1,
    name: clip.name,
    duration: clip.duration,
    fps: CLIP_FPS,
    coordinateSystem: 'three.js Y-up. Pip faces +Z. Each bone points along its local +Y. Hips.position is in meters.',
    bones: BONE_ORDER.slice(),
    howTo: 'Load the GLB with GLTFLoader and play gltf.animations[0]. Or parse json.clip with THREE.AnimationClip.parse on a rig that uses these bone names.',
    clip: clip.toJSON()
  };
}

export function smoothSamples(samples) {
  if (samples.length < 3) return samples;
  const hipsY = samples.map((sample) => sample.hips.y);
  for (let i = 1; i < samples.length - 1; i++) {
    for (const bone of BONE_ORDER) {
      const current = samples[i].local[bone];
      const before = samples[i - 1].local[bone];
      let after = samples[i + 1].local[bone].clone();
      const mid = before.clone();
      if (mid.dot(after) < 0) flipQuat(after);
      mid.slerp(after, 0.5);
      if (current.dot(mid) < 0) flipQuat(mid);
      current.slerp(mid, 0.35);
    }
    samples[i].hips.y = hipsY[i] * 0.5 + hipsY[i - 1] * 0.25 + hipsY[i + 1] * 0.25;
  }
  return samples;
}
