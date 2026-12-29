// Asks GitHub once, shortly after starting, whether there is a newer version, and installs it if the person agrees.
const { app, BrowserWindow, ipcMain, net } = require('electron');
const fs = require('fs'), path = require('path'), { createHash } = require('crypto'), { spawn } = require('child_process');
const REPO = 'AdiyanAbdurRahman/cursor-critters', FILE = 'Cursor-Critters-Setup.exe', TEMP = 'cursor-critters-update-';

// what the studio's icon and the popup show. state: idle | latest | new | failed
let info = { state: 'idle', current: app.getVersion() }, found = null, popup = null, job = null, opts, tell;
const set = (p) => { info = { ...info, ...p }; tell(info); if (popup) popup.webContents.send('update', info); };

const parts = (v) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v)?.slice(1).map(Number);
function newer(a, b) { const x = parts(a), y = parts(b); if (!x || !y) return false; const i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i]; }
const plain = (md) => (md || '').replace(/\r/g, '').replace(/^#+\s*/gm, '').replace(/^[*-]\s+/gm, '• ').replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim().slice(0, 4000);

async function check() {
  try {
    const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error('GitHub answered ' + r.status);
    const rel = await r.json(), a = rel.assets?.find((q) => q.name === FILE), sum = /^sha256:([0-9a-f]{64})$/.exec(a?.digest)?.[1];
    // Only offered once its installer is up, comes from this project, and can be verified.
    if (!newer(rel.tag_name, info.current) || !sum || !a.browser_download_url.startsWith(`https://github.com/${REPO}/releases/download/`)) return set({ state: 'latest' });
    found = { url: a.browser_download_url, size: a.size, sum };
    set({ state: 'new', version: rel.tag_name.replace(/^v/, ''), notes: plain(rel.body) }); ask();
  } catch (e) { console.error('update check', e.message); set({ state: 'failed' }); } // offline, most likely: try again next start
}

function ask() {
  popup = new BrowserWindow({ width: 440, height: 380, useContentSize: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false, title: 'Cursor Critters', backgroundColor: '#ffffff', show: false, icon: opts.icon, webPreferences: opts.web });
  popup.setMenu(null); popup.loadFile(path.join(__dirname, 'update.html')); popup.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  popup.once('ready-to-show', () => popup?.show());
  popup.on('closed', () => { popup = null; job?.abort(); }); // the cross means "not now", even half way
}

async function install() {
  const my = (job = new AbortController()); let dir;
  try {
    set({ progress: 0, error: false });
    dir = await fs.promises.mkdtemp(path.join(app.getPath('temp'), TEMP)); const file = path.join(dir, FILE);
    const r = await net.fetch(found.url, { signal: my.signal }); if (!r.ok) throw new Error('GitHub answered ' + r.status);
    const out = await fs.promises.open(file, 'w'), hash = createHash('sha256'); let got = 0;
    try {
      for await (const c of r.body) {
        got += c.length; if (got > found.size) throw new Error('too big'); hash.update(c); await out.writeFile(c);
        const p = Math.floor((got / found.size) * 100); if (p !== info.progress) set({ progress: p });
      }
    } finally { await out.close(); }
    if (hash.digest('hex') !== found.sum) throw new Error('the download is damaged');
    my.signal.throwIfAborted();
    // Silent, into the folder it is already in. It closes this app, and /UPDATE opens the new one.
    const p = spawn(file, ['/S', '/UPDATE'], { detached: true, stdio: 'ignore' });
    await new Promise((ok, no) => p.once('spawn', ok).once('error', no)); p.unref(); app.quit();
  } catch (e) {
    if (dir) fs.rm(dir, { recursive: true, force: true }, () => {});
    if (!my.signal.aborted) { console.error('update', e.message); set({ progress: undefined, error: true }); } else set({ progress: undefined });
  } finally { if (job === my) job = null; }
}

// installers left by earlier updates
const tidy = () => { const t = app.getPath('temp'); fs.readdir(t, (_, all = []) => { for (const f of all || []) if (f.startsWith(TEMP)) fs.rm(path.join(t, f), { recursive: true, force: true }, () => {}); }); };

ipcMain.handle('update', () => info);
ipcMain.on('update-answer', (e, yes) => { if (!popup || e.sender !== popup.webContents) return; if (!yes) popup.close(); else if (!job) install(); });
// o: { icon, web } for the popup. onChange: told whenever there is news
exports.start = (o, onChange) => {
  opts = o; tell = onChange; if (!app.isPackaged) return; // running from the source code: nothing to replace
  setTimeout(() => { tidy(); check(); }, 4000); // let the character appear first
};
