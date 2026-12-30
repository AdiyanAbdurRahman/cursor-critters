// The settings file, shared with the pet (native/app.h). Each side changes only its own values, in a fresh copy.
const fs = require('fs'), path = require('path');
const defaults = { visible: true, species: 'cat', looks: null, size: 29, speed: 1, gap: 0.2, restAfter: 8, border: true, opacity: 1, pointer: 'windows', startup: false, home: true, pets: {}, v: 2 };

exports.open = (dir, changed = () => {}) => {
  const file = path.join(dir, 'settings.json'); let cfg, timer, seen = '';
  const read = () => {
    const text = fs.readFileSync(file, 'utf8'), old = JSON.parse(text); seen = text;
    if (!old.v) { old.size = Math.max(16, Math.round((old.size || 58) / 2)); old.v = 2; } // version 1 drew everything twice as big
    return { ...defaults, ...old };
  };
  const again = (n = 5) => { for (;;) try { return read(); } catch (e) { if (e.code === 'ENOENT' || e instanceof SyntaxError || !n--) return null; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); } }; // busy for a moment
  cfg = again() || { ...defaults }; let mine = {};
  const write = () => {
    clearTimeout(timer); timer = null; if (!Object.keys(mine).length) return;
    const next = { ...(again() || cfg), ...mine }, text = JSON.stringify(next, null, 1), tmp = file + '.studio.tmp';
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(tmp, text); for (let n = 10; ; ) try { fs.renameSync(tmp, file); break; } catch (e) { if (!n--) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15); } mine = {}; seen = text; Object.assign(cfg, next); } catch (e) { console.error('settings', e.message); }
  };
  return {
    dir, get: () => cfg, write,
    set(p) { Object.assign(cfg, p); Object.assign(mine, p); timer ||= setTimeout(write, 60); }, // sliders send many
    watch() { // hidden, shown or switched from the tray meanwhile
      fs.mkdirSync(dir, { recursive: true }); let t;
      fs.watch(dir, (_, f) => { if (f !== 'settings.json') return; clearTimeout(t); t = setTimeout(() => { const was = seen, now = again(); if (!now || seen === was) return; Object.assign(cfg, now, mine); changed(cfg); }, 30); }).on('error', () => {});
    },
  };
};
