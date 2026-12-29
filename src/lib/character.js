// Builds a character from its body plan and poses it every frame.
import * as THREE from 'three';
import { meshParts } from './sdf.js';
import { shared, toon, ink } from './shaders.js';
import { SPECIES } from './species.js';

const { sin, cos, PI, abs, max, min, hypot } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const V = (a) => new THREE.Vector3(...a);
const damp = (a, b, k, dt) => mix(b, a, Math.exp(-k * dt));

const geoCache = {};
const cached = (key, f) => (geoCache[key] ||= f());

// pose = flat dictionary of arrays, so any two can be blended
const blend = (p, q, t) => { if (t <= 0.0005) return p; for (const k in p) { const a = p[k], b = q[k]; for (let i = 0; i < a.length; i++) a[i] = mix(a[i], b[i], t); } return p; };
const foot = (ph, A, lift) => { ph -= Math.floor(ph); return ph < 0.5 ? [mix(A, -A, ph * 2), 0] : [mix(-A, A, ss(0, 1, ph * 2 - 1)), lift * sin((ph * 2 - 1) * PI)]; };

export class Character {
  constructor(species) {
    this.sp = species; const S = (this.S = SPECIES[species]);
    this.root = new THREE.Group(); this.sh = shared(); this.events = [];
    this.inkMat = ink(this.sh); this.inkThin = ink(this.sh, 0.022);
    this.cat = species === 'cat';
    const names = Object.keys(S.bones), index = Object.fromEntries(names.map((n, i) => [n, i]));
    this.B = {}; this.rest = {};
    for (const n of names) { const b = new THREE.Bone(); this.B[n] = b; this.rest[n] = V(S.bones[n]); }
    const parentOf = (n) => (/^ear/.test(n) ? 'head' : n === 't0' || n === 'tail' || /^w\d/.test(n) ? 'body' : /^t[1-4]/.test(n) ? 't' + (n[1] - 1) : null);
    for (const n of names) {
      const p = parentOf(n), b = this.B[n];
      (p ? this.B[p] : this.root).add(b);
      b.position.copy(this.rest[n]); if (p) b.position.sub(this.rest[p]);
      b.userData.home = b.position.clone();
    }
    this.root.updateMatrixWorld(true);
    const geo = cached(species, () => meshParts(S.parts, 0.042, index));
    const skel = new THREE.Skeleton(names.map((n) => this.B[n]));
    this.main = toon(this.sh, S.kind);
    this.main.uniforms.uHC.value.set(...S.head.c); this.main.uniforms.uHR.value.set(...S.head.r);
    for (const m of [this.main, this.inkMat]) {
      const mesh = new THREE.SkinnedMesh(geo, m); mesh.frustumCulled = false; mesh.bind(skel, new THREE.Matrix4()); this.root.add(mesh);
    }
    this.tints = {};
    const tint = (k) => (this.tints[k] ||= toon(this.sh, k === 'wing' ? 4 : 0));
    (S.rigid || []).forEach((r, i) => {
      const g = cached(species + i, () => meshParts(r.parts, 0.022));
      const o = this.hang(r.bone, g, tint(r.tint)); if (r.name === 'billL') this.jaw = o; if (r.name === 'comb') this.comb = o;
    });
    if (this.cat) this.whiskers();
    this.collar = new THREE.Group(); this.root.add(this.collar);
    this.hat = new THREE.Group(); this.face = new THREE.Group();
    for (const g of [this.hat, this.face]) { g.position.copy(this.rest.head).negate(); this.B.head.add(g); }
    this.w = { move: 0, run: 0, sit: 0, sleep: 0, drag: 0 };
    this.ph = 0; this.t = Math.random() * 10; this.blink = 2; this.lag = 0; this.hop = 0; this.hopV = 0; this.lookY = 0; this.lookP = 0;
    this.att = null; this.side = 0; this.fid = { t: 5, a: 0, k: 0 }; this.lunge = 0; this.sway = 0; this.happy = 0;
  }

  hang(bone, geo, mat, outline = this.inkThin, parent) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, mat)); if (outline) g.add(new THREE.Mesh(geo, outline));
    if (bone) { g.position.copy(this.rest[bone]).negate(); this.B[bone].add(g); } else parent.add(g);
    return g;
  }

  whiskers() {
    const m = new THREE.MeshBasicMaterial({ color: '#2b1a2e' }), g = new THREE.Group();
    g.position.copy(this.rest.head).negate();
    for (const s of [-1, 1]) for (const j of [0, 1]) {
      const c = new THREE.QuadraticBezierCurve3(V([s * 0.5, 1.25 - j * 0.07, 0.6]), V([s * 0.68, 1.27 - j * 0.1, 0.66]), V([s * 0.8, 1.24 - j * 0.15, 0.62]));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 8, 0.015, 5), m));
    }
    this.B.head.add(g);
  }

  setLook(l) {
    const u = this.main.uniforms, S = this.S;
    u.cA.value.set(l.a); u.cB.value.set(l.b); u.cC.value.set(l.c); u.cEye.value.set(l.eye);
    u.uPat.value = this.cat && l.pat === 5 ? 6 : l.pat;
    const T = this.tints, dk = (c, f) => new THREE.Color(c).multiplyScalar(f);
    if (T.d) { T.d.uniforms.cA.value.set(l.d); T.d2.uniforms.cA.value.copy(dk(l.d, 0.82)); }
    if (T.e) T.e.uniforms.cA.value.set(l.e);
    if (T.wing) T.wing.uniforms.cA.value.set((this.sp === 'duck' && (l.pat === 2 || l.pat === 3)) || (this.sp === 'chicken' && l.pat >= 2) ? l.b : l.a).lerp(new THREE.Color(l.b), this.sp === 'duck' && l.pat === 1 ? 0 : 0.12);
    if (T.tail) T.tail.uniforms.cA.value.set(l.pat ? l.b : l.a);
    const key = JSON.stringify([l.neck, l.neckC, l.hat, l.hatC, l.face, l.faceC]);
    if (key !== this.accKey) { this.accKey = key; this.accessorize(l); }
  }

  accessorize(l) {
    for (const g of [this.collar, this.hat, this.face]) for (const c of [...g.children]) g.remove(c);
    const S = this.S, sp = this.sp;
    if (this.comb) this.comb.visible = !['party', 'crown', 'beanie'].includes(l.hat);
    const add = (g, key, parts, color, kind = 0, color2 = '#fff', pat = 1, cell = 0.02) => {
      const m = toon(this.sh, kind, color, color2); m.uniforms.uPat.value = pat;
      return this.hang(null, cached('acc' + key, () => meshParts(parts, cell)), m, this.inkThin, g);
    };
    const { R, tilt, sx, sz } = S.neck; const c = this.collar, C = l.neckC, F = R * sz + 0.02;
    const pale = '#' + new THREE.Color(C).lerp(new THREE.Color('#fff'), 0.75).getHexString();
    const y = (z) => -Math.tan(tilt) * z; // front dips
    if (l.neck !== 'none') {
      const fat = l.neck === 'scarf' ? 0.105 : l.neck === 'bandana' ? 0.06 : 0.052;
      add(c, sp + l.neck + 'ring', [{ s: 'tor', p: [0, 0, 0], R: R + 0.01, r: fat, sx, sz, e: [tilt, 0, 0], k: 0.02 }], C, l.neck === 'scarf' ? 5 : 0, pale, 26);
      if (l.neck === 'bell') {
        const p = [0, y(F) - 0.1, F + 0.08];
        add(c, sp + 'bell', [{ s: 'ell', p, r: [0.115, 0.115, 0.115], k: 0.02 }, { s: 'tor', p: [p[0], p[1] - 0.01, p[2]], R: 0.105, r: 0.022, k: 0.02 }], '#ffd23e');
        add(c, sp + 'slot', [{ s: 'ell', p: [0, p[1] - 0.06, p[2] + 0.095], r: [0.03, 0.045, 0.03], k: 0.01 }], '#5a3a20', 0, '#fff', 1, 0.012);
      }
      if (l.neck === 'bow') {
        const p = [0, y(F) - 0.03, F + 0.07];
        add(c, sp + 'bow', [-1, 1].flatMap((s) => [{ s: 'cone', a: [s * 0.05, p[1], p[2]], b: [s * 0.2, p[1], p[2] - 0.02], ra: 0.045, rb: 0.11, k: 0.04 }]), C, 6, pale);
        add(c, sp + 'knot', [{ s: 'ell', p: [0, p[1], p[2] + 0.02], r: [0.07, 0.08, 0.07], k: 0.02 }], C);
      }
      if (l.neck === 'bandana') {
        const z = F + 0.05, q = y(F);
        add(c, sp + 'cloth', [{ s: 'cone', a: [-0.2, q + 0.03, z - 0.07], b: [0.2, q + 0.03, z - 0.07], ra: 0.06, rb: 0.06, k: 0.1 }, { s: 'cone', a: [0, q - 0.02, z - 0.02], b: [0, q - 0.24, z + 0.04], ra: 0.13, rb: 0.035, k: 0.12 }], C, 6, pale);
      }
      if (l.neck === 'scarf') {
        const z = F + 0.06, q = y(F);
        add(c, sp + 'tails', [{ s: 'box', p: [0.17, q - 0.2, z + 0.0], r: [0.085, 0.2, 0.035], rd: 0.03, e: [-0.12, 0.2, 0.16], k: 0.03 }, { s: 'ell', p: [0.13, q, z], r: [0.12, 0.11, 0.09], k: 0.04 }], C, 5, pale, 26);
      }
    }
    // hats sit on the head bone in rest coordinates
    const h = this.hat, H = S.hat; h.position.copy(this.rest.head).negate();
    const hg = new THREE.Group(); hg.position.set(...H.p); hg.rotation.x = H.rx; hg.scale.setScalar(H.s); h.add(hg);
    const HC = l.hatC, hp = '#' + new THREE.Color(HC).lerp(new THREE.Color('#fff'), 0.75).getHexString();
    const chick = sp === 'chicken', side = this.cat ? 1 : 0.8;
    if (l.hat === 'flower' || l.hat === 'ribbon') {
      hg.position.set(this.cat ? 0.3 : 0.24, H.p[1] - (this.cat ? 0.06 : 0.1), H.p[2] + 0.2); hg.rotation.set(0.75, 0.25, -0.35);
      if (l.hat === 'flower') {
        add(hg, 'petals', [0, 1, 2, 3, 4].map((i) => ({ s: 'ell', p: [cos(i * 1.2566) * 0.13, 0.03, sin(i * 1.2566) * 0.13], r: [0.1, 0.045, 0.1], k: 0.02 })), HC);
        add(hg, 'middle', [{ s: 'ell', p: [0, 0.06, 0], r: [0.075, 0.055, 0.075], k: 0.02 }], HC === '#ffd23e' ? '#fff' : '#ffd23e');
      } else {
        add(hg, 'loops', [-1, 1].map((s) => ({ s: 'cone', a: [s * 0.06, 0.06, 0], b: [s * 0.26, 0.09, s * 0.02], ra: 0.05, rb: 0.13, k: 0.03 })), HC, 6, hp);
        add(hg, 'rknot', [{ s: 'ell', p: [0, 0.09, 0.02], r: [0.085, 0.085, 0.085], k: 0.02 }], HC);
      }
    }
    const zf = chick ? 0.02 : 0;
    if (chick && !['flower', 'ribbon', 'none'].includes(l.hat)) hg.position.y += 0.06;
    if (l.hat === 'party') {
      add(hg, 'cone', [{ s: 'cone', a: [0, 0.05, zf], b: [0, 0.5, zf], ra: 0.23, rb: 0.03, k: 0.02 }], HC, 5, hp, 17);
      add(hg, 'pom', [{ s: 'ell', p: [0, 0.57, zf], r: [0.1, 0.1, 0.1], k: 0.02 }], '#ffffff');
    }
    if (l.hat === 'crown') {
      add(hg, 'crown', [{ s: 'tor', p: [0, 0.05, 0], R: 0.24, r: 0.06, sy: 1.5, k: 0.03 }, ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i * PI) / 3 + PI / 6; return { s: 'cone', a: [cos(a) * 0.24, 0.1, sin(a) * 0.24], b: [cos(a) * 0.29, 0.32, sin(a) * 0.29], ra: 0.08, rb: 0.03, k: 0.05 }; })], HC);
      add(hg, 'gem', [{ s: 'ell', p: [0, 0.06, 0.31], r: [0.05, 0.06, 0.03], k: 0.02 }], '#ef4056');
    }
    if (l.hat === 'beanie') {
      const w = this.cat ? 0.31 : 0.4, d = this.cat ? 0.4 : 0.4;
      add(hg, 'dome' + side, [{ s: 'ell', p: [0, 0.02, -0.02], r: [w, 0.3, d], k: 0.02 }], HC, 5, hp, 22);
      add(hg, 'brim' + side, [{ s: 'tor', p: [0, -0.04, -0.02], R: 0.36, r: 0.075, sx: w / 0.38, sz: d / 0.38, k: 0.02 }], hp);
      add(hg, 'pom2' + side, [{ s: 'ell', p: [0, 0.38, -0.02], r: [0.12, 0.12, 0.12], k: 0.02 }], hp);
    }
    this.face.position.copy(this.rest.head).negate();
    if (l.face !== 'none') {
      const E = S.eye, hc = S.head.c, hr = S.head.r;
      const at = (s) => [hc[0] + sin(s * E.x) * cos(E.y) * hr[0] * 1.06, hc[1] + sin(E.y) * hr[1], hc[2] + cos(E.x) * cos(E.y) * hr[2] * 1.1 + 0.03];
      const r = E.r * (this.cat ? 0.6 : 0.72) * (this.cat ? 1.25 : 1);
      const parts = [-1, 1].map((s) => ({ s: 'tor', p: at(s), R: r, r: 0.026, e: [PI / 2, 0, -s * E.x * 0.9], k: 0.02 }));
      parts.forEach((q, i) => { const s = i ? 1 : -1; q.e = [PI / 2, 0, 0]; q.e = eulerFacing(s * E.x * 0.8); });
      const a = at(-1), b = at(1), top = r * 0.35;
      parts.push({ s: 'cone', a: [a[0] + r * 0.85, a[1] + top, a[2] + 0.05], b: [b[0] - r * 0.85, b[1] + top, b[2] + 0.05], ra: 0.024, rb: 0.024, k: 0.02 });
      if (l.face === 'round') add(this.face, sp + 'round', parts, l.faceC, 0, '#fff', 1, 0.014);
      else {
        add(this.face, sp + 'shades', [...[-1, 1].map((s) => { const p = at(s); return { s: 'ell', p, r: [r * 1.12, r * 0.92, 0.05], e: [0, s * E.x * 0.8, 0], k: 0.02 }; }), parts[2]], l.faceC, 0, '#fff', 1, 0.018);
      }
      const arm = (s) => ({ s: 'cone', a: [at(s)[0] + s * r * 0.9, at(s)[1] + 0.02, at(s)[2] - r * 0.6], b: [s * hr[0] * 1.02, hc[1] + 0.08, hc[2] - 0.05], ra: 0.022, rb: 0.022, k: 0.01 });
      add(this.face, sp + 'arms', [arm(-1), arm(1)], l.faceC, 0, '#fff', 1, 0.014);
    }
  }

  setInk(k) { this.sh.uW.value = 0.032 * k; this.inkThin.uniforms.uW.value = 0.022 * k; }
  tap(target) { this.att = { t: 0, side: (this.side ^= 1), hit: false }; if (target) this.tgt = target.clone(); }
  jump(v = 2.2) { if (this.hop <= 0.01) this.hopV = v; }

  // c: { speed, turn, rest: 0|1|2, drag, target: Vector3|null (local), look: [yaw, pitch] }
  update(dt, c) {
    dt = min(dt, 0.05); this.t += dt; const t = this.t, w = this.w, cat = this.cat;
    const go = (k, v, r) => (w[k] = damp(w[k], v, r, dt));
    const sp = abs(c.speed);
    go('move', ss(0.12, 0.6, sp), 12); go('run', ss(2.6, 4.2, sp), 8);
    go('sit', c.rest === 1 ? 1 : 0, 6); go('sleep', c.rest === 2 ? 1 : 0, c.rest === 2 ? 3 : 9); go('drag', c.drag ? 1 : 0, 14);
    const stride = mix(0.62, cat ? 1.75 : 1.25, w.run); // ground covered per cycle
    this.ph += (dt * Math.sign(c.speed || 1) * min(sp / stride, mix(2.6, 3.7, w.run)));
    this.lag = damp(this.lag, clamp(c.turn || 0, -6, 6), 7, dt);
    this.sway = damp(this.sway, sp, 5, dt);
    // hop spring
    if (this.hopV || this.hop > 0) { this.hopV -= 15 * dt; this.hop += this.hopV * dt; if (this.hop <= 0) { this.hop = 0; this.hopV = 0; this.land = 1; } }
    this.land = damp(this.land || 0, 0, 10, dt);
    // target the click/drag goes to
    const tgt = (this.tgt ||= new THREE.Vector3(0, 0.35, 1.2));
    if (c.target) tgt.lerp(c.target, 1 - Math.exp(-40 * dt));
    // small idle habits
    const f = this.fid, calm = c.rest < 2 && sp < 0.1 && !c.drag && !this.att;
    if (!calm) { f.a = 0; f.t = 3 + Math.random() * 4; } else if ((f.t -= dt) < 0) { f.a += dt / (f.k === 0 ? 2.4 : 1.1); if (f.a >= 1) { f.a = 0; f.t = 3 + Math.random() * 6; f.k = (Math.random() * 3) | 0; } }
    this.fidW = f.a > 0 ? ss(0, 0.18, f.a) * ss(1, 0.82, f.a) : 0;
    const lk = c.look || [0, 0];
    this.lookY = damp(this.lookY, clamp(lk[0], -0.75, 0.75) * (1 - w.sleep), 9, dt); this.lookP = damp(this.lookP, clamp(lk[1], -0.45, 0.45) * (1 - w.sleep), 9, dt);
    // bedtime habits, scripted by the follower: { k: name, p: 0..1 }
    const act = c.act; this.act = act ? act.k : this.act; this.actE = damp(this.actE || 0, act ? ss(0, 0.16, act.p) * ss(1, 0.86, act.p) : 0, 16, dt);
    if (this.actE > 0.01) { this.fid.a = 0; this.fidW = 0; }
    // attack clock
    let A = null;
    if (this.att) { this.att.t += dt / (cat ? 0.4 : 0.36); if (this.att.t >= 1) this.att = null; else A = this.att; }
    const u = this.sh;
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3.6;
    const open = (this.blink < 0 ? 0 : 1) * (1 - ss(0.3, 0.7, w.sleep)) * (1 - 0.12 * w.sit) * (1 - this.actE * (this.act === 'yawn' ? 1 : this.act === 'knead' ? 0.45 : 0));
    u.uOpen.value = open; u.uLook.value.set(clamp(this.lookY * 1.3 + this.lag * 0.05, -1, 1), clamp(-this.lookP * 2, -1, 1));
    this.happy = max(0, this.happy - dt); u.uHappy.value = this.happy > 0 && w.sleep < 0.3 ? 1 : 0; u.uDizzy.value = this.act === 'dizzy' && this.actE > 0.35 ? 1 + ((t * 1.1) % 1) : 0;
    u.uBoil.value = Math.floor(t * (w.sleep > 0.5 ? 2 : 6)) % 64;
    this.lift = damp(this.lift || 0, c.lift || 0, 9, dt); this.root.position.y = this.hop + this.lift;
    (cat ? this.poseCat : this.poseBird).call(this, c, A, t);
    const squash = 1 - 0.16 * this.land + clamp(this.hopV * 0.03, -0.08, 0.08);
    this.root.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    this.root.updateMatrixWorld(true);
  }

  aim(name, from, to, len) {
    const b = this.B[name]; b.position.copy(from);
    const d = to.clone().sub(from), L = d.length() || 1e-3;
    b.quaternion.setFromUnitVectors(_down, d.divideScalar(L)); b.scale.y = L / len;
    const s = clamp(1 / Math.sqrt(L / len), 0.86, 1.1); b.scale.x = b.scale.z = s;
  }

  bodyPoint(rest, out) { return out.copy(rest).sub(this.rest.body).applyQuaternion(this.B.body.quaternion).multiply(_one).add(this.B.body.position); }

  poseCat(c, A, t) {
    const w = this.w, R = this.rest, B = this.B, br = sin(t * 2.1), ph = this.ph;
    // body: x,y,z offset, pitch,yaw,roll | head: offset, pitch,yaw,roll | feet offsets | tail: lift, curl, yaw, wave
    const feet = (a) => a.flat();
    const idle = {
      body: [0, 0.008 * br, 0, 0, 0, 0.02 * sin(t * 1.05)], head: [0, 0.014 * br, 0, 0, 0, 0],
      feet: feet([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]), tail: [0.42, 0.26, 0.12 * sin(t * 1.3), 0.22 * sin(t * 1.3 - 0.8)], ear: [0, 0], arm: [0],
    };
    const p = idle;
    if (w.move > 0.001) {
      const o = [0, 0.5, 0.56, 0.06], z = o.map((q) => foot(ph + q, 0.17, 0.13));
      const s2 = sin(ph * 4 * PI);
      const walk = { body: [0, 0.02 * s2, 0, 0.0, 0.05 * sin(ph * 2 * PI), 0.05 * sin(ph * 2 * PI)], head: [0, 0.018 * sin(ph * 4 * PI + 1), 0.02, 0.04 * s2, 0, 0.03 * sin(ph * 2 * PI)],
        feet: feet(z.map(([a, b]) => [0, b, a])), tail: [0.75, 0.2, 0.2 * sin(ph * 2 * PI), 0.14 * sin(ph * 2 * PI - 1)], ear: [0, 0], arm: [0] };
      const o2 = [0, 0.1, 0.5, 0.6], y = o2.map((q) => foot(ph + q, 0.42, 0.22)), g = sin(ph * 2 * PI);
      const run = { body: [0, 0.06 + 0.075 * sin(ph * 4 * PI + 0.6), 0, 0.05 + 0.15 * g, 0, 0], head: [0, 0.02 - 0.04 * sin(ph * 4 * PI), 0.08, 0.1 - 0.07 * g, 0, 0],
        feet: feet(y.map(([a, b], i) => [0, b, a + (i < 2 ? 0.04 : -0.02)])), tail: [0.1 + 0.18 * cos(ph * 2 * PI), 0.06, 0, 0.1 * g], ear: [-0.45, 0], arm: [0] };
      blend(walk, run, w.run); blend(p, walk, w.move);
    }
    const sway = sin(t * 1.5);
    if (w.sit > 0.001) blend(p, { body: [0, -0.02, -0.06, -0.62, 0, 0], head: [0, 0.03 + 0.016 * br, -0.06, 0.06, 0, 0.06 * sin(t * 0.7)],
      feet: feet([[0.06, 0, -0.02], [-0.06, 0, -0.02], [-0.12, 0, 0.22], [0.12, 0, 0.22]]), tail: [0.34, -0.03, 0.42, 0.1 * sway], ear: [0, 0], arm: [0] }, w.sit);
    if (w.sleep > 0.001) { const b = sin(t * 1.5); blend(p, { body: [0, -0.255 + 0.014 * b, 0, 0.0, 0.12, 0.1], head: [0.1, -0.43 + 0.02 * b, 0.13, -0.12, 0.25, -0.14],
      feet: feet([[-0.03, -0.01, 0.33], [0.06, -0.01, 0.3], [-0.12, 0, 0.12], [0.12, 0, 0.12]]), tail: [-0.4, 0.02, 0.92, 0.03 * b], ear: [-0.12, 0], arm: [0] }, w.sleep); }
    const F = this.fidW, fk = this.fid.k;
    if (F > 0 && fk === 0) { // lick a paw
      const l = sin(t * 9); blend(p, { ...p, head: [0.05, p.head[1] - 0.05, 0.02, 0.3 + 0.07 * l, -0.2, 0.16], feet: [-0.0, 0, 0, -0.12, 0.88 + 0.03 * l, 0.62, ...p.feet.slice(6)] }, F); p._lick = 1;
    }
    const E = this.actE;
    if (E > 0.01 && this.act === 'yawn') { const q = 0.02 * sin(t * 22); blend(p, { ...p, body: [0, -0.07, -0.14, 0.34, 0, 0], head: [0, 0.03 + q, 0.04, -0.62, 0, 0.05], feet: feet([[-0.04, 0, 0.36], [0.04, 0, 0.36], [0, 0, -0.06], [0, 0, -0.06]]), tail: [1.0, 0.24, 0, 0.16 * sin(t * 5)], ear: [-0.35, 0] }, E); }
    if (E > 0.01 && this.act === 'knead') { const a = sin(t * 9); blend(p, { ...p, body: [0.03 * a, -0.03, 0, 0.1, 0.04 * a, 0.05 * a], head: [0, -0.06, 0.04, 0.2, 0, 0.05 * a], feet: feet([[0.03, max(0, a) * 0.17, 0.16], [-0.03, max(0, -a) * 0.17, 0.16], [0, 0, 0.03], [0, 0, 0.03]]), tail: [0.75, 0.24, 0.1, 0.25 * sin(t * 3)] }, E); }
    if (E > 0.01 && this.act === 'dizzy') { const a = sin(t * 5), b = cos(t * 5); blend(p, { ...p, body: [0.09 * a, -0.05, 0.03 * b, 0.05 * b, 0.1 * b, 0.17 * a], head: [0.07 * a, -0.03, 0.05 * b, 0.1 * b, 0.16 * b, 0.3 * sin(t * 5 - 0.8)],
      feet: feet([[-0.07, 0, 0.07], [0.07, 0, 0.07], [-0.08, 0, -0.05], [0.08, 0, -0.05]]), tail: [0.3 + 0.2 * b, 0.12, 0.35 * a, 0.3 * b], ear: [-0.25, 0] }, E); }
    let d = w.drag;
    if (d > 0.001) { const g = sin(t * 13); blend(p, { ...p, body: [0, -0.03 + p.body[1], -0.12, 0.1, 0.09 * g, 0.05 * g], head: [0, -0.1, 0.06, 0.16, -0.05 * g, 0.06 * sin(t * 7)], tail: [0.95, 0.2, 0.3 * g, 0.2 * g], ear: [0.12, 0] }, d); }
    // --- apply
    const bb = p.body; const T = this.tgt;
    let reach = 0, strike = 0, lunge = 0;
    if (A) {
      const a = A.t; strike = ss(0.16, 0.42, a) * ss(1, 0.6, a); reach = ss(0, 0.16, a) * ss(1, 0.72, a);
      lunge = clamp(T.z - 1.3, -0.35, 1.7) * strike; bb[3] -= 0.2 * reach; bb[1] += 0.05 * reach; bb[2] += lunge + 0.08 * strike; bb[4] += (A.side ? -1 : 1) * 0.16 * strike;
      p.head[3] += 0.12 * reach; p.ear[0] += 0.1 * reach; p.tail[0] += 0.2 * reach;
      if (a > 0.42 && !A.hit) { A.hit = true; this.events.push({ type: 'hit', p: T.clone() }); }
    }
    bb[5] -= this.lag * 0.035 * w.move;
    B.body.position.copy(R.body).add(_v.set(bb[0], bb[1], bb[2])); B.body.rotation.set(bb[3], bb[4], bb[5], 'YXZ');
    this.bodyPoint(R.head, B.head.position); const h = p.head;
    B.head.position.x += h[0]; B.head.position.y += h[1]; B.head.position.z += h[2];
    if (d > 0.01) B.head.position.z += 0.1 * d;
    const s1 = 1 - w.sleep;
    B.head.rotation.set(h[3] - 0.13 * (1 - w.sleep) + this.lookP + bb[3] * 0.15, h[4] + this.lookY + this.lag * 0.06 + bb[4] * 0.4, h[5] + bb[5] * 0.4 - this.lag * 0.02, 'YXZ');
    const breathe = 1 + 0.018 * (w.sleep > 0.5 ? sin(t * 1.5) : br); B.body.scale.set(breathe, breathe, 1);
    const tw = this.fid.k === 1 ? this.fidW * sin(t * 26) * 0.28 : 0;
    B.ear0.rotation.set(p.ear[0], 0, 0.05 + tw - p.ear[0] * 0.3); B.ear1.rotation.set(p.ear[0], 0, -0.05 + p.ear[0] * 0.3);
    for (let i = 0; i < 4; i++) {
      const rest = R['p' + i], ft = _f.set(rest.x + p.feet[i * 3], rest.y + p.feet[i * 3 + 1], rest.z + p.feet[i * 3 + 2]);
      let pitch = p.feet[i * 3 + 1] * 1.6; const front = i < 2;
      if (lunge && !front) ft.z += lunge * 0.5; if (lunge && front) ft.z += lunge * 0.8;
      if (front && d > 0.001) { ft.lerp(_v.set(T.x + (i ? 0.12 : -0.12), T.y + 0.03 * sin(t * 13 + i * 2), T.z), d); pitch = mix(pitch, -0.7, d); }
      if (front && A && A.side === i) {
        const up = _v.set(rest.x * 1.5, 0.98, 0.72 + lunge); ft.lerp(up, reach); ft.lerp(T, strike * 0.98); pitch = mix(mix(pitch, -1.1, reach), -0.35, strike);
      }
      if (p._lick && i === 1) pitch = mix(pitch, -1.1, F);
      const hip = this.bodyPoint(R['f' + i], _h);
      B['p' + i].position.copy(ft); B['p' + i].rotation.set(pitch, 0, 0);
      this.aim('f' + i, hip, ft, 0.43);
    }
    const q = p.tail, flick = this.fid.k === 2 ? this.fidW * sin(t * 10) * 0.35 : 0;
    B.t0.rotation.set(q[0] - bb[3], q[2] * 0.6 - this.lag * 0.06, 0, 'YXZ');
    for (let i = 1; i < 5; i++) B['t' + i].rotation.set(q[1], q[2] + (q[3] + flick) * sin(i * 0.9 + 0.4) - this.lag * 0.05, 0, 'YXZ');
    this.sh.uMouth.value = max(this.act === 'yawn' ? E : this.act === 'dizzy' ? 0.35 * E : 0, d * (0.6 + 0.4 * sin(t * 9)), strike, w.run * w.move * 0.45);
    this.placeCollar(0.42, bb[3]);
  }

  poseBird(c, A, t) {
    const w = this.w, R = this.rest, B = this.B, duck = this.sp === 'duck', br = sin(t * 2.2), ph = this.ph;
    // wing: open, flap | feet offsets | head offset from its rest place, pitch,yaw,roll
    const p = { body: [0, 0.008 * br, 0, 0, 0, 0.02 * sin(t * 1.1)], head: [0, 0.016 * br, 0, 0, 0, 0], feet: [0, 0, 0, 0, 0, 0], wing: [0, 0], tail: [0, 0.05 * sin(t * 2)] };
    if (w.move > 0.001) {
      const a = foot(ph, 0.19, 0.13), b = foot(ph + 0.5, 0.19, 0.13), g = sin(ph * 2 * PI), wad = duck ? 0.17 : 0.07;
      const s = (ph * 2) % 1, x = s < 0 ? s + 1 : s, bob = duck ? 0.03 * sin(ph * 4 * PI) : (x < 0.35 ? ss(0, 0.35, x) : 1 - (x - 0.35) / 0.65) * 0.2 - 0.06;
      const walk = { body: [0.03 * g * (duck ? 1.4 : 0.6), 0.025 * abs(cos(ph * 2 * PI)), 0, 0.05, wad * 0.6 * g, -wad * g], head: [0.02 * g, 0, bob, 0, 0, wad * 0.35 * g], feet: [0, a[1], a[0], 0, b[1], b[0]], wing: [0.06, 0], tail: [0, 0.3 * g] };
      const a2 = foot(ph, 0.3, 0.24), b2 = foot(ph + 0.5, 0.3, 0.24);
      const run = { body: [0, 0.05 + 0.08 * abs(g), 0, 0.3, 0.07 * g, -0.1 * g], head: [0, -0.02, 0.2 + 0.05 * g, 0.02, 0, 0.05 * g], feet: [0.03, a2[1], a2[0], -0.03, b2[1], b2[0]], wing: [duck ? 0.95 : 0.7, 0.4 * sin(t * 24)], tail: [0.1, 0.1 * g] };
      blend(walk, run, w.run); blend(p, walk, w.move);
    }
    const drop = duck ? -0.17 : -0.23;
    if (w.sit > 0.001) blend(p, { body: [0, drop + 0.008 * br, 0, -0.03, 0, 0], head: [0, drop - 0.05 + 0.016 * br, -0.02, 0, 0, 0.05 * sin(t * 0.7)], feet: [0, 0, 0.1, 0, 0, 0.1], wing: [0.05, 0], tail: [0, 0.04 * sin(t * 2)] }, w.sit);
    if (w.sleep > 0.001) { const b = sin(t * 1.5); blend(p, { body: [0, drop - 0.005 + 0.012 * b, 0, -0.02, 0, 0], head: [duck ? 0.12 : 0.1, drop - (duck ? 0.3 : 0.32) + 0.018 * b, duck ? -0.04 : 0.02, -0.06, duck ? 0.35 : 0.35, 0.14], feet: [0, 0, 0.04, 0, 0, 0.04], wing: [0.1 + 0.03 * b, 0], tail: [0, 0] }, w.sleep); }
    const F = this.fidW, fk = this.fid.k;
    let peck = 0;
    if (F > 0) {
      if (fk === 0 && !duck && w.sit < 0.3) peck = F * (0.75 + 0.25 * sin(t * 15)); // scratch for seeds
      else if (fk === 0) blend(p, { ...p, head: [0.16, p.head[1] - 0.12, -0.02, 0.35 + 0.1 * sin(t * 16), 1.0, 0], wing: [0.35, 0] }, F); // preen
      else if (fk === 1) { p.wing[0] += F * 0.8; p.wing[1] += F * 0.45 * sin(t * 26); p.body[1] += F * 0.03; } else { p.tail[1] += F * 0.6 * sin(t * 24); p.body[5] += F * 0.04 * sin(t * 24); }
    }
    const E = this.actE, ak = this.act;
    if (E > 0.01) {
      const g = sin(t * 13);
      if (ak === 'yawn') blend(p, { ...p, body: [0, 0.05, -0.02, -0.26, 0, 0], head: [0, 0.12, -0.02, -0.5, 0, 0.04], wing: [1.45, 0.12 * sin(t * 20)], tail: [-0.2, 0.3 * sin(t * 18)] }, E);
      if (ak === 'preen') blend(p, { ...p, body: [0, 0, 0, -0.05, 0.12, 0.06], head: [0.18, -0.16 + 0.03 * sin(t * 15), -0.05, 0.4 + 0.12 * sin(t * 15), 1.15, 0], wing: [0.5, 0], tail: [0, 0] }, E);
      if (ak === 'scratch') {
        const k = [max(0, g), max(0, -g)]; blend(p, { ...p, body: [0.04 * g, 0.03, 0, 0.3, 0.1 * g, 0.06 * g], head: [0, 0.02, 0.05, 0.15, 0, 0], feet: [0, k[0] * 0.16, 0.16 - k[0] * 0.45, 0, k[1] * 0.16, 0.16 - k[1] * 0.45], wing: [0.3, 0.1 * g], tail: [0, 0.2 * g] }, E);
        if ((this.strawT = (this.strawT || 0) - 1) < 0 && abs(g) > 0.8) { this.strawT = 7; this.events.push({ type: 'straw', p: new THREE.Vector3(g > 0 ? -0.2 : 0.2, 0.35, -0.3) }); }
      }
      if (ak === 'dizzy') { const a = sin(t * 5), b = cos(t * 5); blend(p, { ...p, body: [0.09 * a, -0.05, 0.03 * b, 0.05 * b, 0.1 * b, 0.19 * a], head: [0.11 * a, -0.04, 0.07 * b, 0.08 * b, 0.16 * b, 0.3 * sin(t * 5 - 0.8)], feet: [-0.06, 0, 0.05, 0.06, 0, 0.05], wing: [0.75 + 0.3 * a, 0.12 * b], tail: [0, 0.25 * a] }, E); }
      if (ak === 'wiggle') { const q = sin(t * 19); blend(p, { ...p, body: [0.045 * q, duck ? -0.1 : -0.14, 0, -0.03, 0.14 * q, 0.1 * q], head: [0, -0.12, -0.02, 0, 0, -0.05 * q], wing: [0.42 + 0.12 * q, 0], tail: [0, 0.55 * q] }, E); }
    }
    const d = w.drag, T = this.tgt, bb = p.body;
    let strike = 0, reach = 0, lunge = 0;
    if (A) {
      const a = A.t; reach = ss(0, 0.2, a) * ss(1, 0.7, a); strike = ss(0.2, 0.42, a) * ss(1, 0.55, a);
      lunge = clamp(T.z - (duck ? 1.45 : 1.3), -0.35, 1.7) * strike;
      if (a > 0.42 && !A.hit) { A.hit = true; this.events.push({ type: 'hit', p: T.clone() }); }
      p.head[2] -= 0.12 * reach * (1 - strike); p.head[1] += 0.06 * reach * (1 - strike); bb[3] += -0.12 * reach * (1 - strike) + 0.42 * strike; bb[2] += lunge + 0.06 * strike; p.wing[0] += reach * (duck ? 1.1 : 0.8); p.wing[1] += reach * 0.3 * sin(t * 30);
    }
    if (peck) { bb[3] += 0.5 * peck; bb[2] += 0.0; }
    if (d > 0.001) { const g = sin(t * (duck ? 14 : 24)); bb[3] = mix(bb[3], 0.22, d); bb[2] -= 0.1 * d; bb[4] += 0.1 * d * sin(t * 12); bb[5] += 0.07 * d * sin(t * 12); p.wing[0] = mix(p.wing[0], duck ? 1.2 : 1.35, d); p.wing[1] = mix(p.wing[1], 0.55 * g, d); p.tail[1] += 0.3 * d * g; bb[1] += (duck ? 0.02 : 0.05) * d * (1 + sin(t * 24)); }
    bb[5] -= this.lag * 0.04 * w.move;
    B.body.position.copy(R.body).add(_v.set(bb[0], bb[1], bb[2])); B.body.rotation.set(bb[3], bb[4], bb[5], 'YXZ');
    const breathe = 1 + 0.016 * br; B.body.scale.set(breathe, breathe, 1);
    // head keeps itself level: follow the body point, minus most of its swing
    const hp = B.head.position; this.bodyPoint(R.head, hp); hp.y = mix(hp.y, R.head.y + bb[1], 0.45); hp.x = mix(hp.x, 0, 0.5);
    const isRest = max(w.sit, w.sleep); hp.x += p.head[0]; hp.y += p.head[1] - bb[1] * isRest; hp.z += p.head[2];
    let hx = p.head[3] - 0.1 * (1 - w.sleep) + this.lookP + bb[3] * 0.25, hy = p.head[4] + this.lookY + this.lag * 0.06, hz = p.head[5];
    const off = _f.set(...this.S.beak).sub(R.head);
    const grab = (T2, k, pitch) => { const o = _h.copy(off).applyAxisAngle(_x, pitch); hp.lerp(_v.copy(T2).sub(o), k); hx = mix(hx, pitch, k); hy *= 1 - k; };
    if (strike) grab(T, strike, 0.55);
    if (peck) grab(_g.set(0, 0.06, 0.95), peck, 1.0);
    if (d > 0.001) grab(_g.set(T.x, T.y + 0.04, T.z), d, 0.3);
    B.head.rotation.set(hx, hy, hz, 'YXZ');
    // neck stretches from body to head
    const nb = this.bodyPoint(R.neck, new THREE.Vector3()), n = B.neck; n.position.copy(nb);
    const v = hp.clone().sub(nb), L = v.length() || 0.01, len = R.head.y - R.neck.y; n.quaternion.setFromUnitVectors(_up, v.divideScalar(L)); n.scale.y = L / len; n.scale.x = n.scale.z = clamp(1 / Math.sqrt(L / len), 0.82, 1.12);
    for (let i = 0; i < 2; i++) {
      const rest = R['p' + i], ft = _f.set(rest.x + p.feet[i * 3], rest.y + p.feet[i * 3 + 1], rest.z + p.feet[i * 3 + 2]);
      if (lunge) ft.z += lunge * 0.85;
      if (d > 0.01) { const s = sin(t * 18 + i * PI); ft.y += max(0, s) * 0.1 * d; }
      B['p' + i].position.copy(ft); B['p' + i].rotation.x = p.feet[i * 3 + 1] * 2.4;
      const hip = this.bodyPoint(R['l' + i], _h); if (hip.y < ft.y + 0.06) hip.y = ft.y + 0.06; this.aim('l' + i, hip, ft, 0.35);
      const s = i ? 1 : -1; B['w' + i].rotation.set(0, -s * 0.35 * p.wing[0], s * (p.wing[0] + p.wing[1] * (p.wing[0] > 0.2 ? 1 : 0)), 'YXZ');
    }
    B.tail.rotation.set(p.tail[0], p.tail[1], 0);
    let mo = max(strike > 0.02 ? (A.t < 0.42 ? 1 : 0.35) : 0, d * 0.25, w.run * w.move * 0.4, F && fk === 0 && duck ? 0.3 : 0);
    if (ak === 'yawn') mo = max(mo, E); if (ak === 'dizzy') mo = max(mo, 0.45 * E);
    this.sh.uMouth.value = mo;
    if (this.jaw) { // hinge the lower beak at the back of the mouth
      const py = this.S.beak[1] - 0.02, pz = 0.55; this.jaw.rotation.x = mo * 0.5; const o = _v.set(0, py, pz); const r = o.clone().applyAxisAngle(_x, mo * 0.5); this.jaw.position.copy(R.head).negate().add(o).sub(r);
    }
    this.placeCollar(0.5, bb[3]);
  }

  placeCollar(k, pitch) {
    const N = this.S.neck, R = this.rest, c = this.collar, B = this.B, rest = V(N.p);
    const a = this.bodyPoint(rest, new THREE.Vector3());
    const b = rest.clone().sub(R.head).applyQuaternion(B.head.quaternion).add(B.head.position);
    c.position.lerpVectors(a, b, k); c.quaternion.slerpQuaternions(B.body.quaternion, B.head.quaternion, k);
    if (!this.cat) { c.quaternion.slerp(B.neck.quaternion, 0.6); }
  }
}

const eulerFacing = (yaw) => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI / 2))); return [e.x, e.y, e.z]; };
const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _h = new THREE.Vector3(), _g = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
const _down = new THREE.Vector3(0, -1, 0), _up = new THREE.Vector3(0, 1, 0), _x = new THREE.Vector3(1, 0, 0);
