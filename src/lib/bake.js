// Turns a character and its look, with its home, into one file for native/pet.cpp. Runs in Node, not in a window.
import * as THREE from 'three';
import { Character } from './character.js'; import { HOMES, buildHome } from './home.js'; import { lookOf } from './species.js'; import { detail } from './sdf.js';

const COARSE = 1.5; // larger triangles than the studio's: on the desktop it is small, and this saves memory
THREE.ColorManagement.enabled = false; // as in stage.js: colours are used exactly as picked
// The paper texture's blotches (noise() in shaders.js), worked out per corner here so the pet needn't for every pixel.
const fract = (x) => x - Math.floor(x), hash = (...p) => { let [x, y, z] = p.map((q) => fract(q * 0.1031)); const d = x * (z + 31.32) + y * (y + 31.32) + z * (x + 31.32); return fract((x + y + 2 * d) * (z + d)); };
const noise = (...p) => { const i = p.map(Math.floor), f = p.map((q, k) => q - i[k]).map((q) => q * q * (3 - 2 * q)); let s = 0; for (let c = 0; c < 8; c++) { const b = [c & 1, (c >> 1) & 1, c >> 2]; s += hash(...i.map((q, k) => q + b[k])) * b.reduce((w, on, k) => w * (on ? f[k] : 1 - f[k]), 1); } return s; };
const blotch = (p) => noise(...p.map((q) => q * 3.3 + 2)) * 0.6 + noise(...p.map((q) => q * 8)) * 0.4;

export function bake(sp, look, coarse = COARSE) {
  detail.k = coarse; const c = new Character(sp); c.setLook({ ...lookOf(sp), ...look });
  const names = Object.keys(c.S.bones), draws = [], blobs = []; let at = 0;
  const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), o = at; blobs.push(b); at += b.length; const pad = -at & 3; if (pad) { blobs.push(Buffer.alloc(pad)); at += pad; } return o; };
  const seen = new Map();
  const mesh = (g, skinned) => {
    if (seen.has(g)) return seen.get(g);
    const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, I = g.index.array, w = skinned ? 22 : 10, b = Buffer.alloc(n * w);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { b.writeInt16LE(Math.round(P[i * 3 + k] * 8192), i * w + k * 2); b.writeInt8(Math.round(N[i * 3 + k] * 127), i * w + 6 + k); }
      b[i * w + 9] = Math.round(blotch([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]) * 255);
      if (skinned) for (let k = 0; k < 4; k++) { b[i * w + 10 + k] = Math.round(g.attributes.aReg.array[i * 4 + k] * 255); b[i * w + 14 + k] = g.attributes.skinIndex.array[i * 4 + k]; b[i * w + 18 + k] = Math.round(g.attributes.skinWeight.array[i * 4 + k] * 255); }
    }
    const r = [put(b), n, put(Uint16Array.from(I)), I.length / 3]; seen.set(g, r); return r;
  };
  const add = (o, attach, rel, W, flags) => {
    const u = o.material.uniforms, m = rel.elements, col = (x) => (x ? [x.value.r, x.value.g, x.value.b] : [0, 0, 0]), basic = !u;
    const f = basic ? [...o.material.color.toArray(), ...Array(9).fill(0)] : [...col(u.cA), ...col(u.cB), ...col(u.cC), ...col(u.cEye)];
    draws.push({ i: [basic ? 100 : o.material.defines.KIND, attach, ...mesh(o.geometry, !!o.isSkinnedMesh), flags], f: [...f, basic ? 0 : u.uPat.value, W, m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14]] });
  };
  const visible = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  c.root.traverse((o) => {
    if (!o.isMesh || o.material.side === THREE.BackSide || !visible(o)) return;
    if (o.isSkinnedMesh) return add(o, 200, new THREE.Matrix4(), 0.032, 0);
    const rel = new THREE.Matrix4(); let q = o, attach = -1;
    for (; q; q = q.parent) {
      if (q === c.collar) { attach = 201; break; } if (q === c.jaw) { attach = 202; break; }
      if (q.isBone) { attach = names.findIndex((n) => c.B[n] === q); break; }
      q.updateMatrix(); rel.premultiply(q.matrix);
    }
    add(o, attach, rel, o.material.uniforms ? 0.022 : 0, 0);
  });
  const own = draws.length; detail.k = coarse > 1 ? coarse * 1.35 : 1; // the home is big and plain, so it needs less
  for (const o of buildHome(sp).children) if (o.material.side !== THREE.BackSide) { o.updateMatrix(); add(o, 203, o.matrix, 0.034, 1); }
  const S = c.S, H = HOMES[sp], rest = names.flatMap((n) => S.bones[n]); while (rest.length < 60) rest.push(0);
  const head = { i: [0x35544550, 0, ['cat', 'duck', 'chicken'].indexOf(sp), names.length, own, draws.length, 0],
    f: [...S.head.c, ...S.head.r, ...S.neck.p, ...(S.beak || [0, 0, 0]), H.front, H.lift, H.half, H.below, ...rest] };
  const size = (r) => 4 * (r.i.length + r.f.length), start = size(head) + draws.reduce((s, d) => s + size(d), 0); head.i[6] = start; head.i[1] = start + at;
  const flat = [head, ...draws].map((r) => Buffer.concat([Buffer.from(Int32Array.from(r.i).buffer), Buffer.from(Float32Array.from(r.f).buffer)]));
  return Buffer.concat([...flat, ...blobs]);
}
