import * as THREE from '../vendor/three/build/three.module.js';
import { OrbitControls } from '../vendor/three/examples/jsm/controls/OrbitControls.js';
import { GLTFExporter } from '../vendor/three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { createCharacter } from './character.js';
import { BONE_ORDER } from './rig.js';
import { solveStagePoints, boneConfidence } from './solver.js';
import { bakeDemoClip } from './demo.js';
import { samplesToClip, trimClip, clipToDocument, smoothSamples, flipQuat } from './clip.js';
import {
  JumpEstimator,
  cameraErrorMessage,
  captureVideoClip,
  loadPoseLandmarker,
  openCamera,
  readLivePose,
  seekVideo,
  stopStream
} from './capture.js';
import { blip, loadSoundPref, setSoundEnabled, soundEnabled } from './audio.js';

const $ = (id) => document.getElementById(id);
const statusEl = $('status');
const engineEl = $('engine');
const preview = $('preview');
const stage = $('stage');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const PRESETS = {
  front: { pos: [0, 1.2, 4.2], target: [0, 0.92, 0] },
  three: { pos: [2.2, 1.38, 3.2], target: [0, 0.92, 0] },
  side: { pos: [4.15, 1.2, 0.2], target: [0, 0.92, 0] },
  top: { pos: [0.2, 4.5, 1.35], target: [0, 0.7, 0] }
};

const EDGES = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 31],
  [24, 26], [26, 28], [28, 32],
  [0, 11], [0, 12]
];

const state = {
  mode: 'demo',
  follow: false,
  playing: true,
  speed: 1,
  mirror: false,
  facing: 'user',
  recording: false,
  countToken: 0
};

let renderer;
let camera;
let controls;
let mixer;
let action;
let character;
let demoClip;
let masterClip;
let viewClip;
let landmarker = null;
let stream = null;
let objectUrl = null;
let haveLive = false;
let videoStamp = 0;
let lostPose = 0;
let poseErrorShown = false;
let busy = false;
let recordSamples = [];
let recordT = 0;
let recordAcc = 0;
let lastPoints = null;
const jump = new JumpEstimator();
const currentLocal = {};
const currentHips = new THREE.Vector3();
const scratch = new THREE.Quaternion();
const skeletonPos = new Float32Array(EDGES.length * 2 * 3);

function setStatus(text) {
  statusEl.textContent = text;
}

function setEngine(text) {
  engineEl.hidden = !text;
  engineEl.textContent = text || '';
}

function cloneLocals(local) {
  const out = {};
  for (const name of BONE_ORDER) out[name] = local[name].clone();
  return out;
}

function saveBlob(blob, filename) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function applyPreset(name) {
  const preset = PRESETS[name];
  camera.position.set(preset.pos[0], preset.pos[1], preset.pos[2]);
  controls.target.set(preset.target[0], preset.target[1], preset.target[2]);
  controls.update();
  for (const button of document.querySelectorAll('[data-cam]')) {
    button.setAttribute('aria-pressed', button.dataset.cam === name ? 'true' : 'false');
  }
}

function resize() {
  const width = stage.clientWidth || 1;
  const height = stage.clientHeight || 1;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function loadClip(clip, keepTrim) {
  masterClip = clip;
  const duration = Math.max(clip.duration || 0, 0.1);
  const start = $('trimStart');
  const end = $('trimEnd');
  start.max = duration.toFixed(3);
  end.max = duration.toFixed(3);
  if (!keepTrim) {
    start.value = '0';
    end.value = duration.toFixed(3);
  }
  applyTrim(true);
}

function applyTrim(resetTime) {
  if (!masterClip) return;
  const duration = masterClip.duration || 0;
  let start = Number($('trimStart').value);
  let end = Number($('trimEnd').value);
  if (end < start + 0.1) {
    end = Math.min(duration, start + 0.1);
    $('trimEnd').value = String(end);
  }
  viewClip = trimClip(masterClip, start, end);
  const playAt = resetTime ? 0 : Math.min(action ? action.time : 0, viewClip.duration);
  mixer.stopAllAction();
  action = mixer.clipAction(viewClip);
  action.setLoop(THREE.LoopRepeat, Infinity);
  action.clampWhenFinished = false;
  action.setEffectiveTimeScale(state.speed);
  action.play();
  seek(playAt);
  const scrub = $('scrub');
  scrub.max = String(Math.max(0.05, viewClip.duration));
  scrub.value = String(playAt);
  state.playing = true;
  refreshTransport();
}

function seek(time) {
  if (!action) return;
  // A paused action has an effective time scale of 0, so unpause before seeking.
  action.paused = false;
  action.setEffectiveTimeScale(1);
  mixer.setTime(Math.max(0, time));
  if (state.playing) action.setEffectiveTimeScale(state.speed);
  else {
    action.paused = true;
    action.setEffectiveTimeScale(0);
  }
}

function refreshTransport() {
  const play = $('play');
  const watch = $('watch');
  if (state.follow) {
    play.hidden = true;
    watch.hidden = false;
    watch.textContent = masterClip ? 'Watch saved take' : 'Watch demo';
  } else {
    play.hidden = false;
    watch.hidden = true;
    play.textContent = state.playing ? 'Pause' : 'Play';
  }
  const t = action && !state.follow ? action.time : 0;
  const total = viewClip ? viewClip.duration : 0;
  $('timeLabel').textContent = 'Place ' + t.toFixed(1) + 's of ' + total.toFixed(1) + 's';
  if (!state.follow && document.activeElement !== $('scrub')) $('scrub').value = String(t);
}

function setSpeed(speed) {
  state.speed = speed;
  if (action && state.playing) action.setEffectiveTimeScale(speed);
  for (const button of document.querySelectorAll('[data-speed]')) {
    button.setAttribute('aria-pressed', Number(button.dataset.speed) === speed ? 'true' : 'false');
  }
}

function showMode(mode) {
  state.mode = mode;
  $('demoTools').hidden = mode !== 'demo';
  $('cameraTools').hidden = mode !== 'camera';
  $('videoTools').hidden = mode !== 'video';
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.setAttribute('aria-selected', button.dataset.mode === mode ? 'true' : 'false');
  }
}

function updatePreview() {
  const show = state.follow && (preview.srcObject || (preview.src && preview.src !== location.href));
  preview.hidden = !show;
  preview.classList.toggle('mirror', !!state.mirror);
}

function releaseCamera() {
  stopStream(stream);
  stream = null;
  if (preview.srcObject) preview.srcObject = null;
}

function stopFollow() {
  state.follow = false;
  state.recording = false;
  $('record').disabled = false;
  $('stop').disabled = true;
  $('countOverlay').hidden = true;
  updatePreview();
  refreshTransport();
}

async function enterDemo() {
  releaseCamera();
  stopFollow();
  showMode('demo');
  state.mirror = false;
  loadClip(demoClip);
  setStatus('Playing the demo move. You can export it now, or use a camera or a video.');
}

async function enterCamera() {
  showMode('camera');
  $('cameraError').hidden = true;
  if (!landmarker) {
    setStatus(engineEl.textContent || 'Pose detection is still loading. The demo move still works.');
    return;
  }
  try {
    releaseCamera();
    stream = await openCamera(preview, state.facing);
    state.follow = true;
    state.mirror = state.facing === 'user';
    $('mirror').checked = state.mirror;
    jump.reset();
    haveLive = false;
    lostPose = 0;
    updatePreview();
    refreshTransport();
    setStatus('Pip is watching the camera. Press Record when you are ready.');
  } catch (error) {
    state.follow = false;
    updatePreview();
    const message = cameraErrorMessage(error);
    setStatus(message);
    $('cameraErrorText').textContent = message;
    $('cameraError').hidden = false;
  }
}

function enterVideo() {
  releaseCamera();
  stopFollow();
  showMode('video');
  state.mirror = $('videoMirror').checked;
  setStatus(preview.src ? 'Clip loaded. Capture it, or play it and record a piece.' : 'Upload a short video, or take one with the camera app.');
}

function snapshotPose(time) {
  if (!haveLive) return;
  if (recordSamples.length && time <= recordSamples[recordSamples.length - 1].t + 0.0001) return;
  recordSamples.push({
    t: time,
    local: cloneLocals(currentLocal),
    hips: currentHips.clone()
  });
}

function finishRecording(message) {
  if (!state.recording && recordSamples.length === 0) return;
  state.recording = false;
  $('record').disabled = false;
  $('stop').disabled = true;
  blip('stop');
  if (preview && !preview.paused && state.mode === 'video') preview.pause();
  if (recordSamples.length < 8) {
    recordSamples = [];
    setStatus('That take was too short. Try the move again.');
    refreshTransport();
    return;
  }
  const clip = samplesToClip(smoothSamples(recordSamples), 'PipMove');
  recordSamples = [];
  state.follow = false;
  updatePreview();
  loadClip(clip);
  setStatus(message || 'Playing your move on loop. Trim it, change the speed, or download it.');
}

async function beginRecord() {
  if (busy) return;
  if (state.mode === 'demo') {
    setStatus('The demo is already a full move. Switch to Camera or Video to record your own.');
    return;
  }
  if (state.mode === 'camera' && !stream) {
    setStatus('The camera is not on yet.');
    await enterCamera();
    if (!stream) return;
  }
  if (state.mode === 'video' && !preview.src) {
    setStatus('Choose a video first.');
    return;
  }
  const token = ++state.countToken;
  $('record').disabled = true;
  for (const step of ['3', '2', '1']) {
    $('countNum').textContent = step;
    $('countOverlay').hidden = false;
    blip('tick');
    await wait(650);
    if (token !== state.countToken) {
      $('countOverlay').hidden = true;
      $('record').disabled = false;
      return;
    }
  }
  $('countNum').textContent = 'Go';
  blip('go');
  await wait(260);
  if (token !== state.countToken) return;
  $('countOverlay').hidden = true;
  recordSamples = [];
  recordT = 0;
  recordAcc = 0;
  jump.reset();
  state.recording = true;
  state.follow = true;
  $('stop').disabled = false;
  updatePreview();
  refreshTransport();
  setStatus('Recording. Do your move, then press Stop.');
  if (state.mode === 'video') {
    try {
      preview.currentTime = 0;
      await preview.play();
    } catch (error) {
      setStatus('Press play on the video if it did not start, then do the move.');
    }
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cancelRecord() {
  state.countToken++;
  if (state.recording) finishRecording('Stopped. Playing what Pip caught.');
  else {
    $('countOverlay').hidden = true;
    $('record').disabled = false;
    $('stop').disabled = true;
  }
}

async function onFile(file) {
  if (!file) return;
  if (file.type && !file.type.startsWith('video/')) {
    setStatus('Choose a video file.');
    return;
  }
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(file);
  preview.srcObject = null;
  preview.src = objectUrl;
  preview.muted = true;
  preview.playsInline = true;
  showMode('video');
  state.mode = 'video';
  state.follow = false;
  try {
    await once(preview, 'loadedmetadata');
    await seekVideo(preview, 0);
  } catch (error) {
    setStatus('That video could not be opened. Try a shorter mp4 or webm clip.');
    return;
  }
  $('captureClip').disabled = false;
  $('playRecord').disabled = false;
  const seconds = Number.isFinite(preview.duration) ? preview.duration : 0;
  setStatus(seconds
    ? 'Clip loaded (' + seconds.toFixed(1) + 's). Capture it, or play it and record a piece.'
    : 'Clip loaded. Press Play and record, then Stop.');
  await poseStillFrame();
}

async function poseStillFrame() {
  if (!landmarker || !preview.videoWidth) return;
  try {
    await landmarker.setOptions({ runningMode: 'IMAGE' });
    const result = landmarker.detect(preview);
    await landmarker.setOptions({ runningMode: 'VIDEO' });
    const world = result && result.worldLandmarks && result.worldLandmarks[0];
    if (!world) {
      setStatus('Pip cannot see a person in the first frame. Use a clip with your whole body in view.');
      return;
    }
    const { mediapipeToStage } = await import('./solver.js');
    const points = mediapipeToStage(world, result.landmarks && result.landmarks[0], state.mirror);
    const solved = solveStagePoints(points, { jump: 0 });
    character.setPose(solved.local, solved.hipsPosition);
    lastPoints = points;
  } catch (error) {
    setEngine('Could not read the first frame. You can still try Capture.');
  }
}

async function captureFile() {
  if (!landmarker) {
    setStatus('Pose detection is still loading.');
    return;
  }
  if (!preview.src) {
    setStatus('Choose a video first.');
    return;
  }
  busy = true;
  state.follow = false;
  state.recording = false;
  $('captureClip').disabled = true;
  $('progressWrap').hidden = false;
  $('progressBar').style.width = '0%';
  setStatus('Reading the clip on this device. This can take a moment.');
  try {
    const result = await captureVideoClip(preview, landmarker, {
      fps: 15,
      maxSeconds: 20,
      mirror: state.mirror,
      onProgress(fraction, index, total) {
        $('progressBar').style.width = Math.round(fraction * 100) + '%';
        $('progressLabel').textContent = 'Reading frame ' + index + ' of ' + total;
      }
    });
    const samples = [];
    let previous = null;
    for (const frame of result.frames) {
      if (frame.points) {
        const solved = solveStagePoints(frame.points, { jump: frame.jump || 0 });
        previous = { t: frame.t, local: cloneLocals(solved.local), hips: solved.hipsPosition.clone() };
        samples.push(previous);
        lastPoints = frame.points;
      } else if (previous) {
        samples.push({ t: frame.t, local: cloneLocals(previous.local), hips: previous.hips.clone() });
      }
    }
    const good = result.frames.filter((frame) => frame.points).length;
    if (good < 2 || samples.length < 2) {
      setStatus('Pip could not see a person in that clip. Try a brighter video with your head and feet in frame.');
      return;
    }
    const clip = samplesToClip(smoothSamples(samples), 'PipMove');
    loadClip(clip);
    const extra = result.trimmed ? ' Captured the first 20 seconds.' : '';
    const missed = good / result.total < 0.45
      ? ' Pip missed some of it. A brighter full-body clip works better.'
      : '';
    setStatus('Playing your clip on loop.' + extra + missed + ' Trim it or download it.');
  } catch (error) {
    setStatus(error.message || 'Could not read that clip.');
  } finally {
    busy = false;
    $('captureClip').disabled = !preview.src;
    $('progressWrap').hidden = true;
    updatePreview();
  }
}

function once(node, event) {
  return new Promise((resolve, reject) => {
    const onOk = () => { cleanup(); resolve(); };
    const onBad = () => { cleanup(); reject(new Error(event)); };
    const cleanup = () => {
      node.removeEventListener(event, onOk);
      node.removeEventListener('error', onBad);
    };
    node.addEventListener(event, onOk);
    node.addEventListener('error', onBad);
  });
}

function applyLive(solved, points, dt) {
  const alpha = 1 - Math.exp(-14 * Math.max(0.001, dt));
  for (const name of BONE_ORDER) {
    if (!currentLocal[name]) currentLocal[name] = solved.local[name].clone();
    if (haveLive && boneConfidence(name, points) < 0.35) continue;
    scratch.copy(solved.local[name]);
    if (currentLocal[name].dot(scratch) < 0) flipQuat(scratch);
    if (!haveLive) currentLocal[name].copy(scratch);
    else currentLocal[name].slerp(scratch, alpha);
  }
  if (!haveLive) currentHips.copy(solved.hipsPosition);
  else currentHips.lerp(solved.hipsPosition, alpha);
  haveLive = true;
  character.setPose(currentLocal, currentHips);
  lastPoints = points;
}

function updateSkeleton() {
  const line = skeleton.line;
  const show = $('skeleton').checked && state.follow && lastPoints;
  line.visible = !!show;
  if (!show) return;
  const lSho = lastPoints[11];
  const rSho = lastPoints[12];
  const lHip = lastPoints[23];
  const rHip = lastPoints[24];
  if (!lSho || !lHip) return;
  const torso = Math.hypot(
    (lSho.x + rSho.x) * 0.5 - (lHip.x + rHip.x) * 0.5,
    (lSho.y + rSho.y) * 0.5 - (lHip.y + rHip.y) * 0.5,
    (lSho.z + rSho.z) * 0.5 - (lHip.z + rHip.z) * 0.5
  );
  const scale = torso > 0.05 ? 0.46 / torso : 1;
  let offset = 0;
  for (const [a, b] of EDGES) {
    const pa = lastPoints[a];
    const pb = lastPoints[b];
    if (!pa || !pb) continue;
    skeletonPos[offset++] = currentHips.x + pa.x * scale;
    skeletonPos[offset++] = currentHips.y + pa.y * scale;
    skeletonPos[offset++] = currentHips.z + pa.z * scale;
    skeletonPos[offset++] = currentHips.x + pb.x * scale;
    skeletonPos[offset++] = currentHips.y + pb.y * scale;
    skeletonPos[offset++] = currentHips.z + pb.z * scale;
  }
  line.geometry.attributes.position.needsUpdate = true;
}

function buildSkeleton() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(skeletonPos, 3));
  const line = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: 0xffd34d }));
  line.visible = false;
  line.frustumCulled = false;
  return { line };
}

async function exportGLB() {
  const clip = viewClip || demoClip;
  setStatus('Preparing the GLB…');
  const exporter = new GLTFExporter();
  const buffer = await exporter.parseAsync(character.root, { binary: true, animations: [clip] });
  saveBlob(new Blob([buffer], { type: 'model/gltf-binary' }), 'pip-move.glb');
  setStatus('Downloaded pip-move.glb. Load it with GLTFLoader and play animations[0]. See How to load this clip.');
  return buffer;
}

function exportJSON() {
  const clip = viewClip || demoClip;
  const doc = clipToDocument(clip);
  saveBlob(new Blob([JSON.stringify(doc)], { type: 'application/json' }), 'pip-move.clip.json');
  setStatus('Downloaded pip-move.clip.json. Parse json.clip with THREE.AnimationClip.parse.');
}

async function roundtrip() {
  const buffer = await new GLTFExporter().parseAsync(character.root, { binary: true, animations: [demoClip] });
  const bytes = new Uint8Array(buffer);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'glTF') throw new Error('GLB magic ' + magic);
  const gltf = await new GLTFLoader().parseAsync(buffer, '');
  if (!gltf.animations.length) throw new Error('GLB has no animation');
  const testMixer = new THREE.AnimationMixer(gltf.scene);
  const testAction = testMixer.clipAction(gltf.animations[0]);
  testAction.play();
  testMixer.setTime(0.2);
  const hand = gltf.scene.getObjectByName('HandL');
  const y1 = hand.getWorldPosition(new THREE.Vector3()).y;
  testMixer.setTime(1.4);
  const y2 = hand.getWorldPosition(new THREE.Vector3()).y;
  const doc = clipToDocument(demoClip);
  const parsed = THREE.AnimationClip.parse(doc.clip);
  return {
    magic,
    bytes: bytes.length,
    duration: gltf.animations[0].duration,
    tracks: parsed.tracks.length,
    handStand: y1,
    handJack: y2,
    lifted: y2 > y1 + 0.15
  };
}

function bindUI() {
  $('tabDemo').addEventListener('click', () => enterDemo());
  $('tabCamera').addEventListener('click', () => enterCamera());
  $('tabVideo').addEventListener('click', () => enterVideo());
  $('record').addEventListener('click', () => beginRecord());
  $('stop').addEventListener('click', () => cancelRecord());
  $('play').addEventListener('click', () => {
    if (!action) return;
    state.playing = !state.playing;
    action.paused = !state.playing;
    action.setEffectiveTimeScale(state.playing ? state.speed : 0);
    refreshTransport();
  });
  $('watch').addEventListener('click', () => {
    state.follow = false;
    state.recording = false;
    if (state.mode === 'video' && !preview.paused) preview.pause();
    updatePreview();
    if (action) {
      state.playing = true;
      action.paused = false;
      action.setEffectiveTimeScale(state.speed);
    }
    refreshTransport();
    setStatus('Playing the saved move. Press Camera or Video to go live again.');
  });
  $('switchCam').addEventListener('click', async () => {
    state.facing = state.facing === 'user' ? 'environment' : 'user';
    await enterCamera();
  });
  $('mirror').addEventListener('change', () => {
    state.mirror = $('mirror').checked;
    updatePreview();
  });
  $('videoMirror').addEventListener('change', () => {
    state.mirror = $('videoMirror').checked;
    $('mirror').checked = state.mirror;
    updatePreview();
    poseStillFrame();
  });
  $('retryCam').addEventListener('click', () => enterCamera());
  $('errorDemo').addEventListener('click', () => enterDemo());
  $('errorUpload').addEventListener('click', () => {
    enterVideo();
    $('file').click();
  });
  $('file').addEventListener('change', () => onFile($('file').files && $('file').files[0]));
  $('captureFile').addEventListener('change', () => onFile($('captureFile').files && $('captureFile').files[0]));
  $('captureClip').addEventListener('click', () => captureFile());
  $('playRecord').addEventListener('click', () => beginRecord());
  for (const button of document.querySelectorAll('[data-speed]')) {
    button.addEventListener('click', () => setSpeed(Number(button.dataset.speed)));
  }
  for (const button of document.querySelectorAll('[data-cam]')) {
    button.addEventListener('click', () => applyPreset(button.dataset.cam));
  }
  $('scrub').addEventListener('input', () => {
    if (state.follow) return;
    state.playing = false;
    if (action) action.paused = true;
    seek(Number($('scrub').value));
    refreshTransport();
  });
  const onTrim = () => { if (!state.follow) applyTrim(false); };
  $('trimStart').addEventListener('input', onTrim);
  $('trimEnd').addEventListener('input', onTrim);
  $('exportGlb').addEventListener('click', () => {
    exportGLB().catch((error) => setStatus(error.message || 'Could not build the GLB.'));
  });
  $('exportJson').addEventListener('click', () => exportJSON());
  $('sound').addEventListener('click', () => {
    setSoundEnabled(!soundEnabled());
    refreshSound();
    if (soundEnabled()) blip('tick');
  });
  preview.addEventListener('ended', () => {
    if (state.recording) finishRecording('End of the clip. Playing your move.');
  });
  window.addEventListener('keydown', onKey);
}

function refreshSound() {
  const on = soundEnabled();
  $('sound').textContent = on ? 'Sound on' : 'Sound off';
  $('sound').setAttribute('aria-pressed', on ? 'true' : 'false');
}

function onKey(event) {
  const tag = document.activeElement && document.activeElement.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA';
  if (event.key === 'Escape') {
    cancelRecord();
    return;
  }
  if (typing && event.target && event.target.type === 'range' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) return;
  if (event.key === ' ' && tag === 'BUTTON') return;
  if (event.key === ' ') {
    event.preventDefault();
    $('play').click();
    return;
  }
  if (event.key === 'r' || event.key === 'R') {
    if (state.recording) cancelRecord();
    else beginRecord();
    return;
  }
  const cams = { '1': 'front', '2': 'three', '3': 'side', '4': 'top' };
  if (cams[event.key]) {
    applyPreset(cams[event.key]);
    return;
  }
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  if (typing && event.target.type === 'range' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) return;
  const items = [...document.querySelectorAll('[data-focus]')].filter((node) => !node.disabled && node.offsetParent !== null);
  if (!items.length) return;
  const index = Math.max(0, items.indexOf(document.activeElement));
  const dir = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
  event.preventDefault();
  items[(index + dir + items.length) % items.length].focus();
}

function bootScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141722);
  scene.fog = new THREE.Fog(0x141722, 7, 16);
  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.domElement.className = 'webgl';
  renderer.domElement.setAttribute('aria-label', 'Pip copying the move');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.insertBefore(renderer.domElement, stage.firstChild);

  scene.add(new THREE.HemisphereLight(0xfff4e5, 0x3a4468, 0.95));
  const sun = new THREE.DirectionalLight(0xffffff, 1.45);
  sun.position.set(2.6, 5.4, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 14;
  sun.shadow.camera.left = -3;
  sun.shadow.camera.right = 3;
  sun.shadow.camera.top = 3;
  sun.shadow.camera.bottom = -3;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9eb6ff, 0.38);
  fill.position.set(-3.2, 2.2, -1.5);
  scene.add(fill);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 48),
    new THREE.MeshStandardMaterial({ color: 0x1c2233, roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.25, 2.42, 48),
    new THREE.MeshBasicMaterial({ color: 0xffd34d, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.004;
  scene.add(ring);
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 32),
    new THREE.MeshBasicMaterial({ color: 0x05060c, transparent: true, opacity: 0.28, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.006;
  scene.add(blob);

  character = createCharacter();
  scene.add(character.root);
  mixer = new THREE.AnimationMixer(character.root);
  skeleton = buildSkeleton();
  scene.add(skeleton.line);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minPolarAngle = 0.18;
  controls.minDistance = 1.6;
  controls.maxDistance = 8;
  applyPreset('three');
  resize();
  new ResizeObserver(() => resize()).observe(stage);
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    setStatus('3D graphics paused. Reload the page if Pip does not come back.');
  }, false);

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduced && character.star) character.star.rotation.y += dt * 0.8;

    const liveVideo = state.follow && !busy && landmarker && preview.readyState >= 2 && !preview.paused;
    if (liveVideo) {
      videoStamp = Math.max(videoStamp + 1, now);
      try {
        const live = readLivePose(landmarker, preview, videoStamp, state.mirror, jump);
        if (live) {
          applyLive(solveStagePoints(live.points, { jump: live.jump }), live.points, dt);
          lostPose = 0;
        } else {
          lostPose += dt;
          if (lostPose > 0.6 && state.mode === 'camera' && !state.recording) {
            setStatus('Step back so Pip can see your head and your feet.');
          }
        }
      } catch (error) {
        if (!poseErrorShown) {
          poseErrorShown = true;
          setStatus('Pose reading hit a problem. The demo move still works.');
        }
      }
    }

    if (state.recording) {
      recordAcc += dt;
      const step = 1 / 30;
      while (recordAcc >= step && recordT < 20) {
        recordAcc -= step;
        snapshotPose(recordT);
        recordT += step;
      }
      if (recordT >= 20) finishRecording('Reached 20 seconds. Playing your move.');
    }

    if (!state.follow && state.playing && action) {
      action.paused = false;
      mixer.update(dt);
      refreshTransport();
    }
    updateSkeleton();
    controls.update();
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}

let skeleton;

function installConsoleFilter() {
  const nativeError = console.error.bind(console);
  console.error = (...args) => {
    const text = args.map((item) => (typeof item === 'string' ? item : (item && item.message) || '')).join(' ');
    // MediaPipe prints this informational line through console.error when the CPU delegate starts.
    if (text.includes('Created TensorFlow Lite XNNPACK delegate')) return;
    nativeError(...args);
  };
}

async function main() {
  installConsoleFilter();
  loadSoundPref();
  refreshSound();
  bindUI();
  try {
    bootScene();
  } catch (error) {
    setStatus('This browser could not start 3D graphics. Try Chrome on the phone or computer.');
    return;
  }
  demoClip = bakeDemoClip();
  loadClip(demoClip);
  setStatus('Playing the demo move. You can export it now, or use a camera or a video.');
  setEngine('Loading pose detection for the camera and for video clips…');

  window.__pip = {
    exportGLB,
    exportJSON,
    roundtrip,
    get mode() { return state.mode; },
    get follow() { return state.follow; },
    get status() { return statusEl.textContent; },
    async detectUrl(url) {
      if (!landmarker) throw new Error('pose model is not ready');
      const image = new Image();
      image.src = url;
      await image.decode();
      await landmarker.setOptions({ runningMode: 'IMAGE' });
      const result = landmarker.detect(image);
      await landmarker.setOptions({ runningMode: 'VIDEO' });
      const world = result && result.worldLandmarks && result.worldLandmarks[0];
      if (!world) return { poses: 0 };
      const { mediapipeToStage, solveStagePoints, boneAim } = await import('./solver.js');
      const points = mediapipeToStage(world, result.landmarks && result.landmarks[0], false);
      const solved = solveStagePoints(points, { jump: 0 });
      state.follow = false;
      if (action) action.paused = true;
      state.playing = false;
      character.setPose(solved.local, solved.hipsPosition);
      return {
        poses: 1,
        noseStageY: points[0].y,
        leftWristStageY: points[15].y,
        armY: boneAim(solved.local, 'UpperArmL').y
      };
    }
  };

  const params = new URLSearchParams(location.search);
  if (params.has('selftest')) {
    try {
      window.__pip.selftestResult = await roundtrip();
    } catch (error) {
      window.__pip.selftestResult = { error: String(error && error.message || error) };
    }
  }

  try {
    const loaded = await loadPoseLandmarker();
    landmarker = loaded.landmarker;
    setEngine('Pose detection is ready (' + loaded.delegate + '). Video stays on this device.');
  } catch (error) {
    landmarker = null;
    setEngine('Pose detection did not load. The demo move and export still work. Reload to try the camera.');
  }
}

main();
