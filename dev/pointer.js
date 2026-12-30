// Draws the matching pointer at the sizes Windows asks for.
export function pointerArt(kind, color) {
  return [32, 48, 64].map((n) => {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(n / 32, n / 32); g.lineJoin = 'round'; let hx, hy;
    if (kind === 'dot') { hx = hy = 16; for (const [r, f] of [[4, '#fff'], [3.1, '#2b1a2e'], [2.1, color]]) { g.beginPath(); g.arc(16, 16, r, 0, 7); g.fillStyle = f; g.fill(); } }
    else { hx = hy = 2; const p = new Path2D('M5 5 L5 23 L10 18.6 L13.6 26 L17.6 24 L14.2 17 L20.6 16.4 Z'); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(p); g.strokeStyle = '#2b1a2e'; g.lineWidth = 2.8; g.stroke(p); g.fillStyle = color; g.fill(p); }
    return { size: n, data: new Uint8Array(g.getImageData(0, 0, n, n).data.buffer), hx: Math.round((hx * n) / 32), hy: Math.round((hy * n) / 32) };
  });
}
