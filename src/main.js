const { app, BrowserWindow, Tray, Menu, ipcMain, screen, powerMonitor, globalShortcut, nativeImage } = require('electron');
const fs = require('fs'), path = require('path'), native = require('./native'), updater = require('./updater');
app.setAppUserModelId('CursorCritters');
if (!app.requestSingleInstanceLock()) { app.quit(); return; }

const HOTKEY = 'Control+Alt+C', file = path.join(app.getPath('userData'), 'settings.json');
let cfg = null, studio, overlay, tray, quitting = false, timer, shownAt = 0;
const defaults = { visible: true, species: 'cat', looks: null, size: 29, speed: 1, gap: 0.2, restAfter: 8, border: true, opacity: 1, pointer: 'windows', startup: false, home: true, v: 2 };
try {
  const old = JSON.parse(fs.readFileSync(file, 'utf8')); if (!old.v) { old.size = Math.max(16, Math.round((old.size || 58) / 2)); old.v = 2; } // version 1 drew everything twice as big
  cfg = { ...defaults, ...old };
} catch { cfg = { ...defaults }; }
const save = () => { clearTimeout(timer); timer = setTimeout(write, 300); };
const write = () => { try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(cfg, null, 1)); } catch (e) { console.error(e); } };
const web = { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false };
const send = (w, ...a) => { if (w && !w.isDestroyed()) w.webContents.send(...a); };
const icon = path.join(__dirname, '..', 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

// The character lives on a see-through window that ignores the mouse completely.
// One pixel short of the full screen, so Windows doesn't treat it as a full-screen app.
const area = (d) => ({ x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height - 1 });
function openOverlay() {
  if (overlay || !cfg.looks) return;
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  overlay = new BrowserWindow({ ...area(d), title: 'Cursor Critters overlay', transparent: true, backgroundColor: '#00000000', frame: false, thickFrame: false, hasShadow: false, resizable: false, movable: false, minimizable: false, maximizable: false, focusable: false, skipTaskbar: true, show: false, icon, webPreferences: web });
  overlay.setIgnoreMouseEvents(true); overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.loadFile(path.join(__dirname, 'overlay.html'));
  overlay.once('ready-to-show', () => { if (overlay) { overlay.setBounds(area(d)); overlay.showInactive(); } });
  overlay.webContents.on('render-process-gone', () => { const o = overlay; overlay = null; o?.destroy(); if (!quitting) setTimeout(sync, 1000); });
  overlay.on('closed', () => { overlay = null; });
}
let displays = []; // asked for once, not on every frame
const readDisplays = () => { displays = screen.getAllDisplays().map((d) => ({ id: d.id, ...d.bounds, area: d.workArea })); };
function sync() {
  if (cfg.visible) openOverlay(); else if (overlay) { overlay.destroy(); overlay = null; }
  applyPointer(); menu();
}
const pointerFile = path.join(app.getPath('userData'), 'pointer-2.cur'); let pointerKind = '';
function applyPointer() {
  const kind = cfg.visible && fs.existsSync(pointerFile) ? cfg.pointer : 'windows';
  if (kind !== pointerKind) native.resetPointer(); pointerKind = kind;
  if (kind !== 'windows') native.setPointer(pointerFile, kind === 'dot'); // the dot replaces every pointer, the arrow only the arrow
}
function openStudio() {
  if (studio) { if (studio.isMinimized()) studio.restore(); studio.show(); studio.focus(); return; }
  studio = new BrowserWindow({ width: 1140, height: 760, minWidth: 900, minHeight: 600, title: 'Cursor Critters', backgroundColor: '#2f7d74', autoHideMenuBar: true, icon, webPreferences: web });
  studio.setMenu(null); studio.loadFile(path.join(__dirname, 'studio.html'));
  studio.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  studio.on('closed', () => { studio = null; });
}
function patch(p, from) {
  Object.assign(cfg, p); save();
  if ('startup' in p && app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!cfg.startup, args: ['--hidden'] });
  if ('visible' in p || 'looks' in p && !overlay) sync(); if ('pointer' in p) applyPointer();
  send(overlay, 'settings', cfg); if (from !== studio?.webContents) send(studio, 'settings', cfg);
}
function menu() {
  tray?.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open studio', click: openStudio },
    { label: 'Show on desktop', type: 'checkbox', checked: cfg.visible, accelerator: HOTKEY, click: () => patch({ visible: !cfg.visible }) },
    { label: 'Character', submenu: ['cat', 'duck', 'chicken'].map((s) => ({ label: s[0].toUpperCase() + s.slice(1), type: 'radio', checked: cfg.species === s, click: () => { patch({ species: s }); menu(); } })) },
    { type: 'separator' }, { label: 'Quit', click: () => app.quit() },
  ]));
}
ipcMain.handle('get', () => cfg);
ipcMain.on('set', (e, p) => { const sp = p.species && p.species !== cfg.species; patch(p, e.sender); if (sp) menu(); });
ipcMain.on('pointer-art', (_, imgs) => { try { fs.writeFileSync(pointerFile, native.cur(imgs)); applyPointer(); } catch (e) { console.error(e); } });
ipcMain.on('move', (_, id) => { const d = screen.getAllDisplays().find((q) => q.id === id); if (d && overlay) overlay.setBounds(area(d)); });
ipcMain.on('tick', (e) => {
  if (!overlay || e.sender !== overlay.webContents) return;
  const b = native.buttons();
  if (Date.now() - shownAt > 3000) { shownAt = Date.now(); overlay.setAlwaysOnTop(true, 'screen-saver'); overlay.moveTop(); } // stay above the taskbar and new windows
  e.sender.send('state', { cur: screen.getCursorScreenPoint(), down: b.down, clicked: b.hit, win: overlay.getBounds(), displays });
});
app.on('second-instance', openStudio);
app.on('window-all-closed', () => {}); // keep living in the tray
app.on('before-quit', () => { quitting = true; clearTimeout(timer); write(); });
app.on('will-quit', () => { native.resetPointer(); globalShortcut.unregisterAll(); });
process.on('uncaughtException', (e) => { console.error(e); try { native.resetPointer(); } catch {} });
app.whenReady().then(() => {
  native.resetPointer(cfg.pointer !== 'windows'); // tidy up if the last run ended abruptly
  tray = new Tray(nativeImage.createFromPath(icon)); tray.setToolTip('Cursor Critters'); tray.on('click', openStudio); menu();
  globalShortcut.register(HOTKEY, () => patch({ visible: !cfg.visible }));
  readDisplays(); const relay = () => { readDisplays(); applyPointer(); if (overlay) overlay.setBounds(area(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()))); };
  screen.on('display-added', readDisplays); screen.on('display-removed', relay); screen.on('display-metrics-changed', relay);
  for (const e of ['resume', 'unlock-screen']) powerMonitor.on(e, () => setTimeout(applyPointer, 800)); // Windows puts its own pointers back after these
  if (cfg.startup && app.isPackaged) app.setLoginItemSettings({ openAtLogin: true, args: ['--hidden'] }); // in case the app was moved
  sync(); if (!process.argv.includes('--hidden') || !cfg.looks) openStudio();
  updater.start({ icon, web }, (i) => send(studio, 'update', i));
});
