// Keeps a ready-to-draw model of every character for the pet, in <settings folder>\pets.
const fs = require('fs'), path = require('path'), { createHash } = require('crypto'), { Worker } = require('worker_threads');
const VERSION = 2, ALL = ['cat', 'duck', 'chicken']; // raise VERSION when models change, so everybody's are made again
let worker = null, idle, last = 0; const waiting = new Map();

function build(job) {
  clearTimeout(idle);
  if (!worker) {
    const w = (worker = new Worker(path.join(__dirname, '..', 'dist', 'bake-worker.js'))), fail = (e) => { if (worker === w) worker = null; for (const [id, q] of waiting) if (q.w === w) { waiting.delete(id); q.no(e); } };
    w.on('message', ({ id, error }) => { const q = waiting.get(id); waiting.delete(id); if (!waiting.size) { idle = setTimeout(() => { if (worker === w) worker = null; w.terminate(); }, 5000); idle.unref?.(); } error ? q.no(new Error(error)) : q.ok(); });
    w.on('error', fail); w.on('exit', () => fail(new Error('stopped')));
  }
  return new Promise((ok, no) => { const id = ++last; waiting.set(id, { ok, no, w: worker }); worker.postMessage({ id, ...job }); });
}
const clone = (o) => JSON.parse(JSON.stringify(o));
// Makes whatever is missing or out of date; the character on the desktop goes first.
exports.refresh = async (settings) => {
  const { looks, species } = settings.get(); if (!looks) return; const dir = path.join(settings.dir, 'pets'); fs.mkdirSync(dir, { recursive: true });
  for (const sp of [species, ...ALL.filter((s) => s !== species)]) {
    const look = clone(settings.get().looks[sp] || {}), name = `${sp}-${createHash('sha1').update(VERSION + JSON.stringify(look)).digest('hex').slice(0, 16)}.pet`, file = path.join(dir, name);
    if (!fs.existsSync(file)) await build({ sp, look, file });
    if (settings.get().pets?.[sp] !== name) { settings.set({ pets: { ...settings.get().pets, [sp]: name } }); settings.write(); }
  }
  const keep = new Set(Object.values(settings.get().pets)); // the one on screen can't be deleted yet; it goes next time
  for (const f of fs.readdirSync(dir)) if (/^(cat|duck|chicken)-[0-9a-f]{16}\.pet(\.tmp)?$/.test(f) && !keep.has(f)) fs.rm(path.join(dir, f), { force: true }, () => {});
};
