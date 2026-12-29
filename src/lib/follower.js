// Decides where the character goes: chase the pointer across a flat floor seen from a high angle.
import * as THREE from 'three';
import { ELEV } from './stage.js';
const S = Math.sin(ELEV), C = Math.cos(ELEV), TAP_H = 0.35;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// What each one does before lying down: [habit, seconds]
export const ROUTINE = {
  cat: [['circle', 2.3], ['knead', 1.9]],
  duck: [['circle', 1.5], ['preen', 1.6], ['wiggle', 0.9]],
  chicken: [['scratch', 1.6], ['circle', 1.5], ['wiggle', 0.9]],
};
export const YAWN = 1.6;
const FACE = 0.3, CLICK_PATIENCE = 0.2;
// Circling the pointer around it: turns fade at CALM_DOWN radians a second, and SPUN of them left over make it dizzy.
const SPUN = 4 * Math.PI, CALM_DOWN = 2.5, DIZZY = 3.4, WHIRL = 1;

export class Follower {
  constructor(x, y) { this.x = x; this.y = y; this.h = 0.4; this.vx = 0; this.vz = 0; this.idle = 0; this.go = 0; this.rest = 0; this.queue = 0; this.held = 0; this.drag = false; this.last = null; this.mode = 'follow'; this.mt = 0; this.bed = null; this.grabbed = false; this.spin = 0; this.around = null; }

  // cur: pointer in screen px, S px per world unit
  step(dt, cur, down, clicked, char, o) {
    const u = o.scale, tx = (cur.x - this.x) / u, tz = ((cur.y - this.y) / u + TAP_H * C) / S;
    const dist = Math.hypot(tx, tz) || 1e-4, dir = Math.atan2(tx, tz);
    // Coming from below, stand further back so the body never covers what is being pointed at.
    const under = Math.max(0, -tz / dist) ** 2;
    const moved = this.last ? Math.hypot(cur.x - this.last.x, cur.y - this.last.y) : 0; this.last = { x: cur.x, y: cur.y };

    if (this.mode === 'dizzy') return this.dizzy(dt);
    this.circled(dt, cur, u); if (Math.abs(this.spin) > SPUN) { this.mode = 'dizzy'; this.mt = 0; this.h0 = this.h; this.way = Math.sign(this.spin); this.bed = null; this.queue = 0; this.rest = 0; this.go = 0; return this.dizzy(dt); }

    if (clicked) { this.queue = CLICK_PATIENCE; this.from = { ...cur }; this.held = 0; }
    if (down) { this.held += dt; if (!this.drag && this.held > 0.12 && this.from && Math.hypot(cur.x - this.from.x, cur.y - this.from.y) > 7) this.drag = true; }
    else { if (this.drag) { this.drag = false; if (this.grabbed) { char.happy = 1.1; this.love = true; } this.grabbed = false; } this.held = 0; }

    const awake = moved > 1.5 || clicked || down;
    if (awake) {
      if (this.mode !== 'follow' && this.mode !== 'exit') {
        char.jump(2.6); this.mode = this.bed && char.cat && this.indoors ? 'exit' : 'follow'; this.mt = 0; this.indoors = false; // out through the door, not the roof
      }
      this.idle = 0; this.rest = 0;
    } else if (!this.go && this.mode === 'follow') this.idle += dt;
    if (this.mode === 'follow') {
      this.rest = this.idle > o.restAfter ? 1 : 0;
      if (this.idle > o.restAfter * 2 + 4) { this.mode = 'yawn'; this.mt = 0; this.bed = o.home ? o.homeAt() : null; }
    }
    if (this.mode !== 'follow') return this.bedtime(dt, char, o);

    const R = this.drag ? 1.05 + 1.0 * under : 1.35 + o.gap + 1.55 * under, err = dist - R;
    if (!this.go) { if (err > (this.drag ? 0.12 : 0.45)) this.go = 1; else if (err < -0.65 && !this.drag) this.go = -1; }
    else if (this.go > 0 ? err < 0.05 : err > -0.08) this.go = 0;
    let v = 0; const cap = 24 * o.speed * Math.max(1, 50 / u); // small characters still cross the screen quickly
    if (this.go > 0) v = clamp(err * (this.drag ? 9 : 3.3), 0.8, cap * (this.drag ? 1.8 : 1)); else if (this.go < 0) v = -1.5;
    const k = 1 - Math.exp(-(this.drag ? 22 : 10) * dt), gx = (tx / dist) * v, gz = (tz / dist) * v;
    this.vx += (gx - this.vx) * k; this.vz += (gz - this.vz) * k;
    const dx = this.vx * dt, dz = this.vz * dt; this.x += dx * u; this.y += dz * u * S;

    const sp = Math.hypot(this.vx, this.vz), fwd = this.go >= 0;
    let want = sp > 0.5 && fwd && !this.drag ? Math.atan2(this.vx, this.vz) : dir;
    if (this.rest) want = clamp(wrap(dir), -0.85, 0.85); // settle down facing you
    const turn = clamp(wrap(want - this.h) * (this.rest ? 2.5 : 11), -13, 13); this.h = wrap(this.h + turn * dt);

    const reach = Math.min(dist, R + 0.5), a = wrap(dir - this.h);
    const target = new THREE.Vector3(Math.sin(a) * reach, TAP_H, Math.cos(a) * reach);
    if (this.queue > 0) { this.queue -= dt; if (!this.drag && err < 0.9 && Math.abs(a) < 0.9) { char.tap(target); this.queue = 0; } if (this.drag) this.queue = 0; }
    return { drift: new THREE.Vector3(dx, 0, dz), ctl: { speed: fwd ? sp : -sp, turn, rest: this.rest, drag: (this.grabbed = this.drag && (this.grabbed || err < 0.9)) && err < 1.6, target, look: [a, sp > 0.5 ? 0 : clamp(0.12 - 0.1 * (dist - 1.3), -0.1, 0.2)] } };
  }

  // Adds up how far the pointer has gone around the middle of the body. Back and forth cancels out.
  circled(dt, cur, u) {
    const x = cur.x - this.x, y = cur.y - this.y + 0.8 * C * u, a = Math.hypot(x, y) > 0.35 * u ? Math.atan2(x, y) : null;
    const d = a === null || this.around === null ? 0 : wrap(a - this.around); this.around = a;
    if (this.mode !== 'follow' || this.drag) { this.spin = 0; return; }
    if (Math.abs(d) < 2.2) this.spin += d; // more than that is a jump across, not a turn
    this.spin = Math.sign(this.spin) * Math.max(0, Math.abs(this.spin) - CALM_DOWN * dt);
  }

  // Whirls on around the way it was going, ends up facing you, and wobbles until its head clears.
  dizzy(dt) {
    this.mt += dt; const p = Math.min(1, this.mt / WHIRL), e = 1 - (1 - p) ** 3, off = wrap(FACE - this.h0), total = off + (off * this.way < 0 ? 2 : 1) * 2 * Math.PI * this.way;
    const h = this.h0 + total * e + 0.22 * p * Math.sin(this.mt * 3.1), turn = wrap(h - this.h) / dt; this.h = wrap(h);
    this.vx = this.vz = 0; this.idle = 0; this.held = 0;
    if (this.mt >= DIZZY) { this.mode = 'follow'; this.mt = 0; this.spin = 0; this.around = null; }
    return { drift: new THREE.Vector3(), ctl: { speed: 0, turn, rest: 0, drag: false, target: null, look: [0, 0], act: { k: 'dizzy', p: Math.min(1, this.mt / DIZZY || 1) } } };
  }

  walkTo(x, y, dt, o, max, back) {
    const u = o.scale, tx = (x - this.x) / u, tz = (y - this.y) / u / S, d = Math.hypot(tx, tz) || 1e-4, v = Math.min(clamp(d * 3.6, 0.9, max), d / dt), k = 1 - Math.exp(-14 * dt);
    this.vx += ((tx / d) * v - this.vx) * k; this.vz += ((tz / d) * v - this.vz) * k;
    const dx = this.vx * dt, dz = this.vz * dt; this.x += dx * u; this.y += dz * u * S;
    const turn = clamp(wrap((back ? FACE : Math.atan2(this.vx, this.vz)) - this.h) * 11, -13, 13); this.h = wrap(this.h + turn * dt);
    return { d, turn, dx, dz, sp: Math.hypot(this.vx, this.vz) * (back ? -1 : 1) };
  }

  // yawn > run home > routine > climb in > asleep. Without a home, the routine happens on the spot.
  bedtime(dt, char, o) {
    this.mt += dt; const t = this.mt, b = this.bed, next = (m) => { this.mode = m; this.mt = 0; this.stepNo = 0; };
    const out = (c = {}, dx = 0, dz = 0) => ({ drift: new THREE.Vector3(dx, 0, dz), ctl: { speed: 0, turn: 0, rest: this.rest, drag: false, target: null, look: [0, 0], lift: b && this.indoors ? b.lift : 0, ...c } });
    const front = b && { x: b.x, y: b.y + b.front * o.scale * S }, fast = 24 * o.speed * Math.max(1, 50 / o.scale);
    this.rest = 0;
    if (this.mode === 'yawn') {
      this.vx = this.vz = 0; const turn = wrap(clamp(this.h, -0.85, 0.85) - this.h) * 4; this.h += turn * dt;
      if (t > YAWN) next(b ? 'run' : 'routine'); return out({ act: { k: 'yawn', p: Math.min(1, t / YAWN) }, turn });
    }
    if (this.mode === 'run' || this.mode === 'exit') {
      const g = this.walkTo(front.x, front.y, dt, o, this.mode === 'exit' ? 9 : Math.min(fast, 16 * Math.max(1, 50 / o.scale)));
      if (g.d < 0.1 || (this.mode === 'exit' && t > 0.6)) { if (this.mode === 'exit') next('follow'); else if (char.cat) next('routine'); else { next('enter'); this.indoors = true; char.jump(3.4); } }
      return out({ speed: g.sp, turn: g.turn }, g.dx, g.dz);
    }
    if (this.mode === 'enter') {
      this.indoors = true; const g = this.walkTo(b.x, b.y, dt, o, char.cat ? 1.7 : 3.4, char.cat);
      if (g.d < 0.07) { this.vx = this.vz = 0; next(char.cat ? 'asleep' : 'routine'); }
      return out({ speed: g.sp, turn: g.turn }, g.dx, g.dz);
    }
    if (this.mode === 'routine') {
      this.vx = this.vz = 0; const list = ROUTINE[char.sp], [k, len] = list[this.stepNo]; const p = Math.min(1, t / len);
      if (t <= dt * 1.5) this.h0 = this.h;
      if (t >= len) { this.mt = 0; if (++this.stepNo >= list.length) next(char.cat && b ? 'enter' : 'asleep'); }
      if (k !== 'circle') { const turn = wrap(FACE - this.h) * 7; this.h = wrap(this.h + turn * dt); return out({ act: { k, p }, turn }); }
      const turns = char.cat ? 2 : 1, total = wrap(FACE - this.h0) + 2 * Math.PI * turns, e = p * p * (3 - 2 * p), h = this.h0 + total * e, w = (h - (this.hl ?? this.h0)) / dt; this.hl = p >= 1 ? undefined : h; this.h = wrap(h);
      const r = char.cat ? 0.3 : 0.08, dx = Math.sin(h) * w * r * dt, dz = Math.cos(h) * w * r * dt; this.x += dx * o.scale; this.y += dz * o.scale * S;
      return out({ speed: 1.3 * Math.min(1, w / 2), turn: w * 0.5 }, dx, dz);
    }
    this.rest = 2; const turn = wrap(FACE - this.h) * 3; this.h = wrap(this.h + turn * dt); return out();
  }
}
