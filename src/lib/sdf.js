// Soft-shape modeller: describes a body as blended blobs, then meshes it (surface nets)
// and works out which bone each vertex should follow.
import * as THREE from 'three';

const rot = (e) => {
  if (!e) return null;
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(e[0], e[1], e[2])).transpose();
  return m.elements;
};

function prep(q) {
  const o = { ...q, m: rot(q.e), k: q.k ?? 0.08 };
  if (q.s === 'cone') {
    const [ax, ay, az] = q.a, [bx, by, bz] = q.b;
    o.d = [bx - ax, by - ay, bz - az];
    o.l2 = o.d[0] ** 2 + o.d[1] ** 2 + o.d[2] ** 2 || 1e-6;
  }
  return o;
}

let lastH = 0;
function dist(o, x, y, z) {
  if (o.s === 'cone') {
    const px = x - o.a[0], py = y - o.a[1], pz = z - o.a[2];
    let h = (px * o.d[0] + py * o.d[1] + pz * o.d[2]) / o.l2;
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    lastH = h;
    const qx = px - o.d[0] * h, qy = py - o.d[1] * h, qz = pz - o.d[2] * h;
    return Math.sqrt(qx * qx + qy * qy + qz * qz) - (o.ra + (o.rb - o.ra) * h);
  }
  let px = x - o.p[0], py = y - o.p[1], pz = z - o.p[2];
  if (o.m) {
    const m = o.m;
    const a = m[0] * px + m[4] * py + m[8] * pz, b = m[1] * px + m[5] * py + m[9] * pz, c = m[2] * px + m[6] * py + m[10] * pz;
    px = a; py = b; pz = c;
  }
  if (o.s === 'ell') {
    const [a, b, c] = o.r;
    const k0 = Math.sqrt((px / a) ** 2 + (py / b) ** 2 + (pz / c) ** 2);
    const k1 = Math.sqrt((px / (a * a)) ** 2 + (py / (b * b)) ** 2 + (pz / (c * c)) ** 2);
    return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
  }
  if (o.s === 'tor') {
    const sx = o.sx || 1, sz = o.sz || 1;
    const q = Math.hypot(px / sx, pz / sz) - o.R;
    return Math.hypot(q, py / (o.sy || 1)) - o.r;
  }
  if (o.s === 'box') {
    const rd = o.rd || 0.03;
    const qx = Math.abs(px) - o.r[0] + rd, qy = Math.abs(py) - o.r[1] + rd, qz = Math.abs(pz) - o.r[2] + rd;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - rd;
  }
  if (o.s === 'gable') { // house-shaped block, base at y = 0
    const ax = Math.abs(px), t = o.slope, k = 0.07, sm = (a, b) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + (h * h * k) / 4; };
    return sm(sm(ax - o.w, ax * Math.sin(t) + (py - o.apex) * Math.cos(t)), sm(-py, Math.abs(pz) - o.d));
  }
  return 1e3;
}

function field(parts, x, y, z) {
  let d = 1e3;
  for (let i = 0; i < parts.length; i++) {
    const o = parts[i], e = dist(o, x, y, z), k = o.k;
    if (o.sub) { d = Math.max(d, -e); continue; } // carve out
    const h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * h * k * (1 / 6);
  }
  return d;
}

function bounds(parts) {
  const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
  const add = (p, r) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); } };
  for (const o of parts) {
    if (o.sub) continue;
    if (o.s === 'gable') { add([o.p[0], o.p[1], o.p[2]], 0); add([o.p[0] - o.w, 0, o.p[2] - o.d], 0.02); add([o.p[0] + o.w, o.apex, o.p[2] + o.d], 0.02); }
    else if (o.s === 'cone') { add(o.a, o.ra); add(o.b, o.rb); }
    else if (o.s === 'tor') add(o.p, (o.R + o.r) * Math.max(o.sx || 1, o.sz || 1));
    else if (o.s === 'box') add(o.p, Math.hypot(...o.r));
    else add(o.p, Math.max(...o.r));
  }
  return [lo, hi];
}

export const detail = { k: 1 }; // the native pet asks for coarser models
// boneIndex: map name -> index for skinned meshes, or null for rigid ones
export function meshParts(rawParts, cell, boneIndex = null) {
  cell *= detail.k;
  const parts = rawParts.map(prep);
  const [lo, hi] = bounds(parts);
  const pad = cell * 2.5;
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i] + 2 * pad) / cell) + 1);
  const [nx, ny, nz] = n, ox = lo[0] - pad, oy = lo[1] - pad, oz = lo[2] - pad;
  const g = new Float32Array(nx * ny * nz);
  // Sample coarsely by skipping cells the field proves are far from the surface.
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) {
    let skip = 0, v = 0;
    for (let a = 0; a < nx; a++, i++) {
      if (skip > 0) { skip--; g[i] = v; continue; }
      v = field(parts, ox + a * cell, oy + j * cell, oz + k * cell);
      g[i] = v;
      skip = Math.max(0, Math.floor((Math.abs(v) * 0.5) / cell) - 2);
    }
  }
  const id = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], idx = [];
  const at = (a, b, c) => a + nx * (b + ny * c);
  for (let c = 0; c < nz - 1; c++) for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
    let mask = 0, cnt = 0, sx = 0, sy = 0, sz = 0;
    const v = [];
    for (let q = 0; q < 8; q++) {
      const w = g[at(a + (q & 1), b + ((q >> 1) & 1), c + (q >> 2))];
      v.push(w); if (w < 0) mask |= 1 << q;
    }
    if (mask === 0 || mask === 255) continue;
    for (let q = 0; q < 8; q++) for (let ax = 1; ax < 8; ax <<= 1) {
      if (q & ax) continue;
      const r = q | ax;
      if ((v[q] < 0) === (v[r] < 0)) continue;
      const t = v[q] / (v[q] - v[r]);
      sx += (q & 1) + (ax === 1 ? t : 0); sy += ((q >> 1) & 1) + (ax === 2 ? t : 0); sz += (q >> 2) + (ax === 4 ? t : 0);
      cnt++;
    }
    id[at(a, b, c)] = pos.length / 3;
    pos.push(ox + (a + sx / cnt) * cell, oy + (b + sy / cnt) * cell, oz + (c + sz / cnt) * cell);
  }
  const quad = (p, q, r, s, flip) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; flip ? idx.push(p, r, q, p, s, r) : idx.push(p, q, r, p, r, s); };
  for (let c = 1; c < nz - 1; c++) for (let b = 1; b < ny - 1; b++) for (let a = 1; a < nx - 1; a++) {
    const v0 = g[at(a, b, c)] < 0;
    if (v0 !== g[at(a + 1, b, c)] < 0) quad(id[at(a, b - 1, c - 1)], id[at(a, b, c - 1)], id[at(a, b, c)], id[at(a, b - 1, c)], !v0);
    if (v0 !== g[at(a, b + 1, c)] < 0) quad(id[at(a - 1, b, c - 1)], id[at(a - 1, b, c)], id[at(a, b, c)], id[at(a, b, c - 1)], !v0);
    if (v0 !== g[at(a, b, c + 1)] < 0) quad(id[at(a - 1, b - 1, c)], id[at(a, b - 1, c)], id[at(a, b, c)], id[at(a - 1, b, c)], !v0);
  }
  const N = pos.length / 3, P = new Float32Array(pos), nor = new Float32Array(N * 3);
  const e = 0.004;
  const reg = new Float32Array(N * 4), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
  const nb = boneIndex ? Object.keys(boneIndex).length : 0, acc = new Float32Array(nb);
  for (let i = 0; i < N; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx, gy, gz;
    for (let it = 0; it < 2; it++) {
      const f = field(parts, x, y, z);
      gx = field(parts, x + e, y, z) - field(parts, x - e, y, z);
      gy = field(parts, x, y + e, z) - field(parts, x, y - e, z);
      gz = field(parts, x, y, z + e) - field(parts, x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      const s = Math.max(-cell, Math.min(cell, f)) * 0.8;
      if (it === 0) { x -= gx * s; y -= gy * s; z -= gz * s; }
    }
    P.set([x, y, z], i * 3); nor.set([gx, gy, gz], i * 3);
    // regions + weights
    acc.fill(0);
    let tot = 0, tail = 0, tw = 0; const rg = [0, 0, 0, 0];
    for (const o of parts) {
      const d = dist(o, x, y, z), h = lastH, w = Math.exp(-Math.max(d, -0.12) / 0.035);
      tot += w;
      if (o.reg === 'head') rg[0] += w;
      if (o.reg === 'ear') { rg[2] += w; }
      if (o.reg === 'leg') rg[3] += w;
      if (o.t) { tail += w * (o.t[0] + (o.t[1] - o.t[0]) * h); tw += w; }
      if (boneIndex) acc[boneIndex[o.bone]] += Math.exp(-Math.max(d, -0.12) / (o.soft || 0.055)) * (o.wt || 1);
    }
    reg.set([rg[0] / tot, (tail / (tw || 1)) * (tw / tot), rg[2] / tot, rg[3] / tot], i * 4);
    if (boneIndex) {
      const ord = [...acc.keys()].sort((p, q) => acc[q] - acc[p]).slice(0, 4);
      let s = 0; for (const b of ord) s += acc[b];
      ord.forEach((b, j) => { si[i * 4 + j] = b; sw[i * 4 + j] = acc[b] / (s || 1); });
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aReg', new THREE.BufferAttribute(reg, 4));
  if (boneIndex) {
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 10);
  return geo;
}
