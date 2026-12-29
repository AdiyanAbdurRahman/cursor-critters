import './studio.css';
import { Stage, ELEV } from './lib/stage.js'; import { Character } from './lib/character.js';
import { ROUTINE, YAWN } from './lib/follower.js';
import { HOMES } from './lib/home.js'; import { showNews } from './lib/news.js';
import { SPECIES, NECK, HAT, FACE, lookOf } from './lib/species.js'; import * as THREE from 'three';
const api = window.critter || { get: async () => ({ visible: true, species: 'cat', looks: null, size: 29, speed: 1, gap: 0.2, restAfter: 8, border: true, opacity: 1, pointer: 'windows', startup: false, home: true }), set() {}, onSettings() {}, pointerArt() {}, update: async () => ({ state: 'idle', current: '' }), onUpdate() {} };
const $ = (s) => document.querySelector(s), el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) a in e && a !== 'role' ? (e[a] = v) : e.setAttribute(a, v); e.append(...k); return e; };
const PAL = {
  fur: ['#ffffff', '#ffe9c9', '#ffa94a', '#c9682f', '#77503f', '#a9b4c6', '#4a4660'], bird: ['#ffffff', '#ffd93b', '#ffa94a', '#c9682f', '#a9dcf2', '#d6b8f2', '#4d5274'],
  eye: ['#8ccf5a', '#ffd23e', '#58aef2', '#c78bf0', '#e88a3a', '#5b3a2a', '#ff8fa8'], d: ['#ffc02e', '#ff9a35', '#ff7a4a', '#f7a6b0', '#b9bdd2', '#6b6880', '#8a5a3a'], e: ['#ee3e46', '#ff7a59', '#ff8fb0', '#b32a52', '#8d64d8', '#4a4660', '#ffb52e'],
  acc: ['#ef4056', '#ffd23e', '#3fae8f', '#2f7fe0', '#8d64d8', '#ff86a8', '#2b1a2e'],
};
let cfg, stage, thumb, chars = {}, act = 'stand', yaw = -0.0, elev = ELEV, zoom = 3.7, vy = 0, drag = null;

const cur = () => cfg.looks[cfg.species];
function save(p) { Object.assign(cfg, p); api.set(p); }
function setLook(p) { Object.assign(cur(), p); show(); save({ looks: cfg.looks }); face(cfg.species); if (['a'].some((k) => k in p)) pointer(); }
function show() { const s = cfg.species; chars[s] ||= new Character(s); chars[s].setLook(cur()); if (stage.char !== chars[s]) stage.set(chars[s]); stage.border = cfg.border; }

function snap(sp, look, tilt = 0.45) {
  const c = (thumb.c ||= {}), ch = (c[sp] ||= new Character(sp)); ch.setLook(look); thumb.set(ch); ch.w.move = 0; ch.blink = 9; ch.t = 2.4; ch.happy = 0;
  ch.update(0.001, { speed: 0, rest: 0, look: [0, 0] }); thumb.heading = tilt; thumb.tick(0.001); thumb.render(); return thumb.r.domElement.toDataURL();
}
const face = (sp) => { const i = document.querySelector(`#who [data-s=${sp}] img`); clearTimeout(face[sp]); face[sp] = setTimeout(() => { i.src = snap(sp, cfg.looks[sp]); }, i.src ? 120 : 0); };

const radio = (cls, on, p, ...k) => el('button', { className: cls, role: 'radio', 'aria-checked': String(on), ...p }, ...k);
function dots(key, pal, val, on) {
  const w = el('div', { className: 'dots', role: 'radiogroup', 'aria-label': key });
  const paint = (v) => { w.querySelectorAll('.dot').forEach((d) => d.setAttribute('aria-checked', String(d.dataset.c ? d.dataset.c === v : !pal.includes(v)))); };
  for (const c of pal) { const b = radio('dot', false, { onclick: () => { on(c); paint(c); }, 'aria-label': c }); b.dataset.c = c; b.style.background = c; w.append(b); }
  const inp = el('input', { type: 'color', value: val.length === 7 ? val : '#ffffff', title: 'Pick any color', 'aria-label': 'Pick any color' }); inp.oninput = () => { on(inp.value); paint(inp.value); };
  const any = el('span', { className: 'dot any' }, inp); w.append(any); paint(val); return w;
}
function chips(opts, val, on) {
  const w = el('div', { className: 'chips', role: 'radiogroup' });
  for (const [k, n] of opts) w.append(radio('chip', k === val, { onclick: (e) => { w.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-checked', String(c === e.currentTarget))); on(k); } }, n));
  return w;
}
function lookPage() {
  const p = $('#look'), l = cur(), S = SPECIES[cfg.species], top = p.scrollTop; p.replaceChildren();
  const pick = (n) => { cfg.looks[cfg.species] = n; setLook({}); pointer(); lookPage(); chars[cfg.species].jump(); };
  const sheet = el('div', { id: 'sheet' });
  S.looks.forEach((q, i) => sheet.append(el('button', { onclick: () => pick(lookOf(cfg.species, i)) }, el('img', { src: snap(cfg.species, lookOf(cfg.species, i)), alt: '', draggable: false }), q.name)));
  p.append(el('h2', {}, 'Ready-made', el('button', { onclick: () => pick(random()) }, 'Surprise me')), sheet);
  p.append(el('h2', {}, 'Pattern'), chips(S.patterns.map((n, i) => [i, n]), l.pat, (pat) => setLook({ pat })));
  p.append(el('h2', {}, 'Colors'));
  for (const [k, n] of Object.entries(S.colors)) p.append(el('div', { className: 'row' }, el('span', {}, n), dots(n, k === 'eye' ? PAL.eye : k === 'd' ? PAL.d : k === 'e' ? PAL.e : cfg.species === 'cat' ? PAL.fur : PAL.bird, l[k], (v) => setLook({ [k]: v }))));
  for (const [k, n, set] of [['neck', 'Around the neck', NECK], ['hat', 'On the head', HAT], ['face', 'Glasses', FACE]]) {
    const c = el('div', { className: 'row sub', hidden: l[k] === 'none' }, el('span', {}, 'Color'), dots(n, PAL.acc, l[k + 'C'], (v) => setLook({ [k + 'C']: v })));
    p.append(el('h2', {}, n), chips(Object.entries(set), l[k], (v) => { setLook({ [k]: v }); c.hidden = v === 'none'; }), c);
  }
  p.scrollTop = top;
}
const one = (a) => a[(Math.random() * a.length) | 0];
function random() {
  const S = SPECIES[cfg.species], b = lookOf(cfg.species, (Math.random() * S.looks.length) | 0);
  return { ...b, pat: (Math.random() * S.patterns.length) | 0, neck: one(Object.keys(NECK)), neckC: one(PAL.acc), hat: Math.random() < 0.45 ? 'none' : one(Object.keys(HAT)), hatC: one(PAL.acc), face: Math.random() < 0.75 ? 'none' : one(['round', 'shades']) };
}
function deskPage() {
  const p = $('#desk'); p.replaceChildren();
  const range = (k, n, a, b, s, f, hint) => { const o = el('output', {}, f(cfg[k])), i = el('input', { type: 'range', min: a, max: b, step: s, value: cfg[k], id: 'r' + k }); i.oninput = () => { save({ [k]: +i.value }); o.value = f(+i.value); }; p.append(el('div', { className: 'set' }, el('label', { htmlFor: 'r' + k }, n, o), ...(hint ? [el('small', {}, hint)] : []), i)); };
  const check = (k, n, hint, after) => { const i = el('input', { type: 'checkbox', checked: cfg[k] }); i.onchange = () => { save({ [k]: i.checked }); after?.(); }; p.append(el('div', { className: 'set' }, el('label', {}, el('span', {}, n, el('small', { style: 'font-weight:500' }, hint)), i))); };
  range('size', 'Size', 16, 80, 1, (v) => (v < 24 ? 'Small' : v < 36 ? 'Medium' : v < 55 ? 'Large' : 'Huge'));
  range('speed', 'Running speed', 0.4, 1.8, 0.1, (v) => (v < 0.8 ? 'Lazy' : v < 1.3 ? 'Normal' : 'Zoomies'));
  range('gap', 'Distance from the pointer', 0, 2, 0.1, (v) => (v < 0.5 ? 'Close' : v < 1.3 ? 'Nearby' : 'Far'));
  range('restAfter', 'Rest after', 3, 60, 1, (v) => v + ' seconds', 'Sits down after this long without mouse movement. Bedtime comes a little later.');
  check('home', 'Goes home to sleep', 'A house or nest pops up at the bottom left of the screen. Off, it sleeps where it is.');
  range('opacity', 'Visibility', 0.3, 1, 0.05, (v) => Math.round(v * 100) + '%');
  p.append(el('div', { className: 'set' }, el('label', {}, 'Pointer'), el('small', {}, 'The sticker arrow replaces the normal arrow. The small dot also stays a dot over text and links. Everything goes back to normal when you hide the character or quit.'), chips([['windows', 'Windows arrow'], ['arrow', 'Sticker arrow'], ['dot', 'Small dot']], cfg.pointer, (v) => { cfg.pointer = v; pointer(); save({ pointer: v }); pointer(); })));
  check('border', 'White sticker border', 'Turn off for just the drawing.', show);
  check('startup', 'Start with Windows', 'Opens quietly, without this window.');
  p.append(el('div', { className: 'set' }, el('label', {}, 'Quick hide', el('output', {}, 'Ctrl + Alt + C')), el('small', {}, 'Shows or hides the character from anywhere. Closing this window keeps it running; quit from the icon near the clock.')));
}
const pointer = () => document.body.classList.toggle('dot-only', cfg.pointer === 'dot' && cfg.visible);
function live() { const b = $('#live'); b.setAttribute('aria-pressed', String(cfg.visible)); b.textContent = cfg.visible ? 'Hide from desktop' : 'Show on desktop'; pointer(); }
const VERB = { cat: 'Paw', duck: 'Nibble', chicken: 'Peck' };
function moves() {
  const m = $('#moves'); m.replaceChildren();
  for (const [k, n] of [['stand', 'Stand'], ['walk', 'Walk'], ['run', 'Run'], ['tap', VERB[cfg.species]], ['grab', 'Grab'], ['rest', 'Rest'], ['sleep', 'Sleep']])
    m.append(el('button', { 'aria-pressed': String(k === act), onclick: () => { if (k === 'tap') { act = 'stand'; chars[cfg.species].tap(FRONT); } else act = k; loop.bt = 0; moves(); } }, n));
}
function who() { document.querySelectorAll('#who button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.s === cfg.species))); }
function choose(s) { cfg.species = s; show(); chars[s].jump(); who(); moves(); lookPage(); $('#look').scrollTop = 0; pointer(); save({ species: s }); }
const FRONT = new THREE.Vector3(0, 0.35, 1.3);

function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.05, (now - loop.t) / 1000 || 0.016); loop.t = now; if (document.hidden) return;
  if (!drag) { yaw += vy * dt; vy *= Math.exp(-4 * dt); }
  const mat = $('#mat').getBoundingClientRect(), px = Math.round(Math.min(mat.width - 60, mat.height - 60)), k = px + '|' + devicePixelRatio + '|' + (loop.z = (loop.z || zoom) + (Math.max(zoom, loop.pop ? 4.7 : 0) - (loop.z || zoom)) * 0.25).toFixed(2);
  if (k !== loop.k) { loop.k = k; const c = $('#stage'); c.style.width = c.style.height = px + 'px'; stage.size(px, Math.min(devicePixelRatio, 2), loop.z); }
  // bedtime preview: yawn, routine, then the home pops up around it
  let ctl = {}, h = 0.45, zed = false; const c = stage.char;
  if (act === 'sleep') {
    let t = (loop.bt = (loop.bt || 0) + dt) - YAWN; if (t < 0) ctl.act = { k: 'yawn', p: 1 + t / YAWN };
    else { zed = true; for (const [k, len] of ROUTINE[cfg.species]) { if (t < len) { const p = t / len; if (k === 'circle') { h += p * p * (3 - 2 * p) * 2 * Math.PI; ctl.speed = 1.2; } else ctl.act = { k, p }; zed = false; break; } t -= len; } }
    if (zed && cfg.home) { loop.pop = Math.min(1, (loop.pop || 0) + dt / 0.45); ctl.lift = HOMES[cfg.species].lift; }
  }
  if (!(zed && cfg.home)) loop.pop = Math.max(0, (loop.pop || 0) - dt / 0.2);
  const q = (loop.pop || 0) - 1, sc = Math.max(0.001, 1 + 2.7 * q * q * q + 1.7 * q * q); if (loop.pop) { stage.setHome(cfg.species); stage.home.scale.setScalar(sc); stage.mat.scale.set(1.62 * sc, 1.5 * sc, 1); } else stage.setHome(null);
  stage.orbit(yaw, elev, 0.92); stage.heading = h;
  c.update(dt, { speed: act === 'walk' ? 1.5 : act === 'run' ? 6 : 0, rest: act === 'rest' ? 1 : zed ? 2 : 0, drag: act === 'grab', target: FRONT, look: act === 'stand' || act === 'rest' ? loop.look || [0, 0] : [0, 0], ...ctl });
  stage.tick(dt); stage.render();
}
(async () => {
  cfg = await api.get(); const first = !cfg.looks;
  cfg.looks = Object.fromEntries(Object.keys(SPECIES).map((s) => [s, { ...lookOf(s, 0), ...(cfg.looks?.[s] || {}) }]));
  stage = new Stage($('#stage'), { px: 400 }); thumb = new Stage(el('canvas'), { px: 200, dpr: 1, preserve: true }); thumb.size(200, 1, 3.0);
  if (first) save({ looks: cfg.looks }); show();
  for (const s of Object.keys(SPECIES)) { const b = radio('', false, { onclick: () => choose(s) }, el('img', { alt: '', draggable: false }), SPECIES[s].name); b.dataset.s = s; $('#who').append(b); face(s); }
  who(); moves(); lookPage(); deskPage(); live();
  $('#live').onclick = () => { save({ visible: !cfg.visible }); live(); };
  document.querySelectorAll('nav button').forEach((b) => (b.onclick = () => { document.querySelectorAll('nav button').forEach((q) => q.setAttribute('aria-selected', String(q === b))); for (const t of ['look', 'desk']) $('#' + t).hidden = t !== b.dataset.tab; }));
  api.onSettings((c) => { const sp = c.species !== cfg.species; cfg = c; live(); if (sp) { show(); who(); moves(); lookPage(); } });
  const news = (i) => showNews($('#up'), i); api.onUpdate(news); api.update().then(news);
  const cv = $('#stage');
  cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, d: 0 }; vy = 0; };
  cv.onpointermove = (e) => {
    const r = cv.getBoundingClientRect(); loop.look = [((e.clientX - r.left) / r.width - 0.5) * 1.6 - 0.45 + yaw, ((e.clientY - r.top) / r.height - 0.45) * 0.7];
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.d += Math.abs(dx) + Math.abs(dy);
    yaw -= dx * 0.011; vy = -dx * 0.011 * 40; elev = Math.max(-0.12, Math.min(1.45, elev + dy * 0.008));
  };
  cv.onpointerup = () => { if (drag && drag.d < 5) { vy = 0; if (act !== 'stand') { act = 'stand'; moves(); } stage.char.tap(FRONT); } drag = null; };
  cv.onwheel = (e) => { e.preventDefault(); zoom = Math.max(2.8, Math.min(5.5, zoom * (1 + e.deltaY * 0.0008))); };
  cv.ondblclick = () => { yaw = 0; elev = ELEV; zoom = 3.7; };
  requestAnimationFrame(loop);
})();
