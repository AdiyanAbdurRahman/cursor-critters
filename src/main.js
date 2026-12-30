// The studio window. The character itself, the tray icon and Ctrl+Alt+C are a separate small program (native/), which
// starts this one when the studio is opened. It ends with its last window, so it costs nothing the rest of the time.
//   --data=<folder> where the settings are   --bake make the pet's models and stop   --update offer the new version
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path'), Settings = require('./settings'), pets = require('./pets');
const arg = (k) => process.argv.find((a) => a.startsWith(k + '='))?.slice(k.length + 1), has = (k, argv = process.argv) => argv.includes(k);
app.setAppUserModelId('CursorCritters'); const dir = arg('--data') || path.join(app.getPath('appData'), 'Cursor Critters'); app.setPath('userData', dir);

if (has('--bake')) { app.disableHardwareAcceleration(); const s = Settings.open(dir); pets.refresh(s).then(() => { s.write(); app.exit(0); }, (e) => { console.error(e); app.exit(1); }); }
else if (!app.requestSingleInstanceLock()) app.exit(0);
else {
  const updater = require('./updater'); let studio = null, timer, busy = false, again = false;
  const send = (...a) => { if (studio && !studio.isDestroyed()) studio.webContents.send(...a); };
  const settings = Settings.open(dir, (cfg) => { send('settings', cfg); models(); });
  const icon = path.join(__dirname, '..', 'assets', 'icon.ico'), web = { preload: path.join(__dirname, 'preload.js'), spellcheck: false };

  function models(wait = 0) { clearTimeout(timer); timer = setTimeout(async () => { if (busy) { again = true; return; } busy = true; do { again = false; try { await pets.refresh(settings); } catch (e) { console.error('models', e); } } while (again); busy = false; }, wait); }
  function openStudio() {
    if (studio) { if (studio.isMinimized()) studio.restore(); studio.show(); studio.focus(); return; }
    studio = new BrowserWindow({ width: 1140, height: 760, minWidth: 900, minHeight: 600, title: 'Cursor Critters', backgroundColor: '#2f7d74', autoHideMenuBar: true, icon, webPreferences: web });
    studio.setMenu(null); studio.loadFile(path.join(__dirname, 'studio.html'));
    studio.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    studio.on('closed', () => { studio = null; });
  }
  ipcMain.handle('get', () => settings.get());
  ipcMain.on('set', (_, p) => { settings.set(p); if ('looks' in p) models(120); });
  app.on('second-instance', (_, argv) => { if (has('--update', argv)) updater.offer(); else openStudio(); });
  let done = false;
  app.on('before-quit', (e) => { settings.write(); if (done) return; e.preventDefault(); clearTimeout(timer); pets.refresh(settings).catch(console.error).finally(() => { settings.write(); done = true; app.quit(); }); }); // the last change still reaches the pet
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    settings.watch(); updater.start({ icon, web }, (i) => send('update', i));
    if (has('--update')) updater.offer(); else { openStudio(); models(1500); }
  });
}
