/* The cove itself: sky, water, islands, the far shore and mountains, the two booms. Built once, all from code.
   Look: storm light on a British Columbia inlet. A low gold sun under a slate cloud deck, dark green water with a
   glitter path, fir-black islands wrapped in haze, and paint as loud as a 1970s marine catalogue. */
import * as THREE from 'three';
import { Geo, rgb, mix, shade, makeNoise, canvasTex, texturesForPhone } from './geo.js';
import { MAP } from './sim.js';

export const SUN = new THREE.Vector3(-0.78, 0.36, -0.52).normalize();
export const PAL = {
  fog: 0xb9ac8f, deep: 0x113a44, shallow: 0x35837a, foam: 0xf3efe2,
  rockWet: 0x24282a, barnacle: 0x9a9686, rock: 0x7d7a70, moss: 0x71853a, floor: 0x35472a,
  fir: 0x173c2b, firTip: 0x3c6b3a, trunk: 0x4b3525, bark: 0x6f4026, barkDark: 0x4a2b1b, cut: 0xe6bd84,
  beach: 0x8f8979, sand: 0xa89f86, drift: 0xb7ab97, plank: 0x8a6a49, shingle: 0x7a5236, tin: 0x4f7564, rust: 0x8a4a22, steel: 0x2a2f36,
  cream: 0xe9e1cf, rope: 0xffd23f
};

/* the coast of an island wobbles a little so no two look stamped out */
export function coast(it, i) {
  const p1 = i * 1.7 + 0.4, p2 = i * 2.9 + 1.1, p3 = i * 4.3 + 2.2;
  return (th) => it.r * 0.985 * (1 + 0.05 * Math.sin(3 * th + p1) + 0.03 * Math.sin(5 * th + p2) + 0.018 * Math.sin(8 * th + p3));
}
const shoreR = (th) => MAP.R + 1.6 + 1.6 * Math.sin(7 * th + 0.6) + 1.1 * Math.sin(13 * th + 2.1);

/* ---------- sky ---------- */
const SKY_VERT = `varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const SKY_FRAG = `
precision highp float; varying vec3 vDir; uniform vec3 uSun; uniform float uTime;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.5, t = 0.0; for(int i=0;i<5;i++){ t += a*noise(p); p = p*2.03 + 7.1; a *= 0.5; } return t; }
void main(){
  vec3 d = normalize(vDir); float h = max(d.y, 0.0); float s = max(dot(d, uSun), 0.0);
  vec3 zen = vec3(0.070, 0.110, 0.165), mid = vec3(0.30, 0.37, 0.42), hor = vec3(0.78, 0.68, 0.50);
  vec3 col = mix(hor, mid, smoothstep(0.0, 0.16, h)); col = mix(col, zen, smoothstep(0.1, 0.75, h));
  // the break in the weather: a band of gold low on the sun side
  float band = exp(-h * 9.0); col += vec3(1.0, 0.56, 0.20) * band * (0.25 + 1.6 * pow(s, 3.0));
  // cloud deck: dark bellies, lit rims toward the sun
  vec2 uv = d.xz / (d.y + 0.22) * 1.25 + vec2(uTime * 0.004, 0.0);
  float c = fbm(uv * 1.6); float cover = smoothstep(0.38, 0.72, c) * smoothstep(0.02, 0.2, h);
  vec3 cloud = mix(vec3(0.11, 0.135, 0.17), vec3(1.0, 0.70, 0.40), pow(s, 2.0) * 0.55 * (1.0 - smoothstep(0.0, 0.5, h)));
  cloud += vec3(1.0, 0.8, 0.55) * smoothstep(0.55, 0.38, c) * cover * pow(s, 4.0) * 0.5;
  col = mix(col, cloud, cover * 0.9);
  col += vec3(1.0, 0.78, 0.50) * pow(s, 60.0) * 1.6;      // glow around the sun
  col += vec3(1.0, 0.90, 0.72) * smoothstep(0.9994, 0.9998, s) * 40.0 * (1.0 - cover);   // the disc
  if (d.y < 0.0) col = mix(col, vec3(0.05, 0.14, 0.15), smoothstep(0.0, -0.08, d.y));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/* ---------- water ---------- */
const WATER_PARS_V = `varying vec3 vWp;`;
const WATER_V = `vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;`;
const WATER_PARS_F = `
varying vec3 vWp; uniform float uTime; uniform sampler2D uShore; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFoam; uniform float uSpan; uniform float uChop; uniform vec3 uGlint; uniform vec3 uSunCol;
float wh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f); return mix(mix(wh(i), wh(i+vec2(1,0)), u.x), mix(wh(i+vec2(0,1)), wh(i+vec2(1,1)), u.x), u.y); }
vec2 waveGrad(vec2 p, float t){
  vec2 g = vec2(0.0); p += 1.6 * sin(p.yx * 0.11 + t * 0.27);
  #define WV(dx, dz, L, A, S) { vec2 d = normalize(vec2(dx, dz)); float k = 6.2831853 / L; g += d * (k * A * cos(dot(d, p) * k + t * S)); }
  WV( 0.90,  0.35, 33.0, 0.30, 1.05)
  WV(-0.42,  0.90, 19.0, 0.19, 1.40)
  WV( 0.70, -0.62, 11.0, 0.105, 1.90)
  WV(-0.82, -0.22,  6.3, 0.060, 2.60)
  WV( 0.22,  1.00,  3.7, 0.034, 3.30)
  WV(-0.60,  0.72,  2.1, 0.019, 4.40)
  return g;
}`;
const WATER_COLOR_F = `
  vec2 wuv = vWp.xz / uSpan + 0.5;
  vec4 shore = texture2D(uShore, wuv);                 // r: shallowness, g: metres to the nearest rock or beach / 24
  float dist = shore.g * 24.0;
  float calm = mix(0.45, 1.0, smoothstep(0.0, 9.0, dist));
  vec2 wgrad = waveGrad(vWp.xz, uTime) * uChop * calm;
  float rip = wn(vWp.xz * 0.9 + uTime * vec2(0.3, 0.17)) - 0.5;
  wgrad += vec2(rip, wn(vWp.zx * 0.9 - uTime * 0.21) - 0.5) * 0.2;
  vec3 wcol = mix(uDeep, uShallow, shore.r * shore.r);
  wcol *= 0.92 + 0.34 * wn(vWp.xz * 0.035 + 3.0);        // slow patches of lighter and darker water
  // foam: a solid lace at the rocks and a few lazy lines washing in
  float lace = smoothstep(2.2, 0.2, dist + rip * 2.4);
  float lines = smoothstep(0.84, 1.0, sin(dist * 1.15 - uTime * 1.3 + rip * 3.0) * 0.5 + 0.5) * smoothstep(6.5, 1.5, dist) * (0.45 + rip);
  float foam = clamp(lace + max(lines, 0.0), 0.0, 1.0);
  wcol = mix(wcol, uFoam, foam * 0.9);
  diffuseColor.rgb = wcol;
  // low sun catching the wavelets that tip toward it: scattered gold, never a solid sheet
  vec3 wNw = normalize(vec3(-wgrad.x, 1.0, -wgrad.y));
  float gdot = max(dot(wNw, uGlint), 0.0);
  float twinkle = smoothstep(0.42, 0.85, wn(vWp.xz * 1.3 + uTime * 0.8)) * smoothstep(0.3, 0.7, wn(vWp.xz * 0.05 + 11.0 + uTime * 0.02));
  vec3 wEm = uSunCol * (pow(gdot, 340.0) * 3.4 * twinkle + pow(gdot, 30.0) * 0.045) * (1.0 - foam);
`;
const WATER_NORMAL_F = `
  vec3 wN = normalize(vec3(-wgrad.x, 1.0, -wgrad.y));
  normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);
`;

function makeShoreTexture() {
  const N = 384, span = (MAP.R + 70) * 2, data = new Uint8Array(N * N * 4);
  const coasts = MAP.islands.map(coast);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N - 0.5) * span, z = ((j + 0.5) / N - 0.5) * span;
    const rad = Math.hypot(x, z);
    let d = rad > MAP.R + 40 ? 99 : shoreR(Math.atan2(z, x)) - rad;     // past the beach it is land, then open water again
    MAP.islands.forEach((it, k) => { const dx = x - it.x, dz = z - it.y; d = Math.min(d, Math.hypot(dx, dz) - coasts[k](Math.atan2(dz, dx))); });
    for (const it of MAP.rocks) d = Math.min(d, Math.hypot(x - it.x, z - it.y) - it.r * 0.9);
    d = Math.max(0, d);
    const o = (j * N + i) * 4;
    data[o] = Math.round(255 * Math.max(0, 1 - d / 16)); data[o + 1] = Math.round(255 * Math.min(1, d / 24)); data[o + 2] = 0; data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, span };
}

/* ---------- scenery ---------- */
function firGeo() {
  const g = new Geo(), trunk = rgb(PAL.trunk), lo = rgb(PAL.fir), hi = rgb(PAL.firTip);
  g.cyl([0, 0, 0], [0, 3.2, 0], 0.34, 0.24, 5, shade(trunk, 0.8), trunk, { capA: null, capB: null });
  g.cyl([0, 2.0, 0], [0, 6.4, 0], 2.5, 0, 7, shade(lo, 0.78), mix(lo, hi, 0.35), { capA: shade(lo, 0.5) });
  g.cyl([0, 4.6, 0], [0, 8.8, 0], 1.95, 0, 7, shade(lo, 0.9), mix(lo, hi, 0.6), { capA: shade(lo, 0.55) });
  g.cyl([0, 7.2, 0], [0, 11.2, 0], 1.3, 0, 6, lo, hi, { capA: shade(lo, 0.6) });
  return g.build();
}

function islandHeight(u, r, n) {       // u: 0 at the middle, 1 at the waterline
  const s = 0.55 + (r / 18) * 0.65;
  if (u > 1) return -1.6 * (u - 1) / 0.2;
  const prof = u > 0.93 ? (1 - u) / 0.07 * 0.55 : u > 0.8 ? 0.55 + (0.93 - u) / 0.13 * 1.25 : u > 0.5 ? 1.8 + (0.8 - u) / 0.3 * 1.3 : 3.1 + (0.5 - u) / 0.5 * 1.5;
  return prof * s + (u < 0.86 ? (n - 0.5) * 1.3 * s : 0);
}

function buildIslands(lite) {
  const g = new Geo(), N = makeNoise(11), trees = [];
  const cW = rgb(PAL.rockWet), cB = rgb(PAL.barnacle), cR = rgb(PAL.rock), cM = rgb(PAL.moss), cF = rgb(PAL.floor), cD = rgb(PAL.drift);
  const ringU = [1.2, 1.0, 0.93, 0.8, 0.62, 0.4, 0.18];
  const colOf = (u, n) => (u >= 1 ? shade(cW, 0.7) : u > 0.93 ? mix(cW, cB, 0.25) : u > 0.8 ? mix(cB, cR, 0.55 + n * 0.4) : u > 0.62 ? mix(cR, cM, 0.35 + n * 0.5) : mix(cM, cF, 0.5 + n * 0.5));
  MAP.islands.forEach((it, idx) => {
    const cf = coast(it, idx), seg = Math.max(14, Math.round(it.r * 1.5));
    const P = (j, k) => { const th = (k / seg) * Math.PI * 2, u = ringU[j], rr = cf(th) * u * (j > 1 ? 1 + (N.n2(idx * 9 + k * 1.7, j * 3.1) - 0.5) * 0.13 : 1); const x = it.x + Math.cos(th) * rr, z = it.y + Math.sin(th) * rr, n = N.n2(x * 0.21 + 40, z * 0.21); return { p: [x, islandHeight(u, it.r, n), z], c: colOf(u, n) }; };
    for (let j = 0; j < ringU.length - 1; j++) for (let k = 0; k < seg; k++) {
      const a = P(j, k), b = P(j, k + 1), c = P(j + 1, k + 1), d = P(j + 1, k);
      g.tri(a.p, d.p, c.p, a.c, d.c, c.c); g.tri(a.p, c.p, b.p, a.c, c.c, b.c);
    }
    const last = ringU.length - 1, top = [it.x, islandHeight(0, it.r, 0.6) + 0.3, it.y];
    for (let k = 0; k < seg; k++) { const a = P(last, k), b = P(last, k + 1); g.tri(a.p, top, b.p, a.c, mix(cM, cF, 0.8), b.c); }
    // bleached driftwood stranded on the rocks
    const drift = Math.max(2, Math.round(it.r / 5));
    for (let q = 0; q < drift; q++) {
      const th = N.rand() * Math.PI * 2, rr = cf(th) * (0.9 + N.rand() * 0.06), len = 3 + N.rand() * 4, ta = th + Math.PI / 2 + (N.rand() - 0.5) * 0.9;
      const x = it.x + Math.cos(th) * rr, z = it.y + Math.sin(th) * rr, y = islandHeight(0.92, it.r, 0.5) + 0.15;
      g.cyl([x - Math.cos(ta) * len / 2, y, z - Math.sin(ta) * len / 2], [x + Math.cos(ta) * len / 2, y + 0.3, z + Math.sin(ta) * len / 2], 0.3, 0.24, 6, shade(cD, 0.8 + N.rand() * 0.25), cD, { smooth: true });
    }
    // firs, thickest in the middle
    const want = Math.round(it.r * it.r * (lite ? 0.075 : 0.115));
    let tries = 0, placed = 0; const mine = [];
    while (placed < want && tries++ < want * 30) {
      const th = N.rand() * Math.PI * 2, u = Math.sqrt(N.rand()) * 0.74, rr = cf(th) * u, x = it.x + Math.cos(th) * rr, z = it.y + Math.sin(th) * rr;
      if (mine.some((t) => Math.hypot(t.x - x, t.z - z) < 2.3)) continue;
      const s = (0.62 + N.rand() * 0.55) * (1.1 - u * 0.35) * (0.8 + it.r / 50);
      mine.push({ x, z }); trees.push({ x, y: islandHeight(u, it.r, N.n2(x * 0.21 + 40, z * 0.21)) - 0.2, z, s, ry: N.rand() * 6.28, tint: 0.72 + N.rand() * 0.5, lean: (N.rand() - 0.5) * 0.1 }); placed++;
    }
  });
  // lone rocks: dark and wet at the waterline, pale on top where the gulls sit
  MAP.rocks.forEach((it, i) => {
    g.ball(it.x, -0.2, it.y, it.r * 0.95, shade(cW, 1.1), { la: 4, lo: 7, jitter: 0.32, rand: N.rand, sy: 0.72, top: mix(cR, cB, 0.6) });
    if (i % 2 === 0) g.ball(it.x + it.r * 0.8, -0.3, it.y + it.r * 0.5, it.r * 0.45, cW, { la: 3, lo: 6, jitter: 0.3, rand: N.rand, sy: 0.8, top: cR });
  });
  return { geo: g.build(), trees };
}

function buildShore(lite) {
  const g = new Geo(), N = makeNoise(5), trees = [], seg = lite ? 72 : 108;
  const cBe = rgb(PAL.beach), cSa = rgb(PAL.sand), cM = rgb(PAL.moss), cF = rgb(PAL.floor), cFar = rgb(0x22382e), cW = rgb(PAL.rockWet);
  const rings = [-10, 0, 5, 14, 34, 70, 130, 230];
  const H = (j, th, x, z) => { const n = N.fbm(Math.cos(th) * 3 + 9, Math.sin(th) * 3 + 2, 3), m = N.fbm(x * 0.012, z * 0.012, 3); return [-2.2, 0, 1.1, 3.2 + n * 3, 10 + n * 12 + m * 6, 24 + n * 26 + m * 14, 44 + n * 44 + m * 30, 70 + n * 60 + m * 50][j]; };
  const colJ = (j, n) => [shade(cW, 0.8), mix(cW, cBe, 0.5), mix(cBe, cSa, n), mix(cSa, cM, 0.6 + n * 0.4), mix(cM, cF, 0.5 + n * 0.5), mix(cF, cFar, 0.4 + n * 0.5), cFar, shade(cFar, 0.85)][j];
  const P = (j, k) => { const th = (k / seg) * Math.PI * 2, r = shoreR(th) + rings[j] * (1 + (j > 2 ? (N.n2(k * 0.9, j * 5.3) - 0.5) * 0.16 : 0)), x = Math.cos(th) * r, z = Math.sin(th) * r, n = N.n2(x * 0.09, z * 0.09); return { p: [x, H(j, th, x, z), z], c: colJ(j, n) }; };
  for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < seg; k++) {
    const a = P(j, k), b = P(j, k + 1), c = P(j + 1, k + 1), d = P(j + 1, k);
    g.tri(a.p, b.p, c.p, a.c, b.c, c.c); g.tri(a.p, c.p, d.p, a.c, c.c, d.c);
  }
  const want = lite ? 420 : 820;
  for (let i = 0; i < want; i++) {
    const th = N.rand() * Math.PI * 2, t = Math.pow(N.rand(), 1.7), off = 9 + t * 150, r = shoreR(th) + off, x = Math.cos(th) * r, z = Math.sin(th) * r;
    if (Math.hypot(x - MAP.home.x, z - MAP.home.y) < 42 && off < 26) continue;
    if (Math.hypot(x - MAP.poach.x, z - MAP.poach.y) < 42 && off < 26) continue;
    const jf = off < 14 ? 2 + (off - 5) / 9 : off < 34 ? 3 + (off - 14) / 20 : off < 70 ? 4 + (off - 34) / 36 : off < 130 ? 5 + (off - 70) / 60 : 6 + (off - 130) / 100;
    const j0 = Math.min(6, Math.floor(jf)), f = jf - j0, y = H(j0, th, x, z) * (1 - f) + H(j0 + 1, th, x, z) * f;
    trees.push({ x, y: y - 0.6, z, s: 0.9 + N.rand() * 0.8 + t * 1.2, ry: N.rand() * 6.28, tint: 0.55 + N.rand() * 0.4 - t * 0.12, lean: 0 });
  }
  return { geo: g.build(), trees };
}

function buildMountains() {
  const g = new Geo(), N = makeNoise(23);
  const layer = (R, base, amp, c0, c1, snow, seed) => {
    const seg = 120, pts = [];
    for (let k = 0; k <= seg; k++) { const th = (k / seg) * Math.PI * 2, n = N.fbm(Math.cos(th) * 2.6 + seed, Math.sin(th) * 2.6 + seed * 0.7, 5), ridge = 1 - Math.abs(2 * N.fbm(Math.cos(th) * 6 + seed * 2, Math.sin(th) * 6, 3) - 1); pts.push({ th, h: base + amp * (0.35 * n + 0.65 * n * ridge) }); }
    for (let k = 0; k < seg; k++) {
      const a = pts[k], b = pts[k + 1], xa = Math.cos(a.th) * R, za = Math.sin(a.th) * R, xb = Math.cos(b.th) * R, zb = Math.sin(b.th) * R;
      const ca = a.h > snow ? mix(c1, [0.9, 0.9, 0.92], Math.min(1, (a.h - snow) / 40)) : c1, cb = b.h > snow ? mix(c1, [0.9, 0.9, 0.92], Math.min(1, (b.h - snow) / 40)) : c1;
      g.quad([xb, -2, zb], [xa, -2, za], [xa, a.h, za], [xb, b.h, zb], c0, c0, ca, cb);
    }
  };
  layer(430, 60, 190, rgb(0x263d3c), rgb(0x34504d), 175, 3);
  layer(640, 110, 330, rgb(0x46606a), rgb(0x5d7a86), 250, 9);
  return g.build();
}

function signTex(lines, bg, fg) {
  return canvasTex(512, 128, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(7, 7, w - 14, h - 14);
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '900 54px "Bowlby One", "Arial Black", Impact, sans-serif'; x.fillText(lines[0], w / 2, lines[1] ? 50 : 66, w - 40);
    if (lines[1]) { x.font = '700 26px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText(lines[1], w / 2, 98, w - 40); }
  });
}

function buildBooms() {
  const g = new Geo(), lit = new Geo();      // lit: the lamps, drawn unlit so they glow
  const plank = rgb(PAL.plank), shingle = rgb(PAL.shingle), tin = rgb(PAL.tin), trunk = rgb(PAL.trunk), cream = rgb(PAL.cream), rust = rgb(PAL.rust), steel = rgb(PAL.steel), cut = rgb(PAL.cut);
  const floats = (z, c1, c2) => { const n = 30; for (let i = 0; i < n; i++) { const th = (i / n) * Math.PI * 2, x = z.x + Math.cos(th) * z.r, zz = z.y + Math.sin(th) * z.r; if (Math.abs(zz - z.y) > z.r * 0.72 && Math.sign(zz - z.y) === Math.sign(z.y)) continue; g.ball(x, 0.1, zz, 0.55, i % 2 ? c1 : c2, { la: 3, lo: 6, sy: 0.9 }); } };
  // your place, south shore: a float, a shack, a lamp in the window
  const H = MAP.home, hy = H.y + H.r * 0.78;
  floats(H, rgb(0xff6a1a), rgb(0xf6f1e3));
  g.box(H.x, 0.35, hy + 5, 30, 0.7, 9, shade(plank, 0.85), plank);
  for (let i = -3; i <= 3; i++) g.cyl([H.x + i * 4.6, -1, hy + 0.3], [H.x + i * 4.6, 2.4 + (i % 2) * 0.5, hy + 0.3], 0.38, 0.32, 6, shade(trunk, 0.7), trunk, { capB: cut });
  g.box(H.x - 7, 2.6, hy + 6, 7.5, 3.8, 5.5, shingle, shingle);
  g.quad([H.x - 11.2, 4.4, hy + 2.8], [H.x - 2.8, 4.4, hy + 2.8], [H.x - 2.8, 6.3, hy + 6], [H.x - 11.2, 6.3, hy + 6], tin);
  g.quad([H.x - 11.2, 6.3, hy + 6], [H.x - 2.8, 6.3, hy + 6], [H.x - 2.8, 4.4, hy + 9.2], [H.x - 11.2, 4.4, hy + 9.2], shade(tin, 0.8));
  g.cyl([H.x - 9, 5.4, hy + 7], [H.x - 9, 7.6, hy + 7], 0.22, 0.22, 5, steel);
  lit.box(H.x - 7, 2.7, hy + 3.2, 2.0, 1.3, 0.12, [3.2, 2.0, 0.8]);                 // the warm window, facing the water
  g.cyl([H.x + 3, 0.7, hy + 2.2], [H.x + 3, 5.2, hy + 2.2], 0.12, 0.12, 5, steel); lit.ball(H.x + 3, 5.4, hy + 2.2, 0.36, [4.0, 2.7, 1.1], { la: 3, lo: 6 });
  g.cyl([H.x + 10, 0.7, hy + 6], [H.x + 10, 8.4, hy + 6], 0.1, 0.1, 5, cream);
  g.quad([H.x + 10, 8.3, hy + 6], [H.x + 13.4, 7.7, hy + 6], [H.x + 13.4, 6.7, hy + 6], [H.x + 10, 6.5, hy + 6], rgb(0xff6a1a));
  for (let i = 0; i < 4; i++) g.box(H.x + 6 + (i % 2) * 1.5, 1.1 + Math.floor(i / 2) * 0.8, hy + 7.6, 1.3, 0.75, 1.3, rgb(0x2f6b5a));
  // the poachers, north shore: a rusty barge, a crane, a fire in a drum
  const Pz = MAP.poach, py = Pz.y - Pz.r * 0.78;
  floats(Pz, rgb(0x1b1d22), rgb(0xd13a2a));
  g.box(Pz.x, 0.9, py - 5.5, 32, 2.6, 10, rust, shade(steel, 1.4));
  g.box(Pz.x + 9, 3.9, py - 6.5, 6, 3.4, 5, steel, shade(steel, 0.7));
  lit.box(Pz.x + 9, 4.3, py - 3.95, 3.6, 0.9, 0.1, [2.6, 0.6, 0.25]);
  g.cyl([Pz.x - 8, 2.2, py - 6], [Pz.x - 8, 9.5, py - 6], 0.35, 0.28, 6, shade(rust, 0.8));
  g.cyl([Pz.x - 8, 9.2, py - 6], [Pz.x - 1, 6.4, py - 1.5], 0.24, 0.18, 5, shade(rust, 0.9));
  g.cyl([Pz.x - 1, 6.4, py - 1.5], [Pz.x - 1, 3.0, py - 1.5], 0.05, 0.05, 4, steel);
  g.cyl([Pz.x + 1.5, 2.2, py - 2.6], [Pz.x + 1.5, 3.5, py - 2.6], 0.55, 0.55, 8, shade(steel, 1.2), shade(steel, 1.2), { capB: null });
  lit.ball(Pz.x + 1.5, 3.6, py - 2.6, 0.5, [4.5, 1.7, 0.4], { la: 3, lo: 6 });
  g.cyl([Pz.x + 14, 2.2, py - 8], [Pz.x + 14, 10, py - 8], 0.1, 0.1, 5, steel);
  g.quad([Pz.x + 14, 9.9, py - 8], [Pz.x + 17.6, 9.3, py - 8], [Pz.x + 17.6, 8.1, py - 8], [Pz.x + 14, 7.9, py - 8], rgb(0x15161a));
  return { geo: g.build(), lit: lit.build() };
}

export function buildWorld(renderer, opts) {
  const lite = !!opts.lite, scene = new THREE.Scene(); texturesForPhone(lite);
  scene.fog = new THREE.FogExp2(PAL.fog, 0.0021);
  const U = { time: { value: 0 } };

  // sky, and the same sky folded into a light probe so every surface is lit by it
  const skyU = { uSun: { value: SUN }, uTime: U.time };
  const skyMat = new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  const es = new THREE.Scene(); let envRT = null;
  es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ uniforms: { uSun: { value: SUN }, uTime: { value: 0 } }, vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: SKY_FRAG.replace('* 40.0 *', '* 9.0 *'), side: THREE.BackSide })));
  const lightFromSky = () => { const pm = new THREE.PMREMGenerator(renderer), old = envRT; envRT = pm.fromScene(es, 0.02, 0.5, 200); scene.environment = envRT.texture; scene.environmentIntensity = 0.95; pm.dispose(); if (old) old.dispose(); };
  lightFromSky();

  const sun = new THREE.DirectionalLight(0xffcb94, 4.4); sun.position.copy(SUN).multiplyScalar(220); scene.add(sun); scene.add(sun.target);
  scene.add(new THREE.HemisphereLight(0x8fa8ba, 0x1d3a37, 0.8));
  if (opts.shadows) {
    sun.castShadow = true; const sc = sun.shadow.camera, half = lite ? 70 : 95;
    sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 20; sc.far = 520;
    sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35;
  }

  // water
  const shore = makeShoreTexture();
  const wU = { uTime: U.time, uShore: { value: shore.tex }, uDeep: { value: new THREE.Color(PAL.deep) }, uShallow: { value: new THREE.Color(PAL.shallow) }, uFoam: { value: new THREE.Color(PAL.foam) }, uSpan: { value: shore.span }, uChop: { value: 1.0 }, uGlint: { value: new THREE.Vector3(SUN.x, SUN.y + 2.2, SUN.z).normalize() }, uSunCol: { value: new THREE.Color(1.0, 0.66, 0.30) } };
  const waterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.13, metalness: 0.0, envMapIntensity: 1.15 });
  waterMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + WATER_PARS_V).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WATER_V);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + WATER_PARS_F)
      .replace('#include <map_fragment>', WATER_COLOR_F)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.9, foam);')
      .replace('#include <normal_fragment_maps>', WATER_NORMAL_F)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += wEm;');
  };
  waterMat.customProgramCacheKey = () => 'bc-water';
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 1, 1).rotateX(-Math.PI / 2), waterMat); water.receiveShadow = true; water.renderOrder = -5; scene.add(water);

  // land
  const landMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.5 });
  const isl = buildIslands(lite), islands = new THREE.Mesh(isl.geo, landMat); islands.castShadow = true; islands.receiveShadow = true; scene.add(islands);
  const sh = buildShore(lite), shoreMesh = new THREE.Mesh(sh.geo, landMat); shoreMesh.receiveShadow = true; scene.add(shoreMesh);
  const mtn = new THREE.Mesh(buildMountains(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide })); scene.add(mtn);

  const fir = firGeo(), treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.35 });
  const plant = (list, shadow) => {
    const im = new THREE.InstancedMesh(fir, treeMat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    list.forEach((t, i) => { e.set(t.lean, t.ry, t.lean * 0.6); q.setFromEuler(e); m.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s, t.s * (0.9 + (i % 5) * 0.06), t.s)); im.setMatrixAt(i, m); c.setRGB(t.tint, t.tint * (0.96 + (i % 3) * 0.04), t.tint * 0.92); im.setColorAt(i, c); });
    im.castShadow = shadow; im.receiveShadow = false; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; scene.add(im); return im;
  };
  plant(isl.trees, true); plant(sh.trees, false);

  const bm = buildBooms(), propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05, envMapIntensity: 0.6, side: THREE.DoubleSide });
  const props = new THREE.Mesh(bm.geo, propMat); props.castShadow = true; props.receiveShadow = true; scene.add(props);
  const lamps = new THREE.Mesh(bm.lit, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true, fog: false })); scene.add(lamps);
  // signs
  const sign = (tex, x, y, z, w, h, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; m.rotation.x = -0.5; scene.add(m); return m; };
  const hy = MAP.home.y + MAP.home.r * 0.78, py = MAP.poach.y - MAP.poach.r * 0.78;
  sign(signTex(['DOGFISH SALVAGE', 'YOUR BOOM. BRING LOGS.'], '#f6efdc', '#c2410c'), MAP.home.x + 5.5, 3.4, hy + 1.2, 12, 3, 0);
  sign(signTex(['FINDERS KEEPERS LTD', 'NO QUESTIONS ASKED'], '#17181c', '#e5484d'), MAP.poach.x - 2, 5.2, py - 0.3, 12, 3, 0);

  return { scene, sun, water, waterMat, waterU: wU, U, lite, lightFromSky };
}
