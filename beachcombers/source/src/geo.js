/* A tiny model kit: everything in the cove is built from colored triangles here, no model files.
   Faces get their own normals (a crisp low-poly look) unless a shape asks for smooth ones. */
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(), _col = new THREE.Color();

export function rgb(hex) { _col.set(hex); return [_col.r, _col.g, _col.b]; }   // three converts sRGB hex to linear working space
export function mix(c0, c1, t) { return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t]; }
export function shade(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

export function makeNoise(seed) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const P = new Float32Array(1024); for (let i = 0; i < 1024; i++) P[i] = r();
  const h = (x, y) => P[((x * 73856093) ^ (y * 19349663)) & 1023];
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
  };
  const fbm = (x, y, o = 4) => { let a = 0.5, f = 1, t = 0, m = 0; for (let i = 0; i < o; i++) { t += a * n2(x * f, y * f); m += a; a *= 0.5; f *= 2.03; } return t / m; };
  return { rand: r, n2, fbm };
}

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = null; this.stack = []; }
  push(m) { this.stack.push(this.m); this.m = this.m ? this.m.clone().multiply(m) : m.clone(); return this; }
  pop() { this.m = this.stack.pop() || null; return this; }
  at(x, y, z, ry = 0, s = 1) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s)); return this.push(m); }
  _v(v, col, nrm) {
    _a.set(v[0], v[1], v[2]); if (this.m) _a.applyMatrix4(this.m);
    this.p.push(_a.x, _a.y, _a.z); this.c.push(col[0], col[1], col[2]);
    if (nrm) { _n.set(nrm[0], nrm[1], nrm[2]); if (this.m) _n.transformDirection(this.m); this.n.push(_n.x, _n.y, _n.z); }
  }
  tri(p0, p1, p2, c0, c1 = c0, c2 = c0) {
    _a.set(p0[0], p0[1], p0[2]); _b.set(p1[0], p1[1], p1[2]); _c.set(p2[0], p2[1], p2[2]);
    _b.sub(_a); _c.sub(_a); _n.crossVectors(_b, _c).normalize(); const nn = [_n.x, _n.y, _n.z];
    this._v(p0, c0, nn); this._v(p1, c1, nn); this._v(p2, c2, nn); return this;
  }
  quad(p0, p1, p2, p3, c0, c1 = c0, c2 = c1, c3 = c0) { this.tri(p0, p1, p2, c0, c1, c2); this.tri(p0, p2, p3, c0, c2, c3); return this; }
  /* box centered at cx,cy,cz; top and bottom can be different colors */
  box(cx, cy, cz, sx, sy, sz, col, top = col) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], top);          // top
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.6)); // bottom
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);          // +z
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col);          // -z
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col);          // +x
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);          // -x
    return this;
  }
  /* a tube or cone from a to b. r1 0 makes a cone. smooth gives round shading. */
  cyl(a, b, r0, r1, seg, c0, c1 = c0, opt = {}) {
    const ax = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = ax.length(); ax.normalize();
    const up = Math.abs(ax.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(up, ax).normalize(), v = new THREE.Vector3().crossVectors(ax, u);
    const ring = (base, r, i) => { const t = (i / seg) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t); return [base[0] + (u.x * cs + v.x * sn) * r, base[1] + (u.y * cs + v.y * sn) * r, base[2] + (u.z * cs + v.z * sn) * r]; };
    const slope = (r0 - r1) / (len || 1);
    const nr = (i) => { const t = (i / seg) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t); const n = new THREE.Vector3(u.x * cs + v.x * sn + ax.x * slope, u.y * cs + v.y * sn + ax.y * slope, u.z * cs + v.z * sn + ax.z * slope).normalize(); return [n.x, n.y, n.z]; };
    const C0 = c0, C1 = c1;
    for (let i = 0; i < seg; i++) {
      const p0 = ring(a, r0, i), p1 = ring(a, r0, i + 1), p2 = ring(b, r1, i + 1), p3 = ring(b, r1, i);
      if (opt.facet) { const k = opt.facet(i); c0 = shade(C0, k); c1 = shade(C1, k); }
      if (opt.smooth) {
        const n0 = nr(i), n1 = nr(i + 1);
        this._v(p0, c0, n0); this._v(p1, c0, n1); this._v(p2, c1, n1);
        if (r1 > 0) { this._v(p0, c0, n0); this._v(p2, c1, n1); this._v(p3, c1, n0); }
      } else { if (r1 > 0) this.quad(p0, p1, p2, p3, c0, c0, c1, c1); else this.tri(p0, p1, p2, c0, c0, c1); }
    }
    const capA = opt.capA === undefined ? C0 : opt.capA, capB = opt.capB === undefined ? C1 : opt.capB;
    if (capA && r0 > 0) for (let i = 0; i < seg; i++) this.tri(a, ring(a, r0, i + 1), ring(a, r0, i), capA);
    if (capB && r1 > 0) for (let i = 0; i < seg; i++) this.tri(b, ring(b, r1, i), ring(b, r1, i + 1), capB);
    return this;
  }
  /* a rough ball: lat-long, good enough for heads, buoys and boulders. jitter makes it a rock. */
  ball(cx, cy, cz, r, col, opt = {}) {
    const la = opt.la || 5, lo = opt.lo || 8, j = opt.jitter || 0, rnd = opt.rand || Math.random, sy = opt.sy || 1, top = opt.top || col;
    const pts = [];
    for (let i = 0; i <= la; i++) { const row = []; const ph = (i / la) * Math.PI; for (let k = 0; k < lo; k++) { const th = (k / lo) * Math.PI * 2, rr = r * (1 + (rnd() - 0.5) * j); row.push([cx + Math.sin(ph) * Math.cos(th) * rr, cy + Math.cos(ph) * rr * sy, cz + Math.sin(ph) * Math.sin(th) * rr]); } pts.push(row); }
    for (let k = 0; k < lo; k++) { pts[0][k] = pts[0][0]; pts[la][k] = pts[la][0]; }
    for (let i = 0; i < la; i++) for (let k = 0; k < lo; k++) {
      const k1 = (k + 1) % lo, a = pts[i][k], b = pts[i][k1], c = pts[i + 1][k1], d = pts[i + 1][k];
      const cc = mix(top, col, Math.min(1, i / (la * 0.55)));
      if (i > 0) this.tri(a, b, c, cc); if (i < la - 1) this.tri(a, c, d, cc);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

/* drawings made on the spot: roof marks, signs, soft dots */
let liteTex = false;
export function texturesForPhone(on) { liteTex = !!on; }
export function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  if (liteTex) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; } else t.anisotropy = 4;      // phones skip mipmaps: less GPU memory
  return t;
}
