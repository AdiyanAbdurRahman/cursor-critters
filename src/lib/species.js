// Body plans, colours, patterns and ready-made looks.
const mir = (f) => [f(-1), f(1)];

export const SPECIES = {
  cat: {
    name: 'Cat', kind: 1,
    head: { c: [0, 1.38, 0.34], r: [0.64, 0.54, 0.54], pivot: [0, 1.04, 0.2] },
    bones: {
      body: [0, 0.55, -0.1], head: [0, 1.04, 0.2],
      f0: [-0.23, 0.52, 0.24], f1: [0.23, 0.52, 0.24], f2: [-0.23, 0.52, -0.42], f3: [0.23, 0.52, -0.42],
      p0: [-0.23, 0.09, 0.24], p1: [0.23, 0.09, 0.24], p2: [-0.23, 0.09, -0.42], p3: [0.23, 0.09, -0.42],
      ear0: [-0.36, 1.68, 0.32], ear1: [0.36, 1.68, 0.32],
      t0: [0, 0.68, -0.58], t1: [0, 0.75, -0.78], t2: [0, 0.82, -0.98], t3: [0, 0.89, -1.18], t4: [0, 0.96, -1.38],
    },
    parts: [
      { s: 'ell', p: [0, 0.6, -0.12], r: [0.37, 0.34, 0.54], bone: 'body', k: 0.1 },
      { s: 'ell', p: [0, 0.72, 0.16], r: [0.32, 0.34, 0.3], bone: 'body', k: 0.16 },
      { s: 'ell', p: [0, 1.38, 0.34], r: [0.64, 0.54, 0.54], bone: 'head', k: 0.06, reg: 'head' },
      { s: 'ell', p: [0, 1.22, 0.74], r: [0.24, 0.14, 0.15], bone: 'head', k: 0.16, reg: 'head' },
      ...mir((s) => ({ s: 'cone', a: [s * 0.4, 1.64, 0.32], b: [s * 0.5, 2.02, 0.3], ra: 0.2, rb: 0.06, bone: s < 0 ? 'ear0' : 'ear1', k: 0.1, reg: 'ear' })),
      ...[0, 1, 2, 3].flatMap((i) => {
        const x = i % 2 ? 0.23 : -0.23, z = i < 2 ? 0.24 : -0.42;
        return [
          { s: 'cone', a: [x, 0.5, z], b: [x, 0.14, z], ra: 0.16, rb: 0.125, bone: 'f' + i, k: 0.1, reg: 'leg' },
          { s: 'ell', p: [x, 0.105, z + 0.06], r: [0.15, 0.11, 0.18], bone: 'p' + i, k: 0.08, reg: 'leg' },
        ];
      }),
      ...[0, 1, 2, 3, 4].map((i) => ({ s: 'cone', a: [0, 0.68 + 0.07 * i, -0.58 - 0.2 * i], b: [0, 0.75 + 0.07 * i, -0.78 - 0.2 * i], ra: 0.1 + 0.006 * i, rb: 0.106 + 0.006 * i, bone: 't' + i, k: 0.05, t: [i / 5, (i + 1) / 5], soft: 0.04 })),
    ],
    neck: { p: [0, 0.93, 0.24], R: 0.35, tilt: 0.36, sx: 1, sz: 0.95 },
    hat: { p: [0, 1.9, 0.26], rx: -0.1, s: 1 }, eye: { x: 0.49, y: 0.05, r: 0.27 },
    patterns: ['Plain', 'Tabby', 'Tuxedo', 'Calico', 'Points', 'Light belly'],
    colors: { a: 'Fur', b: 'Markings', c: 'Belly and muzzle', eye: 'Eyes' },
    looks: [
      { name: 'Marmalade', pat: 1, a: '#ffa94a', b: '#e06a22', c: '#fff1dc', eye: '#8ccf5a', neck: 'bell', neckC: '#2f7fe0' },
      { name: 'Domino', pat: 2, a: '#4a4660', b: '#2b2838', c: '#ffffff', eye: '#ffd23e', neck: 'bow', neckC: '#ef4056' },
      { name: 'Patches', pat: 3, a: '#fff8ee', b: '#f79a3e', c: '#ffffff', eye: '#6cc7b0', neck: 'none', neckC: '#ef4056', hat: 'flower', hatC: '#ff86a8' },
      { name: 'Mocha', pat: 4, a: '#f6e6cf', b: '#77503f', c: '#ffffff', eye: '#58aef2', neck: 'bandana', neckC: '#3fae8f' },
      { name: 'Smoke', pat: 1, a: '#a9b4c6', b: '#6c7890', c: '#f3f6fb', eye: '#ffc93e', neck: 'bell', neckC: '#ef4056' },
      { name: 'Snowball', pat: 0, a: '#ffffff', b: '#d9dcec', c: '#ffffff', eye: '#62b4f4', neck: 'scarf', neckC: '#8d64d8' },
    ],
  },
  duck: {
    name: 'Duck', kind: 2,
    head: { c: [0, 1.46, 0.24], r: [0.46, 0.42, 0.43], pivot: [0, 1.24, 0.18] },
    bones: {
      body: [0, 0.55, -0.05], neck: [0, 0.82, 0.18], head: [0, 1.24, 0.18], tail: [0, 0.72, -0.5],
      l0: [-0.2, 0.4, 0], l1: [0.2, 0.4, 0], p0: [-0.2, 0.05, 0], p1: [0.2, 0.05, 0], w0: [-0.4, 0.78, 0.08], w1: [0.4, 0.78, 0.08],
    },
    parts: [
      { s: 'ell', p: [0, 0.58, -0.1], r: [0.47, 0.4, 0.58], bone: 'body', k: 0.1 },
      { s: 'ell', p: [0, 0.66, 0.2], r: [0.38, 0.36, 0.34], bone: 'body', k: 0.18 },
      { s: 'cone', a: [0, 0.72, -0.5], b: [0, 1.02, -0.84], ra: 0.22, rb: 0.055, bone: 'tail', k: 0.16 },
      { s: 'cone', a: [0, 0.82, 0.18], b: [0, 1.26, 0.18], ra: 0.27, rb: 0.24, bone: 'neck', k: 0.14 },
      { s: 'ell', p: [0, 1.46, 0.24], r: [0.46, 0.42, 0.43], bone: 'head', k: 0.1, reg: 'head' },
      { s: 'cone', a: [0, 1.84, 0.2], b: [0, 2.02, 0.06], ra: 0.075, rb: 0.035, bone: 'head', k: 0.08, reg: 'head' },
      { s: 'cone', a: [0.02, 1.84, 0.22], b: [0.08, 2.0, 0.24], ra: 0.06, rb: 0.03, bone: 'head', k: 0.06, reg: 'head' },
    ],
    rigid: [
      { name: 'billU', bone: 'head', tint: 'd', parts: [{ s: 'ell', p: [0, 1.38, 0.7], r: [0.19, 0.1, 0.16], k: 0.1 }, { s: 'ell', p: [0, 1.36, 0.86], r: [0.23, 0.06, 0.16], e: [-0.18, 0, 0], k: 0.12 }] },
      { name: 'billL', bone: 'head', tint: 'd2', parts: [{ s: 'ell', p: [0, 1.3, 0.76], r: [0.17, 0.05, 0.2], k: 0.1 }] },
      ...mir((s) => ({ name: 'wing', bone: s < 0 ? 'w0' : 'w1', tint: 'wing', parts: [
        { s: 'ell', p: [s * 0.5, 0.66, -0.1], r: [0.09, 0.24, 0.32], e: [0.25, 0, s * 0.12], k: 0.1 },
        { s: 'cone', a: [s * 0.5, 0.7, -0.28], b: [s * 0.5, 0.84, -0.58], ra: 0.12, rb: 0.045, k: 0.14 }] })),
      ...mir((s) => ({ name: 'foot', bone: s < 0 ? 'p0' : 'p1', tint: 'd', parts: [
        { s: 'ell', p: [s * 0.2, 0.05, 0.12], r: [0.13, 0.045, 0.16], k: 0.08 },
        ...[-1, 0, 1].map((t) => ({ s: 'cone', a: [s * 0.2, 0.06, 0.02], b: [s * 0.2 + t * 0.13, 0.045, 0.27 - Math.abs(t) * 0.03], ra: 0.05, rb: 0.045, k: 0.09 }))] })),
      ...mir((s) => ({ name: 'leg', bone: s < 0 ? 'l0' : 'l1', tint: 'd', parts: [{ s: 'cone', a: [s * 0.2, 0.4, 0], b: [s * 0.2, 0.06, 0], ra: 0.06, rb: 0.05, k: 0.03 }] })),
    ],
    beak: [0, 1.36, 1.0],
    neck: { p: [0, 1.06, 0.2], R: 0.275, tilt: 0.16, sx: 1, sz: 1 },
    hat: { p: [0, 1.85, 0.2], rx: -0.1, s: 0.86 }, eye: { x: 0.6, y: 0.1, r: 0.2 },
    patterns: ['Plain', 'Mallard', 'Patches', 'Cap and saddle'],
    colors: { a: 'Feathers', b: 'Markings', c: 'Belly', d: 'Bill and feet', eye: 'Eyes' },
    looks: [
      { name: 'Butter', pat: 0, a: '#ffd93b', b: '#f2b21e', c: '#fff0a8', d: '#ff8a2a', eye: '#5b3a2a', neck: 'none', neckC: '#ef4056' },
      { name: 'Mallard', pat: 1, a: '#c9bfae', b: '#1f8f64', c: '#efe8da', d: '#ffc02e', eye: '#5b3a2a', neck: 'none', neckC: '#ef4056' },
      { name: 'Pekin', pat: 0, a: '#ffffff', b: '#e3e6f2', c: '#ffffff', d: '#ff9a35', eye: '#3f73b8', neck: 'bandana', neckC: '#2f7fe0' },
      { name: 'Puddle', pat: 3, a: '#a9dcf2', b: '#4f9fd0', c: '#eefaff', d: '#ffb13a', eye: '#2d4a7a', neck: 'scarf', neckC: '#ffd23e' },
      { name: 'Biscuit', pat: 2, a: '#fff3d6', b: '#b9783f', c: '#ffffff', d: '#ff8a2a', eye: '#5b3a2a', neck: 'bow', neckC: '#3fae8f' },
      { name: 'Plum', pat: 3, a: '#d6b8f2', b: '#8d64d8', c: '#f6ecff', d: '#ff9a4a', eye: '#503078', neck: 'none', neckC: '#ffd23e', hat: 'crown', hatC: '#ffd23e' },
    ],
  },
  chicken: {
    name: 'Chicken', kind: 3,
    head: { c: [0, 1.5, 0.2], r: [0.38, 0.37, 0.37], pivot: [0, 1.28, 0.14] },
    bones: {
      body: [0, 0.6, -0.05], neck: [0, 0.86, 0.14], head: [0, 1.28, 0.14], tail: [0, 0.86, -0.42],
      l0: [-0.18, 0.42, 0], l1: [0.18, 0.42, 0], p0: [-0.18, 0.05, 0], p1: [0.18, 0.05, 0], w0: [-0.4, 0.86, 0.06], w1: [0.4, 0.86, 0.06],
    },
    parts: [
      { s: 'ell', p: [0, 0.66, -0.06], r: [0.47, 0.43, 0.5], bone: 'body', k: 0.1 },
      { s: 'ell', p: [0, 0.74, 0.18], r: [0.38, 0.38, 0.32], bone: 'body', k: 0.18 },
      { s: 'cone', a: [0, 0.8, -0.36], b: [0, 1.02, -0.52], ra: 0.26, rb: 0.17, bone: 'tail', k: 0.16 },
      { s: 'cone', a: [0, 0.88, 0.14], b: [0, 1.3, 0.14], ra: 0.31, rb: 0.24, bone: 'neck', k: 0.16 },
      { s: 'ell', p: [0, 1.5, 0.2], r: [0.38, 0.37, 0.37], bone: 'head', k: 0.12, reg: 'head' },
    ],
    rigid: [
      { name: 'billU', bone: 'head', tint: 'd', parts: [{ s: 'cone', a: [0, 1.49, 0.52], b: [0, 1.43, 0.8], ra: 0.12, rb: 0.025, k: 0.04 }] },
      { name: 'billL', bone: 'head', tint: 'd2', parts: [{ s: 'cone', a: [0, 1.42, 0.52], b: [0, 1.39, 0.7], ra: 0.085, rb: 0.025, k: 0.04 }] },
      { name: 'comb', bone: 'head', tint: 'e', parts: [
        { s: 'ell', p: [0, 1.88, 0.4], r: [0.07, 0.13, 0.11], k: 0.05 }, { s: 'ell', p: [0, 1.97, 0.21], r: [0.075, 0.17, 0.12], k: 0.06 }, { s: 'ell', p: [0, 1.88, 0.0], r: [0.07, 0.13, 0.12], k: 0.06 }] },
      { name: 'wattle', bone: 'head', tint: 'e', parts: mir((s) => ({ s: 'ell', p: [s * 0.07, 1.27, 0.55], r: [0.075, 0.12, 0.06], k: 0.03 })) },
      ...mir((s) => ({ name: 'wing', bone: s < 0 ? 'w0' : 'w1', tint: 'wing', parts: [
        { s: 'ell', p: [s * 0.5, 0.74, -0.06], r: [0.09, 0.25, 0.28], e: [0.2, 0, s * 0.14], k: 0.1 },
        { s: 'cone', a: [s * 0.5, 0.72, -0.2], b: [s * 0.52, 0.72, -0.44], ra: 0.13, rb: 0.06, k: 0.14 }] })),
      { name: 'tailf', bone: 'tail', tint: 'tail', parts: [-1, 0, 1].flatMap((t) => [{ s: 'ell', p: [t * 0.13, 1.18 - Math.abs(t) * 0.05, -0.66], r: [0.085, 0.27, 0.13], e: [-0.55, 0, -t * 0.42], k: 0.03 }]) },
      ...mir((s) => ({ name: 'foot', bone: s < 0 ? 'p0' : 'p1', tint: 'd', parts: [
        ...[-1, 0, 1].map((t) => ({ s: 'cone', a: [s * 0.18, 0.05, 0], b: [s * 0.18 + t * 0.12, 0.045, 0.23 - Math.abs(t) * 0.04], ra: 0.05, rb: 0.038, k: 0.03 })),
        { s: 'cone', a: [s * 0.18, 0.05, 0], b: [s * 0.18, 0.045, -0.13], ra: 0.05, rb: 0.035, k: 0.03 }] })),
      ...mir((s) => ({ name: 'leg', bone: s < 0 ? 'l0' : 'l1', tint: 'd', parts: [{ s: 'cone', a: [s * 0.18, 0.42, 0], b: [s * 0.18, 0.06, 0], ra: 0.055, rb: 0.045, k: 0.03 }] })),
    ],
    beak: [0, 1.42, 0.82],
    neck: { p: [0, 1.1, 0.16], R: 0.3, tilt: 0.14, sx: 1, sz: 1 },
    hat: { p: [0, 1.84, 0.14], rx: -0.12, s: 0.78 }, eye: { x: 0.62, y: 0.1, r: 0.17 },
    patterns: ['Plain', 'Speckled', 'Caped', 'Scalloped'],
    colors: { a: 'Feathers', b: 'Markings', c: 'Belly', d: 'Beak and feet', e: 'Comb', eye: 'Eyes' },
    looks: [
      { name: 'Eggshell', pat: 0, a: '#ffffff', b: '#dfe3f0', c: '#ffffff', d: '#ffb52e', e: '#ee3e46', eye: '#4a3030', neck: 'none', neckC: '#2f7fe0' },
      { name: 'Ginger', pat: 2, a: '#c9682f', b: '#f3a64b', c: '#e8975a', d: '#ffc543', e: '#e5343f', eye: '#4a2a1a', neck: 'none', neckC: '#3fae8f' },
      { name: 'Pepper', pat: 1, a: '#f4f1ec', b: '#4a4658', c: '#ffffff', d: '#ffb52e', e: '#ee3e46', eye: '#4a3030', neck: 'bandana', neckC: '#ef4056' },
      { name: 'Midnight', pat: 3, a: '#4d5274', b: '#8a93c8', c: '#666c94', d: '#b9bdd2', e: '#d8344e', eye: '#ffb63e', neck: 'none', neckC: '#ffd23e' },
      { name: 'Chick', pat: 0, a: '#ffe04f', b: '#f6be2a', c: '#fff2a6', d: '#ff9233', e: '#ff7a59', eye: '#4a3030', neck: 'bow', neckC: '#58aef2' },
      { name: 'Rosie', pat: 3, a: '#ffd0d6', b: '#f0909f', c: '#fff0f1', d: '#ffb52e', e: '#e5343f', eye: '#5a2a3a', neck: 'none', neckC: '#fff', hat: 'party', hatC: '#58aef2' },
    ],
  },
};

export const NECK = { none: 'Nothing', bell: 'Bell collar', bow: 'Bow tie', bandana: 'Bandana', scarf: 'Scarf' };
export const HAT = { none: 'Nothing', flower: 'Flower', ribbon: 'Ribbon', party: 'Party hat', crown: 'Crown', beanie: 'Beanie' };
export const FACE = { none: 'Nothing', round: 'Round glasses', shades: 'Sunglasses' };

export const lookOf = (sp, i = 0) => {
  const { name, ...l } = SPECIES[sp].looks[i];
  return { d: '#ffb52e', e: '#ee3e46', hat: 'none', hatC: '#ef4056', face: 'none', faceC: '#2b1a2e', ...l };
};
