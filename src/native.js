// The few Windows calls the app needs: is a mouse button down, and swapping the arrow pointer (see native/winmouse.c).
let u = null;
if (process.platform === 'win32') { try { u = require('../native/winmouse.node'); } catch (e) { console.error('winmouse', e); } }
let swapped = false;
exports.ok = () => !!(u && u.buttons);
// "hit" = pressed since the last look, so quick clicks are never missed
exports.buttons = () => { const b = u ? u.buttons() : 0; return { down: (b & 1) !== 0, hit: (b & 2) !== 0 }; };
exports.setPointer = (file, all) => { swapped = !!(u && (all ? u.setAll(file) : u.setPointer(file))) || swapped; return swapped; };
exports.resetPointer = (force) => { if (u && (swapped || force)) { u.resetPointer(); swapped = false; } };

// images: [{ size, data: RGBA bytes, hx, hy }] -> .cur file bytes
exports.cur = (images) => {
  const head = Buffer.alloc(6 + 16 * images.length); head.writeUInt16LE(2, 2); head.writeUInt16LE(images.length, 4);
  const blobs = []; let off = head.length;
  images.forEach(({ size: n, data, hx, hy }, i) => {
    const mask = Math.ceil(n / 32) * 4 * n, b = Buffer.alloc(40 + n * n * 4 + mask);
    b.writeUInt32LE(40, 0); b.writeInt32LE(n, 4); b.writeInt32LE(n * 2, 8); b.writeUInt16LE(1, 12); b.writeUInt16LE(32, 14);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const s = ((n - 1 - y) * n + x) * 4, d = 40 + (y * n + x) * 4;
      b[d] = data[s + 2]; b[d + 1] = data[s + 1]; b[d + 2] = data[s]; b[d + 3] = data[s + 3];
      if (!data[s + 3]) b[40 + n * n * 4 + y * Math.ceil(n / 32) * 4 + (x >> 3)] |= 0x80 >> (x & 7);
    }
    const e = 6 + i * 16; head[e] = n; head[e + 1] = n; head.writeUInt16LE(hx, e + 4); head.writeUInt16LE(hy, e + 6); head.writeUInt32LE(b.length, e + 8); head.writeUInt32LE(off, e + 12);
    off += b.length; blobs.push(b);
  });
  return Buffer.concat([head, ...blobs]);
};
