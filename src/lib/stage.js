// Renders one character as a sticker: ink+paint pass, white paper border, floor shadow, little effects.
import * as THREE from 'three';
import { COMPOSITE } from './shaders.js';
import { buildHome } from './home.js';
THREE.ColorManagement.enabled = false;

export const ELEV = (35 * Math.PI) / 180;
export const VIEW = 5.2; // world units the canvas covers

function glyph(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.translate(64, 64); g.lineJoin = g.lineCap = 'round'; draw(g);
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; return t;
}
const INK = '#2b1a2e';
const shape = (path, fill, lw = 9) => glyph((g) => { path(g); g.strokeStyle = INK; g.lineWidth = lw * 2; g.stroke(); g.fillStyle = fill; g.fill(); });
const star = (g) => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 21 : 48, a = (i * Math.PI) / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); };
const heart = (g) => { g.beginPath(); g.moveTo(0, 42); g.bezierCurveTo(-62, -2, -40, -50, 0, -20); g.bezierCurveTo(40, -50, 62, -2, 0, 42); g.closePath(); };
const zed = (g) => { g.beginPath(); [[-32, -36], [34, -36], [34, -16], [-4, 18], [34, 18], [34, 38], [-36, 38], [-36, 20], [4, -16], [-32, -16]].forEach((p) => g.lineTo(...p)); g.closePath(); };
const straw = (g) => { g.beginPath(); g.moveTo(-44, 20); g.quadraticCurveTo(0, -30, 44, -22); g.lineTo(44, -8); g.quadraticCurveTo(4, -12, -38, 32); g.closePath(); };
const puff = (g) => { g.beginPath(); for (const [x, y, r] of [[-20, 8, 24], [20, 10, 22], [0, -12, 26]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } };

export class Stage {
  constructor(canvas, { px = 300, dpr = 1, preserve = false } = {}) {
    this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: preserve, powerPreference: 'low-power' });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.autoClear = false; this.r.setClearColor(0, 0);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
    this.scene = new THREE.Scene(); this.floor = new THREE.Scene(); this.spin = new THREE.Group(); this.scene.add(this.spin);
    this.rt = new THREE.WebGLRenderTarget(8, 8, { samples: 4, format: THREE.RGBAFormat });
    this.rt.texture.generateMipmaps = false;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...COMPOSITE, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: { tC: { value: this.rt.texture }, uPx: { value: new THREE.Vector2() }, uR: { value: 6 }, uBorder: { value: 1 }, uAlpha: { value: 1 } } }));
    this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad);
    const sm = new THREE.ShaderMaterial({ transparent: true, depthTest: false, premultipliedAlpha: true, uniforms: { a: { value: 0.3 } },
      vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u;uniform float a;void main(){float k=smoothstep(1.,.45,length(u))*a;gl_FragColor=vec4(vec3(.09,.05,.16)*k,k);}' });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sm); this.shadow.rotation.x = -Math.PI / 2; this.shadow.rotation.order = 'YXZ'; this.floor.add(this.shadow);
    this.fx = []; this.tex = { star: shape(star, '#ffd23e'), heart: shape(heart, '#ff6b86'), zed: shape(zed, '#8fd0ff'), puff: shape(puff, '#ffffff', 7), straw: shape(straw, '#f5cf62', 7) };
    this.orbit(0, ELEV); this.size(px, dpr); this.char = null; this.border = true; this.heading = 0; this.zT = 0; this.dT = 0;
  }
  size(px, dpr, view = VIEW) {
    this.px = px; this.dpr = dpr; this.view = view; const n = Math.round(px * dpr); this.r.setPixelRatio(1); this.r.setSize(n, n, false);
    const ssaa = n < 420 ? 2 : n < 800 ? 1.5 : 1, m = Math.round(n * ssaa); this.rt.setSize(m, m);
    this.bold = Math.max(1, Math.min(1.45, 42 / (px / view))); const u = this.quad.material.uniforms; u.uPx.value.set(1 / m, 1 / m); u.uR.value = (m / view) * 0.075 * this.bold;
    const h = view / 2; Object.assign(this.cam, { left: -h, right: h, top: h, bottom: -h }); this.cam.updateProjectionMatrix();
  }
  orbit(yaw, elev, cy = 0.95) {
    this.yaw = yaw; this.elev = elev; const d = 14;
    this.cam.position.set(Math.sin(yaw) * Math.cos(elev) * d, cy + Math.sin(elev) * d, Math.cos(yaw) * Math.cos(elev) * d); this.cam.lookAt(0, cy, 0); this.cy = cy;
  }
  set(char) { if (this.char) this.spin.remove(this.char.root); this.char = char; this.spin.add(char.root); }
  // home: show a house/nest at (x, z) from the character, in world units; null removes it
  setHome(sp, x = 0, z = 0) {
    const g = sp ? buildHome(sp) : null;
    if (this.home !== g) { if (this.home) this.scene.remove(this.home); this.home = g; if (g) this.scene.add(g); }
    if (!this.mat) { this.mat = new THREE.Mesh(this.shadow.geometry, this.shadow.material.clone()); this.mat.rotation.x = -Math.PI / 2; this.mat.material.uniforms.a.value = 0.34; this.floor.add(this.mat); }
    this.mat.visible = !!g; if (g) { g.position.set(x, 0, z); this.mat.position.set(x + 0.08, 0, z - 0.05); this.mat.scale.set(1.62, 1.5, 1); }
  }
  // a still picture of the empty home, for when nobody is near it
  homePicture(sp, canvas, view, scale, dpr) {
    const was = [this.px, this.dpr, this.view, this.home, this.home?.position.x, this.home?.position.z], ps = this.char.root.visible, fx = this.fx.map((f) => f.m.visible);
    this.char.root.visible = false; this.shadow.visible = false; this.fx.forEach((f) => (f.m.visible = false));
    this.size(Math.round(view * scale), dpr, view); this.setHome(sp); this.render();
    const c = this.r.domElement; canvas.width = c.width; canvas.height = c.height; canvas.getContext('2d').drawImage(c, 0, 0);
    this.char.root.visible = ps; this.shadow.visible = true; this.fx.forEach((f, i) => (f.m.visible = fx[i])); this.setHome(null); this.size(was[0], was[1], was[2]);
  }
  emit(kind, p, o = {}) {
    const m = new THREE.Mesh(this.pg ||= new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex[kind], transparent: true, alphaTest: 0.4, depthTest: o.depth ?? false }));
    m.renderOrder = 5; m.position.copy(p); m.quaternion.copy(this.cam.quaternion); this.scene.add(m);
    this.fx.push({ m, t: 0, life: 0.6, s: 0.4, v: new THREE.Vector3(), rot: 0, ...o });
  }
  toWorld(p) { return p.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.heading); }
  // drift: how far the character moved this frame, so effects stay where they were made
  tick(dt, drift) {
    const c = this.char; c.setInk(this.bold); this.spin.rotation.y = this.heading;
    for (const e of c.events.splice(0)) if (e.type === 'straw') { const p = this.toWorld(e.p); this.emit('straw', p, { v: this.toWorld(new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.5, -1.3)), g: 5, s: 0.32, life: 0.5, rot: 9 * (Math.random() - 0.5) }); } else if (e.type === 'hit') {
      const p = this.toWorld(e.p); for (let i = 0; i < 3; i++) { const a = -0.5 + i * 0.9 + Math.random() * 0.4; const up = new THREE.Vector3(Math.cos(a), Math.sin(a), 0).applyQuaternion(this.cam.quaternion); this.emit('star', p.clone().addScaledVector(up, 0.18), { v: up.multiplyScalar(1.5), s: 0.26 + Math.random() * 0.12, life: 0.42, rot: 4 }); }
    }
    if (c.w.sleep > 0.7) { if ((this.zT -= dt) < 0) { this.zT = 1.5; const h = c.B.head.getWorldPosition(new THREE.Vector3()); const r = new THREE.Vector3(1, 0, 0).applyQuaternion(this.cam.quaternion); this.emit('zed', h.addScaledVector(r, 0.45).add(new THREE.Vector3(0, 0.7, 0)), { v: r.multiplyScalar(0.16).add(new THREE.Vector3(0, 0.36, 0)), life: 2.3, s: 0.34, grow: 0.5, rot: 0.25 }); } }
    if (c.w.run > 0.6 && c.w.move > 0.5) { if ((this.dT -= dt) < 0) { this.dT = 0.13; const b = this.toWorld(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.12, -0.75)); this.emit('puff', b, { v: new THREE.Vector3(0, 0.5, 0), life: 0.38, s: 0.32, grow: 0.5, depth: true, rot: 2 }); } }
    this.fx = this.fx.filter((f) => {
      f.t += dt; const k = f.t / f.life; if (k >= 1) { this.scene.remove(f.m); f.m.material.dispose(); return false; }
      f.m.position.addScaledVector(f.v, dt); if (f.g) f.v.y -= f.g * dt; if (drift) f.m.position.sub(drift);
      const pop = Math.min(1, k * 7) * (k > 0.7 ? (1 - k) / 0.3 : 1); f.m.scale.setScalar(Math.max(0.001, f.s * (1 + (f.grow || 0) * k) * pop));
      f.m.quaternion.copy(this.cam.quaternion); f.m.rotateZ(f.rot * (k - 0.5) * 0.6); return true;
    });
    this.dizzyStars(c);
    const s = this.shadow, w = c.w, h = 1 - Math.min(0.5, c.hop * 0.5), lz = c.B.body.position.z;
    s.rotation.y = this.heading; const off = this.toWorld(new THREE.Vector3(0, 0, lz + (c.cat ? 0.02 : 0.05))); s.position.set(off.x + 0.06, 0, off.z);
    s.scale.set((c.cat ? 0.62 : 0.6) * h, (c.cat ? 0.92 : 0.72) * h, 1); s.material.uniforms.a.value = 0.36 * h;
  }
  // three stars going around its head
  dizzyStars(c) {
    const k = c.act === 'dizzy' ? c.actE : 0; if (k < 0.02 && !this.ring) return;
    if (!this.ring) { this.ring = new THREE.Group(); this.scene.add(this.ring); for (let i = 0; i < 3; i++) this.ring.add(new THREE.Mesh(this.pg ||= new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex.star, transparent: true, alphaTest: 0.4 }))); }
    this.ring.visible = k >= 0.02; if (!this.ring.visible) return;
    const H = c.S.head, R = H.r[0] * 1.2; c.root.updateWorldMatrix(true, true);
    const at = c.B.head.localToWorld(new THREE.Vector3(H.c[0], H.c[1] + H.r[1] * 0.95, H.c[2]).sub(c.rest.head));
    this.ring.children.forEach((m, i) => { const a = c.t * 4.5 + (i * 2 * Math.PI) / 3; m.position.set(at.x + Math.cos(a) * R, at.y + 0.06 * Math.sin(a * 2), at.z + Math.sin(a) * R); m.quaternion.copy(this.cam.quaternion); m.rotateZ(0.3 * Math.sin(a)); m.scale.setScalar(0.36 * k); });
  }
  render() {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam);
    r.setRenderTarget(null); r.clear(); r.render(this.floor, this.cam);
    this.quad.material.uniforms.uBorder.value = this.border ? 1 : 0; r.render(this.qs, this.cam);
  }
}
