/* The fleet, built from triangles: four hulls, each with a roof painted in its skipper's color and mark so you can
   tell who is who from above. Bow is +x. */
import * as THREE from 'three';
import { Geo, rgb, mix, shade, canvasTex } from './geo.js';
import { CLASSES } from './sim.js';
import { PAL } from './world.js';

const MARKS = {
  fish(x) { x.beginPath(); x.ellipse(58, 64, 34, 20, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(90, 64); x.lineTo(116, 42); x.lineTo(116, 86); x.closePath(); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(40, 58, 5, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; },
  boot(x) { x.beginPath(); x.moveTo(44, 22); x.lineTo(76, 22); x.lineTo(76, 74); x.lineTo(104, 84); x.lineTo(104, 104); x.lineTo(44, 104); x.closePath(); x.fill(); },
  bolt(x) { x.beginPath(); x.moveTo(72, 14); x.lineTo(36, 70); x.lineTo(60, 70); x.lineTo(50, 114); x.lineTo(94, 52); x.lineTo(68, 52); x.closePath(); x.fill(); },
  anchor(x) { x.lineWidth = 12; x.lineCap = 'round'; x.beginPath(); x.arc(64, 28, 10, 0, 7); x.stroke(); x.beginPath(); x.moveTo(64, 40); x.lineTo(64, 104); x.stroke(); x.beginPath(); x.moveTo(44, 56); x.lineTo(84, 56); x.stroke(); x.beginPath(); x.arc(64, 70, 36, 0.25, Math.PI - 0.25); x.stroke(); },
  star(x) { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 22 : 52, a = -Math.PI / 2 + (i * Math.PI) / 5; x.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r); } x.closePath(); x.fill(); },
  bird(x) { x.lineWidth = 14; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(14, 58); x.quadraticCurveTo(40, 30, 64, 70); x.quadraticCurveTo(88, 30, 114, 58); x.stroke(); },
  x(x) { x.lineWidth = 20; x.lineCap = 'round'; x.beginPath(); x.moveTo(30, 30); x.lineTo(98, 98); x.moveTo(98, 30); x.lineTo(30, 98); x.stroke(); },
  horns(x) { x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.arc(40, 50, 30, 0.2, Math.PI * 0.95); x.stroke(); x.beginPath(); x.arc(88, 50, 30, Math.PI * 0.05, Math.PI - 0.2); x.stroke(); x.beginPath(); x.arc(64, 84, 14, 0, 7); x.fill(); }
};
const markCache = {};
function markTex(mark, dark) {
  const key = mark + (dark ? 'd' : 'l');
  if (!markCache[key]) markCache[key] = canvasTex(128, 128, (x) => { x.clearRect(0, 0, 128, 128); x.fillStyle = x.strokeStyle = dark ? '#14161a' : '#fffbef'; (MARKS[mark] || MARKS.x)(x); });
  return markCache[key];
}

function hull(g, c, col, opt = {}) {
  const { hl, hw } = c, sx = [-1, -0.55, 0.05, 0.42, 0.75, 1], bm = [0.9, 1, 1, 0.94, 0.6, 0.05], dk = [0.95, 0.95, 1.0, 1.05, 1.2, 1.42], kl = [-0.5, -0.55, -0.55, -0.5, -0.3, 0.45];
  const side = col, low = rgb(opt.bottom || 0x1b1f24), deck = rgb(opt.deck || PAL.cream), rail = shade(col, 0.55);
  const S = sx.map((s, i) => { const x = s * hl, b = bm[i] * hw; return { K: [x, kl[i], 0], CL: [x, -0.05, -b * 0.8], CR: [x, -0.05, b * 0.8], GL: [x, dk[i], -b], GR: [x, dk[i], b] }; });
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[i], b = S[i + 1];
    g.quad(a.CR, b.CR, b.GR, a.GR, shade(side, 0.7), shade(side, 0.7), side, side);
    g.quad(b.CL, a.CL, a.GL, b.GL, shade(side, 0.7), shade(side, 0.7), side, side);
    g.quad(a.K, b.K, b.CR, a.CR, low); g.quad(b.K, a.K, a.CL, b.CL, low);
    g.quad(a.GL, a.GR, b.GR, b.GL, deck);
    // a dark rub rail so the hull edge reads from above
    const up = (p, d) => [p[0], p[1] + 0.09, p[2] + d];
    g.quad(up(a.GR, -0.12), up(a.GR, 0.06), up(b.GR, 0.06), up(b.GR, -0.12), rail); g.quad(up(a.GL, -0.06), up(a.GL, 0.12), up(b.GL, 0.12), up(b.GL, -0.06), rail);
  }
  const t = S[0]; g.quad(t.GL, t.CL, t.CR, t.GR, shade(side, 0.6)); g.tri(t.CL, t.K, t.CR, low);
  return 0.97;                                              // deck height amidships
}

function skipper(g, x, y, z, jacket, toque) {
  g.box(x, y + 0.45, z, 0.5, 0.9, 0.72, rgb(jacket));
  g.ball(x, y + 1.2, z, 0.32, rgb(0xe8b48a), { la: 4, lo: 7 });
  g.ball(x, y + 1.38, z, 0.34, rgb(toque), { la: 3, lo: 7, sy: 0.7 });
}

function fenders(g, c, xs) { const k = rgb(0x15171a); for (const s of xs) for (const sd of [-1, 1]) g.cyl([s * c.hl - 0.38, 0.55, sd * (c.hw + 0.16)], [s * c.hl + 0.38, 0.55, sd * (c.hw + 0.16)], 0.24, 0.24, 6, k, k, { smooth: true }); }

export function buildBoat(cast) {
  const c = CLASSES[cast.cls], g = new Geo(), col = rgb(cast.color), cream = rgb(PAL.cream), glass = rgb(0x1c2b36), steel = rgb(0x2a2f36), yellow = rgb(PAL.rope);
  let roof = { x: 0, y: 0, z: 0, s: 1 }, lamp = [], post;
  if (cast.cls === 'jet') {
    const d = hull(g, c, col);
    g.box(0.75, d + 0.72, 0, 2.5, 1.44, c.hw * 1.5, cream);                                  // wheelhouse
    g.box(2.02, d + 0.95, 0, 0.1, 0.62, c.hw * 1.32, glass); g.box(0.75, d + 0.98, c.hw * 0.76, 2.0, 0.55, 0.06, glass); g.box(0.75, d + 0.98, -c.hw * 0.76, 2.0, 0.55, 0.06, glass);
    g.box(0.7, d + 1.52, 0, 2.95, 0.18, c.hw * 1.78, shade(col, 0.75), col); roof = { x: 0.7, y: d + 1.625, z: 0, s: 2.05 };
    g.box(-1.75, d + 0.04, 0, 1.9, 0.08, c.hw * 1.45, rgb(0x33383d));                        // the work deck
    skipper(g, -1.35, d, 0.35, 0x2b5d8a, cast.color === 0xff6a1a ? 0xf6f1e3 : 0xd13a2a);
    g.tri([3.25, d + 0.5, 0], [2.3, d + 0.18, -0.62], [2.3, d + 0.18, 0.62], rgb(0xfffbef));   // white bow flash, says which way is forward
    for (const s of [-1, 1]) g.box(-c.hl - 0.28, 0.35, s * 0.55, 0.62, 1.0, 0.52, steel, shade(steel, 1.5));
    fenders(g, c, [-0.5, 0.02, 0.4]);
    lamp = [[2.1, d + 1.68, 0.55], [2.1, d + 1.68, -0.55]];
    post = [-c.hl + 0.5, d, 0];
  } else if (cast.cls === 'work') {
    const d = hull(g, c, col, { deck: 0xcfc4ae });
    g.box(1.6, d + 0.8, 0, 2.2, 1.6, c.hw * 1.4, cream);
    g.box(2.72, d + 1.05, 0, 0.1, 0.66, c.hw * 1.22, glass); g.box(1.6, d + 1.1, c.hw * 0.71, 1.7, 0.55, 0.06, glass); g.box(1.6, d + 1.1, -c.hw * 0.71, 1.7, 0.55, 0.06, glass);
    g.box(1.55, d + 1.69, 0, 2.6, 0.18, c.hw * 1.7, shade(col, 0.75), col); roof = { x: 1.55, y: d + 1.795, z: 0, s: 2.1 };
    g.box(-1.5, d + 0.04, 0, 3.4, 0.08, c.hw * 1.6, rgb(0x3a3d3a));
    for (const s of [-1, 1]) g.cyl([-3.1, d, s * c.hw * 0.78], [-2.4, d + 2.7, s * 0.25], 0.11, 0.11, 5, yellow);   // A-frame
    g.cyl([-2.4, d + 2.7, -0.3], [-2.4, d + 2.7, 0.3], 0.11, 0.11, 5, yellow);
    g.box(-0.6, d + 0.45, 0.55, 0.9, 0.8, 0.9, rgb(0x2f6b5a)); g.box(-0.6, d + 0.45, -0.55, 0.9, 0.8, 0.9, rgb(0xb4552a)); g.box(-0.6, d + 1.2, 0, 0.9, 0.7, 0.9, rgb(0x2f6b5a));
    skipper(g, -1.8, d, 0, 0x8a5a1c, 0x2f6b5a);
    g.tri([3.6, d + 0.52, 0], [2.95, d + 0.2, -0.6], [2.95, d + 0.2, 0.6], rgb(0xfffbef));
    g.box(-c.hl - 0.3, 0.35, 0, 0.66, 1.1, 0.7, steel, shade(steel, 1.5));
    fenders(g, c, [-0.62, -0.2, 0.22]);
    lamp = [[2.75, d + 1.85, 0]];
    post = [-c.hl + 0.55, d, 0];
  } else if (cast.cls === 'skiff') {
    const d = hull(g, c, col, { deck: 0x3b4046 });
    g.box(0.35, d + 0.5, 0, 0.8, 1.0, 0.9, cream); g.box(0.74, d + 1.05, 0, 0.08, 0.5, 0.8, glass);
    for (const sx of [-0.25, 0.95]) for (const sz of [-0.62, 0.62]) g.cyl([sx, d, sz], [sx, d + 1.85, sz], 0.05, 0.05, 4, steel);
    g.box(0.35, d + 1.9, 0, 1.7, 0.12, 1.6, shade(col, 0.75), col); roof = { x: 0.35, y: d + 1.975, z: 0, s: 1.45 };
    skipper(g, -0.35, d, 0, 0x1f2937, cast.color);
    g.tri([2.5, d + 0.5, 0], [1.75, d + 0.2, -0.5], [1.75, d + 0.2, 0.5], rgb(0xfffbef));
    g.box(-c.hl - 0.26, 0.4, 0, 0.58, 1.05, 0.55, steel, shade(steel, 1.5));
    lamp = [[1.25, d + 2.0, 0]];
    post = [-c.hl + 0.4, d, 0];
  } else {   // the tug
    const d = hull(g, c, rgb(0x16181d), { bottom: 0x6a2f18, deck: 0x4a4d50 });
    g.box(0, 0.62, c.hw + 0.02, c.hl * 1.5, 0.3, 0.06, rgb(PAL.rust)); g.box(0, 0.62, -c.hw - 0.02, c.hl * 1.5, 0.3, 0.06, rgb(PAL.rust));
    g.box(1.6, d + 1.0, 0, 4.4, 2.0, c.hw * 1.45, rgb(0xd8cfba));
    g.box(2.6, d + 2.7, 0, 2.5, 1.4, c.hw * 1.15, rgb(0xd8cfba));
    g.box(3.88, d + 2.8, 0, 0.1, 0.7, c.hw * 1.02, glass); g.box(2.6, d + 2.85, c.hw * 0.585, 2.0, 0.6, 0.06, glass); g.box(2.6, d + 2.85, -c.hw * 0.585, 2.0, 0.6, 0.06, glass);
    g.box(2.55, d + 3.5, 0, 3.0, 0.2, c.hw * 1.42, rgb(0x5a1410), rgb(0xb3261e)); roof = { x: 2.55, y: d + 3.62, z: 0, s: 2.5 };
    g.cyl([0.2, d + 2.0, 0], [0.2, d + 4.6, 0], 0.72, 0.62, 9, rgb(0xb3261e), rgb(0xb3261e), { smooth: true, capB: rgb(0x0c0c0c) });
    g.cyl([0.2, d + 3.9, 0], [0.2, d + 4.62, 0], 0.74, 0.64, 9, rgb(0x121316), rgb(0x121316), { smooth: true, capB: rgb(0x060606), capA: null });
    for (const s of [-1, 1]) g.cyl([3.3, d + 3.6, s * 1.0], [3.9, d + 4.5, s * 2.1], 0.26, 0.0, 6, rgb(0xe9e1cf), rgb(0xfffbef));      // the horns
    g.box(-3.4, d + 0.5, 0, 1.6, 1.0, 2.0, steel, shade(steel, 1.4));                           // winch
    skipper(g, -1.6, d, 0.9, 0x111318, 0xb3261e);
    fenders(g, c, [-0.8, -0.55, -0.3, -0.05, 0.2, 0.45, 0.68]);
    const k = rgb(0x15171a); for (const sz of [-1.1, 0, 1.1]) g.cyl([c.hl * 0.96, 0.75, sz - 0.3], [c.hl * 0.96, 0.75, sz + 0.3], 0.3, 0.3, 6, k, k, { smooth: true });
    lamp = [[3.95, d + 3.75, 0.7], [3.95, d + 3.75, -0.7]];
    post = [-c.hl + 0.9, d, 0];
  }
  g.cyl(post, [post[0], post[1] + 1.25, post[2]], 0.15, 0.13, 6, yellow, yellow, { capB: rgb(0x15171a) });     // the tow post
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.08, envMapIntensity: 0.9, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g.build(), mat); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  const lightRoof = cast.color > 0xc8c8c8 || cast.color === 0xe9b308 || cast.color === 0xa3e635 || cast.color === 0x38bdf8;
  const mk = new THREE.Mesh(new THREE.PlaneGeometry(roof.s, roof.s).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: markTex(cast.mark, lightRoof), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  mk.position.set(roof.x, roof.y, roof.z); group.add(mk);
  const lg = new Geo(); for (const l of lamp) lg.box(l[0], l[1], l[2], 0.22, 0.2, 0.34, [3.4, 2.9, 1.9]);
  const lamps = new THREE.Mesh(lg.build(), new THREE.MeshBasicMaterial({ vertexColors: true })); group.add(lamps);
  return { group, mat, postY: post[1] + 1.2, postX: post[0], stackTop: cast.cls === 'tug' ? [0.2, 5.6, 0] : null };
}

export function logGeo() {
  const g = new Geo(), bark = rgb(PAL.bark), dark = rgb(PAL.barkDark), cut = rgb(PAL.cut);
  g.cyl([-5, 0, 0], [5, 0, 0], 0.72, 0.72, 10, bark, bark, { smooth: true, capA: cut, capB: cut, facet: (i) => [1, 0.8, 1.08, 0.72, 0.95, 1.12, 0.78, 1, 0.86, 1.05][i % 10] });
  for (const s of [-1, 1]) { g.cyl([s * 5.01, 0, 0], [s * 5.03, 0, 0], 0.42, 0.42, 8, shade(cut, 0.78), shade(cut, 0.78)); g.cyl([s * 5.03, 0, 0], [s * 5.05, 0, 0], 0.16, 0.16, 6, shade(cut, 0.55), shade(cut, 0.55)); }
  g.cyl([1.8, 0.5, 0.3], [2.0, 1.15, 0.55], 0.17, 0.13, 5, dark, bark, { capB: cut }); g.cyl([-2.6, 0.2, -0.6], [-2.7, 0.5, -1.15], 0.15, 0.12, 5, dark, bark, { capB: cut });
  return g.build();
}

export function floaterGroup() {
  const g = new Geo();
  const N = 12; for (let i = 0; i < N; i++) { const a0 = (i / N) * 6.2832, a1 = ((i + 1) / N) * 6.2832, c = i % 3 === 0 ? rgb(0xfffbef) : rgb(0xff5a1f); g.cyl([Math.cos(a0) * 0.8, 0.12, Math.sin(a0) * 0.8], [Math.cos(a1) * 0.8, 0.12, Math.sin(a1) * 0.8], 0.24, 0.24, 6, c, c, { smooth: true, capA: null, capB: null }); }
  g.box(0, 0.35, 0, 0.5, 0.6, 0.7, rgb(0x2b5d8a)); g.ball(0, 0.95, 0, 0.32, rgb(0xe8b48a), { la: 4, lo: 7 });
  g.cyl([0.1, 0.6, 0.35], [0.5, 1.5, 0.75], 0.11, 0.1, 5, rgb(0x2b5d8a)); g.cyl([0.1, 0.6, -0.35], [-0.2, 1.45, -0.85], 0.11, 0.1, 5, rgb(0x2b5d8a));     // arms up, shaking a fist
  const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); m.castShadow = true;
  const hat = new THREE.Mesh(new Geo().ball(0, 1.13, 0, 0.34, [1, 1, 1], { la: 3, lo: 7, sy: 0.7 }).build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  const group = new THREE.Group(); group.add(m); group.add(hat);
  return { group, hat };
}
