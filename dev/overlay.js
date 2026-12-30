import * as THREE from 'three';
import { Stage, VIEW, ELEV } from '../src/lib/stage.js'; import { Character } from '../src/lib/character.js'; import { Follower } from '../src/lib/follower.js';
import { HOMES } from '../src/lib/home.js'; import { pointerArt } from './pointer.js';
const api = window.critter, cv = document.getElementById('c'), hv = document.getElementById('h');
const CALM = 28; // ms between looks at the pointer while nothing much happens: about 30 pictures a second, or 10 asleep
const NEAR = 2.1, WIDE = 8, HVIEW = 4.8; // how close it must be to share one picture with its home; the views (world units) for that and for the home alone
let cfg, stage, chars = {}, fol, inbox = null, clicks = 0, last = performance.now(), acc = 0, skip = 0, key = '', home = null, art = '', win = null, displays = [];

function apply(c) {
  cfg = c; const sp = c.species;
  if (!chars[sp]) chars[sp] = new Character(sp);
  chars[sp].setLook(c.looks[sp]); if (stage.char !== chars[sp]) { stage.set(chars[sp]); dropHome(); }
  stage.border = c.border; cv.style.opacity = hv.style.opacity = c.opacity;
  const k = c.pointer + c.looks[sp].a; if (c.pointer !== 'windows' && k !== art) api.pointerArt(pointerArt(c.pointer, c.looks[sp].a)); art = k;
}
function fit(view) {
  const k = cfg.size + '|' + devicePixelRatio + '|' + view; if (k === key) return; key = k;
  const px = Math.round(view * cfg.size); cv.style.width = cv.style.height = px + 'px'; stage.size(px, devicePixelRatio, view);
}
// Bottom left of the screen it is on, standing on the taskbar beside the Start button.
function homeAt() {
  const H = HOMES[cfg.species], u = cfg.size, d = displays.find((q) => fol.x >= q.x && fol.x < q.x + q.width && fol.y >= q.y && fol.y < q.y + q.height) || displays[0] || win, a = d.area || d;
  return { x: a.x + H.half * u + 12, y: a.y + a.height - H.below * Math.sin(ELEV) * u - 5, front: H.front, lift: H.lift };
}
function dropHome() { home = null; stage.setHome(null); hv.style.visibility = 'hidden'; if (fol && fol.mode !== 'follow') { fol.mode = 'follow'; fol.idle = 0; fol.indoors = false; } }
function updateHome(dt) {
  if (fol.bed && fol.mode !== 'follow' && fol.mode !== 'exit' && (!home || home.closing)) {
    if (!home) { stage.homePicture(cfg.species, hv, HVIEW, cfg.size, devicePixelRatio); key = ''; }
    home = { ...fol.bed, t: home ? home.t : 0, size: cfg.size };
  }
  if (!home) return VIEW;
  const u = cfg.size, dx = (home.x - fol.x) / u, dz = (home.y - fol.y) / u / Math.sin(ELEV), d = Math.hypot(dx, dz);
  if (fol.mode === 'follow') { home.wait = (home.wait || 0) + dt; if (d > 1.7 || home.wait > 0.7) home.closing = true; }
  home.t = Math.max(0, Math.min(1, home.t + (home.closing ? -dt / 0.28 : dt / 0.5)));
  if ((home.closing && home.t <= 0) || home.size !== u) { home = null; stage.setHome(null); hv.style.visibility = 'hidden'; return VIEW; }
  const q = home.t - 1, s = Math.max(0.001, home.closing ? home.t * home.t : 1 + 2.7 * q * q * q + 1.7 * q * q), near = d < NEAR; // springs up with a little overshoot
  if (near) { stage.setHome(cfg.species, dx, dz); stage.home.scale.setScalar(s); stage.mat.scale.set(1.62 * s, 1.5 * s, 1); hv.style.visibility = 'hidden'; return WIDE; }
  stage.setHome(null); const px = Math.round(HVIEW * u), foot = stage.cy * Math.cos(ELEV) * u;
  hv.style.width = hv.style.height = px + 'px'; hv.style.transformOrigin = `50% ${px / 2 + foot}px`; hv.style.visibility = 'visible';
  hv.style.transform = `translate(${home.x - win.x - px / 2}px,${home.y - win.y - px / 2 - foot}px) scale(${s.toFixed(4)})`; return VIEW;
}
api.onState((s) => { inbox = s; if (s.clicked) clicks++; });
api.onSettings(apply);
(async () => {
  const c = await api.get(); stage = new Stage(cv); apply(c); api.tick(); requestAnimationFrame(loop);
})();
// Standing, sitting or asleep, with everything quick (stars, hearts, the house popping up or away) finished.
const calm = () => !!fol && (fol.mode === 'asleep' ? fol.mt > 1.5 : fol.mode === 'follow' && fol.idle > 1.2 && !home);
function next() {
  if (calm()) setTimeout(() => { api.tick(); requestAnimationFrame(loop); }, CALM); // ask last, so the answer is fresh
  else { api.tick(); requestAnimationFrame(loop); }
}
function loop(now) {
  const s = inbox; if (!s) { requestAnimationFrame(loop); if (now - last > 500) { last = now; api.tick(); } return; }
  inbox = null; try { frame(now, s); } finally { next(); } // one bad picture must not stop the rest
}
function frame(now, s) {
  const dt = Math.min(0.25, (now - last) / 1000); last = now; win = s.win; displays = s.displays;
  if (!fol) { fol = new Follower(s.cur.x - 90, s.cur.y + 24); cv.style.visibility = 'visible'; }
  acc += dt; const lazy = fol.mode === 'asleep' && calm() ? 3 : 1; // draw even less often while it sleeps
  const wake = s.down || clicks || !fol.last || Math.hypot(s.cur.x - fol.last.x, s.cur.y - fol.last.y) > 1; if (++skip < lazy && !wake) return;
  skip = 0; const ch = stage.char, o = { scale: cfg.size, gap: cfg.gap, speed: cfg.speed, restAfter: cfg.restAfter, home: cfg.home, homeAt };
  // Slow computer? Take several small steps per picture, so it still keeps up with the pointer.
  const total = acc, n = Math.max(1, Math.ceil(acc / 0.034)), d = acc / n; acc = 0;
  for (let i = 0; i < n; i++) { const r = fol.step(d, s.cur, s.down, i === 0 && clicks > 0, ch, o); ch.update(d, r.ctl); stage.heading = fol.h; stage.tick(d, r.drift); }
  clicks = 0; const view = updateHome(total); fit(view);
  if (fol.love) { fol.love = false; stage.emit('heart', new THREE.Vector3(0, 2.3, 0), { v: new THREE.Vector3(0.1, 0.5, 0), life: 1.1, s: 0.42 }); }
  // hop to whichever screen it has walked onto
  const w = win, inside = (b) => fol.x >= b.x && fol.x < b.x + b.width && fol.y >= b.y && fol.y < b.y + b.height;
  if (!inside(w)) { const q = displays.find(inside); if (q) api.move(q.id); }
  const px = Math.round(view * cfg.size); cv.style.transform = `translate(${(fol.x - w.x - px / 2).toFixed(2)}px,${(fol.y - w.y - px / 2 - stage.cy * Math.cos(ELEV) * cfg.size).toFixed(2)}px)`;
  stage.render();
}
