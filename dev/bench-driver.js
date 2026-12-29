// Runs the real app for dev/bench.ps1, with two differences: its own throwaway settings, and a scripted
// pointer, so every run sees the same input and nobody's mouse is taken over.
const { app, screen, ipcMain, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), native = require('../src/native');
const arg = (k) => process.argv.find((a) => a.startsWith(`--bench-${k}=`)).split('=').slice(1).join('=');
const dir = arg('dir'), move = arg('move') === '1', t0 = Date.now(), ticks = [];
app.setPath('userData', path.join(dir, 'profile'));

let n = 0; ipcMain.on('tick', () => n++); // the overlay sends one each time it looks at the pointer
app.whenReady().then(() => {
  const real = screen.getCursorScreenPoint.bind(screen), buttons = native.buttons, a = screen.getPrimaryDisplay().workArea;
  // The real calls are still made, so their cost is counted; only the answers are replaced.
  screen.getCursorScreenPoint = () => {
    real(); const k = move ? ((Date.now() - t0) / 6000) * 2 * Math.PI : 0, r = move ? 0.35 : 0;
    return { x: Math.round(a.x + a.width * (0.5 + r * Math.cos(k))), y: Math.round(a.y + a.height * (0.5 + r * Math.sin(k))) };
  };
  native.buttons = () => { buttons(); return { down: false, hit: false }; };
  setInterval(async function poll() {
    ticks.push([Date.now(), n]); if (!fs.existsSync(path.join(dir, 'stop')) || poll.done) return; poll.done = true;
    fs.writeFileSync(path.join(dir, 'ticks.json'), JSON.stringify(ticks));
    for (const w of BrowserWindow.getAllWindows()) { // proof of what was on screen
      const name = /overlay/.test(w.webContents.getURL()) ? 'overlay' : 'studio';
      try { fs.writeFileSync(path.join(dir, name + '.png'), (await w.webContents.capturePage()).toPNG()); } catch (e) { console.error(e); }
    }
    app.quit();
  }, 250);
});
require('../src/main.js');
