// Camera, video files, and MediaPipe Pose Landmarker. All of it runs in the browser.

import { mediapipeToStage } from './solver.js';

const WASM_URL = new URL('../vendor/tasks-vision/wasm', import.meta.url);
const MODEL_URL = new URL('../vendor/models/pose_landmarker_lite.task', import.meta.url);

export class JumpEstimator {
  constructor() {
    this.baseline = null;
    this.value = 0;
  }

  reset() {
    this.baseline = null;
    this.value = 0;
  }

  update(normalized) {
    if (!normalized || normalized.length < 29) return this.value;
    const left = normalized[27];
    const right = normalized[28];
    if (!left || !right) return this.value;
    if ((left.visibility ?? 1) < 0.4 || (right.visibility ?? 1) < 0.4) return this.value;
    const ankleY = Math.max(left.y, right.y);
    if (this.baseline == null) this.baseline = ankleY;
    else if (ankleY > this.baseline) this.baseline = this.baseline * 0.8 + ankleY * 0.2;
    const lift = Math.max(0, this.baseline - ankleY - 0.03);
    const target = Math.min(0.75, lift * 2.2);
    this.value = this.value * 0.65 + target * 0.35;
    return this.value;
  }
}

export function cameraErrorMessage(error) {
  const name = error && (error.name || error.message) || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera permission is blocked. Allow the camera for this site in the browser settings, or upload a video instead.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera was found on this device. Upload a short video, or play the demo move.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'The camera is busy in another app. Close that app and try again, or upload a video.';
  }
  if (name === 'SecurityError') {
    return 'The camera needs a secure page. Open this tool over https, or use the demo move.';
  }
  if (name === 'OverconstrainedError') {
    return 'This camera refused the requested size. Trying a simpler setup may help. You can also upload a video.';
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return 'This browser has no camera API. Upload a short video, or play the demo move.';
  }
  return 'The camera could not start. Upload a short video, or play the demo move.';
}

function softwareRenderer() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    return /swiftshader|llvmpipe|softpipe|software/i.test(renderer || '');
  } catch (e) {
    return false;
  }
}

export async function loadPoseLandmarker() {
  const visionModule = await import('../vendor/tasks-vision/vision_bundle.mjs');
  const { FilesetResolver, PoseLandmarker } = visionModule;
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL.href);
  const base = {
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5
  };
  const delegates = softwareRenderer() ? ['CPU'] : ['GPU', 'CPU'];
  let lastError = null;
  for (const delegate of delegates) {
    try {
      const landmarker = await PoseLandmarker.createFromOptions(fileset, {
        ...base,
        baseOptions: { modelAssetPath: MODEL_URL.href, delegate }
      });
      return { landmarker, delegate };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('Pose detection could not start.');
}

export async function openCamera(video, facingMode) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    const error = new Error('No camera API');
    error.name = 'NotFoundError';
    throw error;
  }
  const attempts = [
    { audio: false, video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } } },
    { audio: false, video: { facingMode } },
    { audio: false, video: true }
  ];
  let lastError = null;
  for (const constraints of attempts) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();
      return stream;
    } catch (error) {
      lastError = error;
      if (error && (error.name === 'NotAllowedError' || error.name === 'SecurityError')) throw error;
    }
  }
  throw lastError || new Error('Camera failed');
}

export function stopStream(stream) {
  if (!stream) return;
  for (const track of stream.getTracks()) track.stop();
}

export function seekVideo(video, time) {
  return new Promise((resolve, reject) => {
    const target = Math.max(0, time);
    if (video.readyState >= 2 && Math.abs(video.currentTime - target) < 0.001) {
      resolve();
      return;
    }
    const cleanup = () => {
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('error', onError);
    };
    const onSeeked = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error('Could not read a frame from that video.')); };
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('error', onError);
    try {
      const maxTime = Number.isFinite(video.duration) ? Math.max(0, video.duration - 0.04) : target;
      video.currentTime = Math.min(target, maxTime);
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

function yieldFrame() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function captureVideoClip(video, landmarker, { fps = 15, maxSeconds = 20, mirror = false, onProgress } = {}) {
  if (!Number.isFinite(video.duration) || video.duration <= 0) {
    throw new Error('This clip has no fixed length. Press Record while it plays, then Stop.');
  }
  await landmarker.setOptions({ runningMode: 'IMAGE' });
  const duration = Math.min(video.duration, maxSeconds);
  const total = Math.max(1, Math.round(duration * fps));
  const jump = new JumpEstimator();
  const frames = [];
  let misses = 0;
  try {
    for (let i = 0; i < total; i++) {
      const t = Math.min(duration - 0.04, i / fps);
      await seekVideo(video, Math.max(0, t));
      const result = landmarker.detect(video);
      const world = result && result.worldLandmarks && result.worldLandmarks[0];
      const normalized = result && result.landmarks && result.landmarks[0];
      if (!world) {
        misses++;
        frames.push({ t: i / fps, points: null, jump: jump.value });
      } else {
        frames.push({
          t: i / fps,
          points: mediapipeToStage(world, normalized, mirror),
          jump: jump.update(normalized)
        });
      }
      if (onProgress) onProgress((i + 1) / total, i + 1, total);
      if (i % 2 === 1) await yieldFrame();
    }
  } finally {
    try { await landmarker.setOptions({ runningMode: 'VIDEO' }); } catch (e) { /* keep the frames we have */ }
  }
  return { frames, misses, total, trimmed: video.duration > maxSeconds };
}

export function readLivePose(landmarker, video, timestamp, mirror, jumpEstimator) {
  const result = landmarker.detectForVideo(video, timestamp);
  const world = result && result.worldLandmarks && result.worldLandmarks[0];
  const normalized = result && result.landmarks && result.landmarks[0];
  if (!world) return null;
  return {
    points: mediapipeToStage(world, normalized, mirror),
    normalized,
    jump: jumpEstimator ? jumpEstimator.update(normalized) : 0
  };
}
