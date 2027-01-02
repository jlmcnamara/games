/* Draws the game. Reads the rules' state each frame (blended between the last two fixed steps) and turns events into
   spray, splinters, foam and camera shake. Two settings: high (bloom, soft shadows, sharp) and phone (no bloom,
   lighter shadows, fewer particles). Same art direction on both. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Geo, rgb, canvasTex } from './geo.js';
import { buildWorld, SUN, PAL } from './world.js';
import { buildBoat, logGeo, floaterGroup } from './boats.js';
import { MAP, CAST, TUNE } from './sim.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angLerp = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
const swell = (x, z, t) => 0.16 * Math.sin(x * 0.19 + t * 1.05) + 0.1 * Math.sin(z * 0.33 - t * 1.4) + 0.05 * Math.sin((x + z) * 0.57 + t * 1.9);

const P_VERT = `attribute vec4 aCol; attribute float aSize; varying vec4 vCol; uniform float uScale;
void main(){ vCol = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aSize * uScale / -mv.z, 1.0, 180.0); }`;
const P_FRAG = `precision mediump float; varying vec4 vCol;
void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.18, d) * vCol.a; if (a < 0.01) discard; gl_FragColor = vec4(vCol.rgb, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

class Particles {
  constructor(scene, n) {
    this.n = n; this.i = 0; this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.size = new Float32Array(n);
    this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.a0 = new Float32Array(n); this.gr = new Float32Array(n); this.dr = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.u = { uScale: { value: 600 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: P_VERT, fragmentShader: P_FRAG, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 9, drag = 1.2) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.life[i] = life; this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a; this.gr[i] = grav; this.dr[i] = drag;
    this.col[i * 4] = r; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = b; this.col[i * 4 + 3] = a;
  }
  update(dt) {
    const { pos, v, life, max, col, size } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) { if (size[i] !== 0) { size[i] = 0; col[i * 4 + 3] = 0; } continue; }
      life[i] -= dt; const k = Math.max(0, life[i] / max[i]), d = Math.exp(-this.dr[i] * dt);
      v[i * 3] *= d; v[i * 3 + 2] *= d; v[i * 3 + 1] = v[i * 3 + 1] * d - this.gr[i] * dt;
      pos[i * 3] += v[i * 3] * dt; pos[i * 3 + 1] += v[i * 3 + 1] * dt; pos[i * 3 + 2] += v[i * 3 + 2] * dt;
      if (pos[i * 3 + 1] < 0 && this.gr[i] > 0) { pos[i * 3 + 1] = 0; life[i] = Math.min(life[i], 0.12); }
      size[i] = lerp(this.s1[i], this.s0[i], k); col[i * 4 + 3] = this.a0[i] * Math.min(1, k * 2.2);
    }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = true; g.attributes.aCol.needsUpdate = true; g.attributes.aSize.needsUpdate = true;
  }
}

/* flat marks on the water: foam patches and rings. Added light, so they fade by going dark. */
class Stamps {
  constructor(scene, n, geo, tex, order) {
    this.n = n; this.i = 0; this.d = []; for (let i = 0; i < n; i++) this.d.push({ life: 0, max: 1, x: 0, z: 0, s0: 1, s1: 1, rot: 0, r: 1, g: 1, b: 1 });
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: tex || null, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -1 }), n);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.c = new THREE.Color(); this.up = new THREE.Vector3(0, 1, 0); this.pv = new THREE.Vector3(); this.sv = new THREE.Vector3();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, zero); this.mesh.setColorAt(i, this.c.setRGB(0, 0, 0)); }
    scene.add(this.mesh);
  }
  add(x, z, s0, s1, life, r, g, b, rot = Math.random() * 6.28) { const d = this.d[this.i]; this.i = (this.i + 1) % this.n; d.life = d.max = life; d.x = x; d.z = z; d.s0 = s0; d.s1 = s1; d.rot = rot; d.r = r; d.g = g; d.b = b; }
  update(dt, y) {
    const zero = this.m;
    for (let i = 0; i < this.n; i++) {
      const d = this.d[i]; if (d.life <= 0) { if (d.live) { d.live = false; zero.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, zero); } continue; }
      d.live = true; d.life -= dt; const k = Math.max(0, d.life / d.max), s = lerp(d.s1, d.s0, k), f = k * k;
      this.q.setFromAxisAngle(this.up, d.rot); this.m.compose(this.pv.set(d.x, y, d.z), this.q, this.sv.set(s, 1, s)); this.mesh.setMatrixAt(i, this.m);
      this.mesh.setColorAt(i, this.c.setRGB(d.r * f, d.g * f, d.b * f));
    }
    this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export function createRenderer(canvas, opts) {
  const lite = !!opts.lite;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = opts.shadows !== false; renderer.shadowMap.type = lite ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  const world = buildWorld(renderer, { lite, shadows: renderer.shadowMap.enabled }), scene = world.scene;
  const camera = new THREE.PerspectiveCamera(45, 1, 2, 2200);
  let composer = null, bloom = null;
  if (!lite && opts.bloom !== false) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.55, 1.0); composer.addPass(bloom); composer.addPass(new OutputPass());
  }

  /* ----- pools ----- */
  const parts = new Particles(scene, lite ? 420 : 900);
  const foamTex = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.55, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(8 + Math.random() * 48, 8 + Math.random() * 48, 1.5 + Math.random() * 4.5, 0, 7); x.fillStyle = 'rgba(0,0,0,' + (0.35 + Math.random() * 0.5) + ')'; x.fill(); } });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const foam = new Stamps(scene, lite ? 150 : 300, flat, foamTex, 2);
  const rings = new Stamps(scene, 28, new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), null, 3);
  const laneTex = canvasTex(64, 256, (x) => { x.clearRect(0, 0, 64, 256); x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineJoin = 'miter'; for (let i = 0; i < 6; i++) { const y = 20 + i * 42; x.globalAlpha = 0.25 + i * 0.15; x.beginPath(); x.moveTo(8, y + 18); x.lineTo(32, y); x.lineTo(56, y + 18); x.stroke(); } });
  const lanes = []; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: laneTex, color: 0xff3b1d, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0 })); m.visible = false; m.renderOrder = 3; scene.add(m); lanes.push(m); }
  // your boat wears a thin ring so you never lose it in a scrum
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffa057, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.5 })); halo.renderOrder = 3; scene.add(halo);

  const LOGN = TUNE.MAX_LOGS + 6, lGeo = logGeo();
  const logMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, envMapIntensity: 0.5 });
  const logMesh = new THREE.InstancedMesh(lGeo, logMat, LOGN); logMesh.castShadow = true; logMesh.receiveShadow = true; logMesh.frustumCulled = false; scene.add(logMesh);
  const raftMesh = new THREE.InstancedMesh(lGeo, logMat, 48); raftMesh.castShadow = true; raftMesh.frustumCulled = false; raftMesh.count = 0; scene.add(raftMesh);
  const dg = new Geo(); dg.cyl([0, -1.2, 0], [0.25, 1.15, 0.12], 0.62, 0.5, 8, rgb(PAL.barkDark), rgb(PAL.bark), { smooth: true, capB: rgb(PAL.cut) });
  const deadMesh = new THREE.InstancedMesh(dg.build(), logMat, 12); deadMesh.castShadow = true; deadMesh.frustumCulled = false; scene.add(deadMesh);

  const ropes = []; const ROPE_N = 10;
  for (let i = 0; i < 6; i++) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array((ROPE_N + 1) * 2 * 3), idx = [];
    for (let k = 0; k < ROPE_N; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: PAL.rope, side: THREE.DoubleSide })); m.frustumCulled = false; m.visible = false; scene.add(m); ropes.push(m);
  }
  const floaters = []; for (let i = 0; i < 6; i++) { const f = floaterGroup(); f.group.visible = false; scene.add(f.group); floaters.push(f); }

  const boats = new Map();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), COL = new THREE.Color(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  const cam = { x: MAP.start.x, z: MAP.start.y, shake: 0, zoom: 1, kick: 0, pitch: 0.8, fov: 45, dist: 90, w: 1, h: 1, pr: 1, t: 0, lookX: 0, lookZ: 0 };
  let raftShown = -1, poachShown = -1, time = 0;

  function resize(w, h, pr) {
    cam.w = w; cam.h = h; cam.pr = pr; renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    if (composer) { composer.setPixelRatio(pr); composer.setSize(w, h); }
    const a = w / h, t = sstep(0.62, 1.45, a);
    cam.pitch = lerp(0.75, 0.9, t); cam.fov = lerp(62, 37, t);
    const W = lerp(31, 54, t) + clamp(a - 1.8, 0, 0.6) * 12;          // metres of water to each side of you
    cam.dist = W / (Math.tan((cam.fov * Math.PI) / 360) * a);
    camera.fov = cam.fov; camera.aspect = a; camera.updateProjectionMatrix();
    parts.u.uScale.value = (h * pr) / (2 * Math.tan((cam.fov * Math.PI) / 360));
  }

  function toScreen(x, z, y, out) {
    V.set(x, y, z).project(camera); out.x = (V.x * 0.5 + 0.5) * cam.w; out.y = (-V.y * 0.5 + 0.5) * cam.h; out.behind = V.z > 1; return out;
  }

  function splash(x, z, n, power, y = 0.2) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = (2 + Math.random() * 7) * power; parts.emit(x, y, z, Math.cos(a) * s, 3 + Math.random() * 7 * power, Math.sin(a) * s, 0.45 + Math.random() * 0.45, 0.5 + Math.random() * 0.75, 0.2, 0.93, 0.95, 0.92, 0.8, 14, 1.4); }
  }
  function chips(x, z, n, power) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = (3 + Math.random() * 9) * power, k = Math.random(); parts.emit(x, 0.8, z, Math.cos(a) * s, 4 + Math.random() * 8, Math.sin(a) * s, 0.6 + Math.random() * 0.5, 0.5 + k * 0.4, 0.3, 0.75 + k * 0.2, 0.5 + k * 0.2, 0.26, 1, 18, 0.8); }
  }

  function fx(ev, game) {
    for (const e of ev) {
      if (e.type === 'hit') {
        const p = e.power; splash(e.x, e.y, Math.round((lite ? 8 : 16) * p + 4), 0.7 + p * 0.6); if (e.how === 'log' || e.how === 'dead') chips(e.x, e.y, Math.round((lite ? 6 : 12) * p + 3), 0.6 + p * 0.5);
        rings.add(e.x, e.y, 1, 4 + p * 6, 0.4, 1.3, 1.2, 1.0); if (p > 0.8) rings.add(e.x, e.y, 0.5, 2.5 + p * 3, 0.26, 2.0, 1.5, 0.7);
        foam.add(e.x, e.y, 2, 6 + p * 4, 1.6, 0.7, 0.7, 0.66);
        cam.shake = Math.min(1, cam.shake + (e.onMe ? 0.5 + p * 0.4 : e.mine ? 0.28 + p * 0.3 : 0.08));
      } else if (e.type === 'knock') { splash(e.x, e.y, Math.round(3 + e.power * 6), 0.5 + e.power * 0.5); if (e.wood) chips(e.x, e.y, 2, 0.4); }
      else if (e.type === 'sink') { splash(e.x, e.y, lite ? 26 : 50, 1.5); chips(e.x, e.y, lite ? 10 : 22, 1.2); rings.add(e.x, e.y, 1, 16, 0.8, 1.8, 1.6, 1.3); rings.add(e.x, e.y, 1, 9, 0.5, 2.4, 1.5, 0.6); foam.add(e.x, e.y, 4, 14, 3, 0.9, 0.9, 0.85); cam.shake = Math.min(1, cam.shake + (e.me ? 0.9 : 0.5)); cam.kick = 1; }
      else if (e.type === 'gone') { rings.add(e.x, e.y, 0.5, 6, 1.0, 0.9, 0.95, 0.9); foam.add(e.x, e.y, 3, 9, 3.5, 0.8, 0.8, 0.76); }
      else if (e.type === 'bank') { for (let i = 0; i < (lite ? 10 : 20); i++) parts.emit(e.x + (Math.random() - 0.5) * 6, 0.6, e.y + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 2, 4 + Math.random() * 5, (Math.random() - 0.5) * 2, 0.9 + Math.random() * 0.5, 0.75, 0.2, e.mine ? 2.6 : 2.2, e.mine ? 1.9 : 0.5, e.mine ? 0.5 : 0.3, 1, -1.5, 0.6); rings.add(e.x, e.y, 1, 9, 0.7, e.mine ? 2.2 : 1.6, e.mine ? 1.6 : 0.4, 0.4); }
      else if (e.type === 'hook' || e.type === 'snap') { const l = game.logs.find((q) => q.id === e.log); if (l) rings.add(l.x, l.y, 0.5, e.type === 'snap' ? 5 : 3.5, 0.35, 2.0, 1.6, 0.4); }
      else if (e.type === 'sling') { const l = game.logs.find((q) => q.id === e.log); if (l) { for (let i = 0; i < 8; i++) { const k = (Math.random() - 0.5) * l.len; splash(l.x + Math.cos(l.a) * k, l.y + Math.sin(l.a) * k, 1, 0.8); } rings.add(l.x, l.y, 1, 6, 0.35, 1.6, 1.5, 1.2); } }
      else if (e.type === 'boost') { const b = game.boats.find((q) => q.id === e.id); if (b) { const bx = b.x - Math.cos(b.a) * b.c.hl, bz = b.y - Math.sin(b.a) * b.c.hl; splash(bx, bz, lite ? 8 : 16, 1.1); foam.add(bx, bz, 2, 8, 1.8, 0.9, 0.9, 0.85); if (b === game.player) cam.kick = Math.max(cam.kick, 0.6); } }
      else if (e.type === 'spawn') { rings.add(e.boat.x, e.boat.y, 1, 12, 0.9, 1.8, 0.5, 0.3); }
      else if (e.type === 'wind') { const b = game.boats.find((q) => q.id === e.id); if (b) rings.add(b.x, b.y, 1.5, e.log ? 7 : 9, 0.45, 2.6, 0.5, 0.2); }
    }
  }

  function syncBoat(b, alpha, dt, game) {
    let v = boats.get(b.id);
    if (!v) { v = buildBoat(CAST[b.who]); v.wake = 0; v.spray = 0; v.smoke = 0; v.roll = 0; v.pitch = 0; v.ringT = 0; v.lastA = b.a; scene.add(v.group); boats.set(b.id, v); }
    v.seen = true;
    const x = lerp(b.px, b.x, alpha), z = lerp(b.py, b.y, alpha), a = angLerp(b.pa, b.a, alpha), fx_ = Math.cos(a), fz = Math.sin(a), hl = b.c.hl;
    const plane = clamp(b.speed / 16, 0, 1), turn = dt > 0 ? angLerp(0, b.a - b.pa, 1) / TUNE.DT : 0;
    v.roll = lerp(v.roll, clamp(turn * b.speed * 0.014, -0.36, 0.36), 1 - Math.exp(-dt * 8));
    v.pitch = lerp(v.pitch, plane * 0.06 + (b.boostT > 0 ? 0.1 : 0), 1 - Math.exp(-dt * 6));
    let y = 0.02 + swell(x, z, time) * 0.5 + plane * 0.14, pitch = v.pitch + (swell(x + fx_ * 2, z + fz * 2, time) - swell(x - fx_ * 2, z - fz * 2, time)) * 0.1, roll = v.roll;
    if (b.state === 'sinking') { const t = 1 - b.sinkT / 2.6; y -= t * t * 3.6; pitch += t * 0.8; roll += t * 0.45; if (Math.random() < 0.6) parts.emit(x + (Math.random() - 0.5) * hl * 1.6, 0.1, z + (Math.random() - 0.5) * hl * 1.6, 0, 1.5 + Math.random() * 2, 0, 0.5, 0.5, 1.2, 0.85, 0.93, 0.92, 0.7, -0.5, 1); }
    v.group.position.set(x, y, z); E.set(roll, -a, pitch, 'YZX'); v.group.quaternion.setFromEuler(E);
    v.mat.emissive.setScalar(b.flash > 0 ? b.flash * 2.6 : 0);
    v.group.visible = !(b.kind === 'player' && b.inv > 0 && b.state === 'alive' && Math.floor(time * 14) % 2 === 0 && b.flash <= 0);
    v.x = x; v.z = z; v.a = a; v.y = y;
    if (b.state !== 'alive') return;
    // wake: foam off the stern, spray off the bow
    v.wake += b.speed * dt;
    if (v.wake > 1.5 && b.speed > 2) { v.wake = 0; const k = 0.28 + plane * 0.5 + (b.boostT > 0 ? 0.3 : 0); foam.add(x - fx_ * (hl + 0.8), z - fz * (hl + 0.8), 1.6 + b.c.hw, 4.5 + plane * 3 + b.c.hw, 2.2 + plane * 1.4, k, k, k * 0.96); }
    if (b.speed > 8.5) { v.spray += dt * (b.speed - 6) * (lite ? 1.6 : 3.2); while (v.spray > 1) { v.spray -= 1; const sd = Math.random() < 0.5 ? -1 : 1, o = 1.5 + Math.random() * 3; parts.emit(x + fx_ * (hl * 0.7) - fz * sd * 0.8, 0.3, z + fz * (hl * 0.7) + fx_ * sd * 0.8, b.vx * 0.5 - fz * sd * o, 2 + Math.random() * 3.5, b.vy * 0.5 + fx_ * sd * o, 0.45 + Math.random() * 0.3, 0.8 + Math.random() * 0.8, 0.25, 0.93, 0.95, 0.92, 0.7, 13, 1.5); } }
    if (b.boostT > 0) for (let i = 0; i < (lite ? 1 : 2); i++) parts.emit(x - fx_ * (hl + 0.4), 0.5, z - fz * (hl + 0.4), -fx_ * 7 + (Math.random() - 0.5) * 4, 3 + Math.random() * 5, -fz * 7 + (Math.random() - 0.5) * 4, 0.5, 1.4, 0.4, 0.95, 0.96, 0.93, 0.85, 11, 1.2);
    // a holed boat smokes; the tug always does
    const hurt = b.hp < b.maxHp * 0.38;
    if (hurt || v.stackTop) { v.smoke += dt * (hurt ? 9 : 5); while (v.smoke > 1) { v.smoke -= 1; const g = hurt && !v.stackTop ? 0.12 : 0.2, sx = v.stackTop ? v.stackTop[0] : 0.6, sy = v.stackTop ? v.stackTop[1] : 2.6; parts.emit(x + fx_ * sx, sy, z + fz * sx, (Math.random() - 0.5) * 1.5 + 1.2, 2.5 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5 + 0.8, 1.5 + Math.random() * 0.8, 0.9, 3.4, g, g, g * 1.1, hurt ? 0.5 : 0.3, -0.6, 0.5); } }
    // the rev before a charge: red rings pulse under the hull
    if (b.wind > 0) { v.ringT -= dt; if (v.ringT <= 0) { v.ringT = 0.2; rings.add(x, z, b.c.hl * 0.6, b.c.hl * 1.9, 0.32, 2.8, 0.45, 0.15); } }
  }

  let shown = null;
  function frame(game, alpha, dt, view) {
    if (gl.lost) return;
    if (game !== shown) {                 // a new run: last run's boats do not carry over
      shown = game; raftShown = poachShown = -1;
      for (const [id, v] of boats) { scene.remove(v.group); v.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); v.mat.dispose(); boats.delete(id); }
    }
    time += dt; world.U.time.value = time;
    const p = game.player;
    // boats
    for (const v of boats.values()) v.seen = false;
    for (const b of game.boats) if (b.state !== 'sunk') syncBoat(b, alpha, dt, game);
    for (const [id, v] of boats) if (!v.seen) { scene.remove(v.group); v.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); v.mat.dispose(); boats.delete(id); }
    const pv = boats.get(p.id);
    halo.visible = !!pv && p.state === 'alive' && !view.title; if (pv) { halo.position.set(pv.x, 0.09, pv.z); const hs = p.c.hl * 1.55 + Math.sin(time * 3) * 0.15; halo.scale.set(hs, 1, hs); halo.material.opacity = p.boostCd <= 0 ? 0.55 : 0.2; }

    // logs
    let n = 0;
    for (const l of game.logs) {
      if (n >= LOGN) break;
      const x = lerp(l.px, l.x, alpha), z = lerp(l.py, l.y, alpha), a = angLerp(l.pa, l.a, alpha);
      Q.setFromAxisAngle(Y, -a); Q2.setFromAxisAngle(X, l.roll); Q.multiply(Q2);
      const k = l.rad / 0.72; M.compose(V.set(x, 0.16 + swell(x, z, time) * 0.45, z), Q, S.set(l.len / 10, k, k)); logMesh.setMatrixAt(n, M);
      const mine = l.towedBy === p, hot = !l.towedBy && l.speed > 8, t = 0.86 + l.hue * 0.3;
      logMesh.setColorAt(n, COL.setRGB(t * (mine ? 1.25 : 1) + (hot ? 0.5 : 0), t * (mine ? 1.12 : 1) + (hot ? 0.28 : 0), t * 0.95)); n++;
      l._vx = x; l._vz = z;
      if (l.speed > 6.5 && Math.random() < (lite ? 0.25 : 0.5)) { const q = (Math.random() - 0.5) * l.len; foam.add(x + Math.cos(a) * q, z + Math.sin(a) * q, 1.2, 3.6, 1.3, 0.42, 0.42, 0.4); if (l.speed > 11) parts.emit(x + Math.cos(a) * q, 0.4, z + Math.sin(a) * q, l.vx * 0.3 + (Math.random() - 0.5) * 3, 2 + Math.random() * 3, l.vy * 0.3 + (Math.random() - 0.5) * 3, 0.4, 0.9, 0.3, 0.93, 0.95, 0.92, 0.7, 13, 1.5); }
    }
    logMesh.count = n; logMesh.instanceMatrix.needsUpdate = true; if (logMesh.instanceColor) logMesh.instanceColor.needsUpdate = true;

    // tow lines
    let r = 0;
    for (const b of game.boats) {
      if (!b.tow || b.state !== 'alive' || r >= ropes.length) continue;
      const v = boats.get(b.id), l = b.tow.log; if (!v || l._vx === undefined) continue;
      const la = angLerp(l.pa, l.a, alpha), ax = v.x + Math.cos(v.a) * v.postX, az = v.z + Math.sin(v.a) * v.postX, ay = v.y + v.postY;
      const bx = l._vx + Math.cos(la) * b.tow.end * (l.len / 2 - 0.2), bz = l._vz + Math.sin(la) * b.tow.end * (l.len / 2 - 0.2), by = 0.55;
      const d = Math.hypot(bx - ax, bz - az) || 1, sag = clamp((TUNE.ROPE + 0.6 - d) * 0.55, 0, 2.6), nx = -(bz - az) / d, nz = (bx - ax) / d, w = d > TUNE.ROPE - 0.4 ? 0.13 : 0.16;
      const m = ropes[r++], pos = m.geometry.attributes.position.array;
      for (let k = 0; k <= ROPE_N; k++) { const s = k / ROPE_N, px = lerp(ax, bx, s), pz = lerp(az, bz, s), py = Math.max(0.12, lerp(ay, by, s) - sag * 4 * s * (1 - s)); pos[k * 6] = px + nx * w; pos[k * 6 + 1] = py; pos[k * 6 + 2] = pz + nz * w; pos[k * 6 + 3] = px - nx * w; pos[k * 6 + 4] = py; pos[k * 6 + 5] = pz - nz * w; }
      m.geometry.attributes.position.needsUpdate = true; m.visible = true;
    }
    for (; r < ropes.length; r++) ropes[r].visible = false;

    // deadheads bob like corks
    for (let i = 0; i < 12; i++) { const d = game.deads[i]; if (d && d.live) { E.set(Math.sin(time * 1.3 + i) * 0.12, i, Math.cos(time * 1.1 + i * 2) * 0.12); Q.setFromEuler(E); M.compose(V.set(d.x, Math.sin(time * 1.7 + i * 1.3) * 0.25, d.y), Q, S.set(1, 1, 1)); if (Math.random() < 0.02) foam.add(d.x, d.y, 1.2, 3.2, 1.6, 0.35, 0.35, 0.33); } else M.makeScale(0, 0, 0); deadMesh.setMatrixAt(i, M); }
    deadMesh.instanceMatrix.needsUpdate = true;

    // skippers treading water, shaking a fist
    for (let i = 0; i < floaters.length; i++) { const f = game.floaters[i], g = floaters[i]; if (f && f.t < 14) { g.group.visible = true; g.group.position.set(f.x, -0.25 + Math.sin(time * 2.2 + i) * 0.12 - Math.max(0, f.t - 12) * 0.8, f.y); g.group.rotation.set(Math.sin(time * 5 + i) * 0.16, time * 0.5 + i, Math.cos(time * 4.3) * 0.14); g.hat.material.color.set(f.color); } else g.group.visible = false; }

    // the rafts grow as logs come home
    const raft = (count, z0, dir, x0, base) => { for (let i = 0; i < count; i++) { const col = i % 2, row = Math.floor(i / 2) % 6, tier = Math.floor(i / 12); Q.setFromAxisAngle(Y, (i % 3 - 1) * 0.03); M.compose(V.set(x0 + (col ? 5.6 : -5.6) + tier * 0.8, 0.2 + tier * 1.25, z0 + dir * (row * 1.62 + tier * 0.8)), Q, S.set(1.02, 1, 1)); raftMesh.setMatrixAt(base + i, M); raftMesh.setColorAt(base + i, COL.setRGB(0.9 + (i % 4) * 0.06, 0.9, 0.88)); } };
    if (game.raft !== raftShown || game.poachRaft !== poachShown) { raftShown = game.raft; poachShown = game.poachRaft; const a = Math.min(24, raftShown), b = Math.min(24, poachShown); raft(a, MAP.home.y + MAP.home.r * 0.78 + 12, 1, MAP.home.x, 0); raft(b, MAP.poach.y - MAP.poach.r * 0.78 - 13, -1, MAP.poach.x, a); raftMesh.count = a + b; raftMesh.instanceMatrix.needsUpdate = true; if (raftMesh.instanceColor) raftMesh.instanceColor.needsUpdate = true; }

    // the lane a charging boat is about to take
    let ln = 0;
    for (const b of game.boats) { if (ln >= lanes.length) break; if (b.kind !== 'rival' || b.state !== 'alive' || !b.ai || b.ai.mode !== 'ram' || (b.ai.phase !== 1 && !(b.ai.phase === 2 && b.ai.t > 0.85))) continue; const v = boats.get(b.id); if (!v) continue; const L = 40, m = lanes[ln++]; m.visible = true; m.position.set(v.x + Math.cos(v.a) * (L / 2 + b.c.hl), 0.1, v.z + Math.sin(v.a) * (L / 2 + b.c.hl)); m.rotation.y = -v.a - Math.PI / 2; m.scale.set(b.c.hw * 2 + 1.6, 1, L); m.material.opacity = 0.55 + 0.35 * Math.sin(time * 26); }
    for (; ln < lanes.length; ln++) lanes[ln].visible = false;

    parts.update(dt); foam.update(dt, 0.06); rings.update(dt, 0.1);

    // camera: follow you, lead a little toward where you are going, shake when it hurts
    const lead = view.title ? 0 : 0.5, tx = (pv ? pv.x : p.x) + clamp(p.vx * lead, -9, 9), tz = (pv ? pv.z : p.y) + clamp(p.vy * lead, -9, 9) + (view.title ? (camera.aspect > 1 ? 7 : -8) : 0);
    const f = 1 - Math.exp(-dt * (view.snap ? 60 : 3.4)); cam.x = lerp(cam.x, tx, f); cam.z = lerp(cam.z, tz, f);
    const zt = (view.title ? 1.16 : 1) * (1 + clamp(p.speed / 26, 0, 1) * 0.1) * (view.over ? 0.86 : 1) * (view.zoom || 1); cam.zoom = lerp(cam.zoom, zt, 1 - Math.exp(-dt * 2));
    cam.shake = Math.max(0, cam.shake - dt * 1.9); cam.kick = Math.max(0, cam.kick - dt * 2.2);
    const sh = view.calm ? 0 : cam.shake * cam.shake * 1.8, sx = (Math.sin(time * 61) + Math.sin(time * 37.7)) * 0.5 * sh, sz = (Math.cos(time * 53) + Math.sin(time * 41.3)) * 0.5 * sh;
    const D = cam.dist * cam.zoom, cx = cam.x + sx + (view.title ? Math.sin(time * 0.12) * 14 : 0), cz = cam.z + sz;
    camera.position.set(cx, Math.sin(cam.pitch) * D, cz + Math.cos(cam.pitch) * D); camera.lookAt(cx, 0, cz);
    const fv = cam.fov + cam.kick * 2.5; if (Math.abs(camera.fov - fv) > 0.02) { camera.fov = fv; camera.updateProjectionMatrix(); }
    cam.lookX = cx; cam.lookZ = cz;
    // the sun's shadow box rides along with the view
    const sxm = Math.round(cam.x / 2) * 2, szm = Math.round((cam.z - 14) / 2) * 2; world.sun.target.position.set(sxm, 0, szm); world.sun.position.set(sxm + SUN.x * 240, SUN.y * 240, szm + SUN.z * 240); world.sun.target.updateMatrixWorld();
    world.waterU.uChop.value = 0.9 + Math.min(5, game.tide) * 0.07;      // the water gets rougher as the tides come in
    if (composer) composer.render(dt); else renderer.render(scene, camera);
  }

  /* if the phone takes the graphics away (another app, low memory), hold still; when it gives them back, relight and carry on */
  const gl = { lost: false, onLost: null, onBack: null };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl.lost = true; if (gl.onLost) gl.onLost(); });
  canvas.addEventListener('webglcontextrestored', () => { try { world.lightFromSky(); if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true; } catch (err) { /* the arcade guard offers Retry */ } gl.lost = false; if (gl.onBack) gl.onBack(); });
  function dispose() { renderer.dispose(); }
  return { renderer, scene, camera, cam, resize, frame, fx, toScreen, dispose, lite, world, gl, info: () => renderer.info };
}
