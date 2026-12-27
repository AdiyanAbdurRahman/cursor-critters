// Where each character goes to bed. Built in the same clay, ink and sticker style.
// Units match the characters; the origin is the middle of the bed, and the front faces +z.
import * as THREE from 'three';
import { meshParts } from './sdf.js';
import { shared, toon, ink } from './shaders.js';

const { sin, cos, PI } = Math;
const roof = (w, y, z, d, t = 0.075, a = 0.62) => [-1, 1].map((s) => ({ s: 'box', p: [s * w * 0.5, y, z], r: [w * 0.66, t, d], rd: 0.06, e: [0, 0, -s * a], k: 0.05 }));
const nest = (R, y, r) => [{ s: 'tor', p: [0, y, 0], R, r, sy: 1.0, sz: 0.94, k: 0.1 }, { s: 'tor', p: [0, y * 0.45, 0], R: R * 0.94, r: r * 0.95, sz: 0.94, k: 0.12 }, { s: 'ell', p: [0, 0.07, 0], r: [R * 0.95, 0.1, R * 0.9], k: 0.1 }];
const twigs = (R, y, n, seed) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI + seed, b = a + 0.32, r = R + 0.03, up = 0.05 * sin(i * 2.4); return { s: 'cone', a: [cos(a) * r, y + 0.13 + up, sin(a) * r * 0.94], b: [cos(b) * (r + 0.17), y + 0.2 - up, sin(b) * (r + 0.13) * 0.94], ra: 0.04, rb: 0.02, k: 0.02 }; });

export const HOMES = {
  // front: where it stops before going in. lift: bed height. w/below: room it needs on screen
  cat: { front: 1.45, lift: 0.1, half: 1.6, below: 1.35, top: 2.5, items: [
    { kind: 0, a: '#ffe6bd', cell: 0.045, parts: [
      { s: 'gable', p: [0, 0, -0.42], w: 1.06, apex: 2.12, slope: 0.62, d: 0.86, k: 0.05 },
      { s: 'gable', p: [0, 0.1, -0.36], w: 0.94, apex: 1.92, slope: 0.62, d: 0.8, sub: true, k: 0.04 },
      { s: 'cone', a: [0, 0.2, 0.4], b: [0, 0.68, 0.4], ra: 0.78, rb: 0.78, sub: true, k: 0.04 } ] },
    { kind: 7, a: '#f0604d', b: '#c93e3c', cell: 0.045, parts: roof(1.16, 1.78, -0.36, 1.04) },
    { kind: 0, a: '#ff9db0', cell: 0.035, parts: [{ s: 'cone', a: [0, 1.76, 0.5], b: [0, 1.76, 0.56], ra: 0.11, rb: 0.11, k: 0.04 }, ...[-1, 0, 1].map((t) => ({ s: 'ell', p: [t * 0.13, 1.92 - Math.abs(t) * 0.05, 0.56], r: [0.055, 0.065, 0.05], k: 0.02 }))] },
    { kind: 0, a: '#a78be0', cell: 0.04, parts: [{ s: 'ell', p: [0, 0.07, 0.12], r: [0.86, 0.1, 0.84], k: 0.05 }] },
    { kind: 0, a: '#7f5fc4', cell: 0.035, parts: [{ s: 'tor', p: [0, 0.1, 0.12], R: 0.84, r: 0.095, sz: 0.98, k: 0.05 }] },
  ] },
  duck: { front: 1.5, lift: 0.13, half: 1.6, below: 1.2, top: 2.2, items: [
    { kind: 0, a: '#8fd6f2', cell: 0.05, parts: [{ s: 'ell', p: [0.1, 0.0, 0.05], r: [1.5, 0.05, 1.3], k: 0.05 }] },
    { kind: 8, a: '#d9b46a', b: '#a87f3e', cell: 0.045, parts: nest(0.76, 0.24, 0.17) },
    { kind: 0, a: '#b9c65a', cell: 0.035, parts: twigs(0.76, 0.26, 15, 0.2) },
    { kind: 0, a: '#5aa353', cell: 0.035, parts: [[-0.95, -0.62, 1.7, -0.1], [-0.72, -0.9, 2.05, 0.05], [0.82, -0.82, 1.85, 0.12], [1.08, -0.5, 1.4, 0.2], [-1.15, -0.35, 1.15, -0.22]].map(([x, z, h, l]) => ({ s: 'cone', a: [x, 0, z], b: [x + l, h, z], ra: 0.055, rb: 0.03, k: 0.03 })) },
    { kind: 0, a: '#8a5432', cell: 0.035, parts: [[-1.05, -0.62, 1.55, -0.02], [-0.67, -0.9, 1.88, 0.01], [0.94, -0.82, 1.7, 0.02]].map(([x, z, h, l]) => ({ s: 'cone', a: [x, h - 0.17, z], b: [x + l, h + 0.13, z], ra: 0.1, rb: 0.1, k: 0.03 })) },
  ] },
  chicken: { front: 1.45, lift: 0.14, half: 1.55, below: 1.2, top: 2.5, items: [
    { kind: 9, a: '#c98a52', b: '#93592f', cell: 0.045, parts: [
      { s: 'gable', p: [0, 0, -0.5], w: 1.02, apex: 2.24, slope: 0.62, d: 0.5, k: 0.05 },
      { s: 'gable', p: [0, 0.05, -0.28], w: 0.88, apex: 2.02, slope: 0.62, d: 0.58, sub: true, k: 0.04 } ] },
    { kind: 7, a: '#4fae8c', b: '#2f8067', cell: 0.045, parts: roof(1.12, 1.9, -0.46, 0.68) },
    { kind: 8, a: '#f5cf62', b: '#cf9a30', cell: 0.045, parts: nest(0.72, 0.24, 0.18) },
    { kind: 0, a: '#ffe08a', cell: 0.035, parts: twigs(0.72, 0.26, 17, 0.5) },
    { kind: 0, a: '#fff6ea', cell: 0.035, parts: [{ s: 'ell', p: [1.02, 0.2, 0.72], r: [0.16, 0.2, 0.16], k: 0.03 }] },
  ] },
};

const cache = {};
export function buildHome(sp) {
  if (cache[sp]) return cache[sp];
  const g = new THREE.Group(), sh = shared(); sh.uW.value = 0.034; const line = ink(sh);
  for (const it of HOMES[sp].items) {
    const geo = meshParts(it.parts, it.cell), m = toon(sh, it.kind, it.a, it.b || '#fff'); m.uniforms.uPat.value = 1;
    g.add(new THREE.Mesh(geo, m), new THREE.Mesh(geo, line));
  }
  g.userData = { ...HOMES[sp], sh }; return (cache[sp] = g);
}
