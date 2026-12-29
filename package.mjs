// Assembles a clean app folder and packages it for Windows x64.
import { packager } from '@electron/packager'; import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'fs'; import { execSync } from 'child_process';
execSync('node build.mjs', { stdio: 'inherit' });
const S = 'out/stage'; rmSync('out', { recursive: true, force: true }); mkdirSync(S, { recursive: true });
const pkg = JSON.parse(readFileSync('package.json'));
writeFileSync(S + '/package.json', JSON.stringify({ name: pkg.name, productName: pkg.productName, version: pkg.version, description: pkg.description, author: pkg.author, main: pkg.main}));
for (const f of ['main.js', 'preload.js', 'native.js', 'updater.js', 'overlay.html', 'studio.html', 'update.html']) cpSync('src/' + f, S + '/src/' + f);
cpSync('dist', S + '/dist', { recursive: true, filter: (f) => !f.endsWith('sheet.js') }); cpSync('assets', S + '/assets', { recursive: true });
cpSync('native/winmouse.node', S + '/native/winmouse.node');
const out = await packager({ dir: S, out: 'out', platform: 'win32', arch: 'x64', prune: false, overwrite: true, icon: 'assets/icon.ico', asar: { unpack: '**/*.node' }, electronVersion: JSON.parse(readFileSync('package.json')).devDependencies.electron, electronLanguages: ['en-US'],
  appCopyright: '', win32metadata: { CompanyName: 'Cursor Critters', ProductName: 'Cursor Critters', FileDescription: 'Cursor Critters' } });
import { readdirSync } from 'fs'; for (const f of readdirSync(out[0] + '/locales')) if (f !== 'en-US.pak') rmSync(out[0] + '/locales/' + f);
// exact list of installed files for the uninstaller
const files = [], dirs = []; (function walk(d) { for (const e of readdirSync(out[0] + d, { withFileTypes: true })) { const p = d + '/' + e.name; if (e.isDirectory()) { walk(p); dirs.push(p); } else files.push(p); } })('');
const win = (p) => '"$INSTDIR' + p.replaceAll('/', '\\') + '"'; writeFileSync('out/files.nsh', [...files.map((f) => 'Delete ' + win(f)), ...dirs.map((d) => 'RMDir ' + win(d))].join('\n') + '\n');
execSync(`makensis -V2 -DVER=${pkg.version} installer.nsi`, { stdio: 'inherit' });
console.log(out[0]);
