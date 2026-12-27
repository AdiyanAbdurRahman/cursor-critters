import { Character } from '../src/lib/character.js'; import { Stage, ELEV } from '../src/lib/stage.js'; import { lookOf } from '../src/lib/species.js'; import * as THREE from 'three';
window.shot = (cells, cols, px) => {
  const out = document.createElement('canvas'); out.width = cols * px; out.height = Math.ceil(cells.length / cols) * px; const g = out.getContext('2d'); g.fillStyle = '#4b8f86'; g.fillRect(0, 0, out.width, out.height);
  const st = (window.st ||= new Stage(document.createElement('canvas'), { px, dpr: 1, preserve: true })); st.size(px, 1, 3.9); const chars = (window.ch ||= {});
  cells.forEach((q, i) => {
    const c = new Character(q.sp); c.t = q.t || 3; c.setLook({ ...lookOf(q.sp, q.i || 0), ...(q.look || {}) }); st.set(c); st.fx.forEach(f=>st.scene.remove(f.m)); st.fx = [];
    st.heading = q.h ?? 0.5; st.orbit(q.yaw || 0, q.el ?? ELEV); const ctl = { speed: 0, turn: 0, rest: 0, drag: false, target: null, look: [0, 0], ...(q.c || {}) }; if (ctl.target) ctl.target = new THREE.Vector3(...ctl.target);
    const n = q.n || 60; for (let k = 0; k < n; k++) { c.blink = 1; c.fid.t = 9; c.update(1 / 60, ctl); st.tick(1 / 60); }
    if (q.fid != null) { c.fid.k = q.fid; c.fid.t = -1; c.fid.a = 0.3; for (let k = 0; k < 20; k++) c.update(1 / 60, ctl); }
    if (q.tap) { c.tap(ctl.target); for (let k = 0; k < q.tap; k++) { c.blink = 1; c.update(1 / 60, ctl); st.tick(1 / 60); } }
    st.render(); g.drawImage(st.r.domElement, (i % cols) * px, Math.floor(i / cols) * px, px, px);
  });
  return out.toDataURL('image/jpeg', 0.9);
};
window.icon = () => { const st = new Stage(document.createElement('canvas'), { px: 512, preserve: true }); st.size(512, 1, 2.62); const c = new Character('cat'); c.setLook(lookOf('cat', 0)); st.set(c); st.heading = 0.4; c.t = 2.4; for (let k = 0; k < 20; k++) { c.blink = 1; c.update(1 / 60, { speed: 0, rest: 0, look: [0, 0] }); } st.tick(0.001); st.shadow.visible = false; st.orbit(0.0, ELEV, 1.02); st.render(); return st.r.domElement.toDataURL(); };
window.homes = (px, sleep) => { const out = document.createElement('canvas'); out.width = px * 3; out.height = px * 2; const g = out.getContext('2d'); g.fillStyle = '#7d93b5'; g.fillRect(0, 0, 9999, 9999); const st = new Stage(document.createElement('canvas'), { px, preserve: true });
  ['cat', 'duck', 'chicken'].forEach((sp, i) => { const c = new Character(sp); c.setLook(lookOf(sp, 0)); st.set(c); st.heading = 0.3; st.size(px, 1, 4.6); st.orbit(0, ELEV, 1.1);
    for (const r of [0, 1]) { st.setHome(sp); c.root.visible = !!r; st.shadow.visible = !!r; for (let k = 0; k < 200; k++) { c.fid.t = 9; c.update(1 / 60, { speed: 0, rest: 2, look: [0, 0], lift: st.home.userData.lift, curl: 1 }); } st.tick(0.001); st.fx.forEach((f) => st.scene.remove(f.m)); st.fx = []; st.render(); g.drawImage(st.r.domElement, i * px, r * px); } });
  return out.toDataURL('image/jpeg', 0.92); };
