// Builds models for the pet away from the studio's own work, so nothing stutters. Asked with { sp, look, file }.
import { parentPort } from 'worker_threads'; import fs from 'fs'; import { bake } from './lib/bake.js';
parentPort.on('message', ({ id, sp, look, file }) => {
  let error = null; try { fs.writeFileSync(file + '.tmp', bake(sp, look)); fs.renameSync(file + '.tmp', file); } catch (e) { error = String(e?.stack || e); }
  parentPort.postMessage({ id, error });
});
