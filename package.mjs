// Assembles a clean app folder for Windows x64: the pet (native/pet.exe) on top, the studio (Electron) in its own folder.
import { packager } from '@electron/packager'; import { NtExecutable, NtExecutableResource, Resource } from 'resedit';
import { cpSync, renameSync, rmSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'fs'; import { execSync } from 'child_process';
const pkg = JSON.parse(readFileSync('package.json')), S = 'out/stage', APP = 'out/app', NAME = pkg.productName;
// native/pet.exe is kept in the repository, because this also runs where it can't be built. Never ship an old one.
const made = readFileSync('native/pet.sum', 'utf8').trim(); if (made !== (await import('./native/sum.mjs')).sum()) throw new Error('native/pet.exe is older than its source code. Run "npm run native" on Windows first.');
execSync('node build.mjs', { stdio: 'inherit' });
for (const d of [S, APP]) rmSync(d, { recursive: true, force: true }); mkdirSync(S, { recursive: true }); mkdirSync(APP, { recursive: true });
writeFileSync(S + '/package.json', JSON.stringify({ name: pkg.name, productName: NAME + ' Studio', version: pkg.version, description: pkg.description, author: pkg.author, main: pkg.main }));
for (const f of ['main.js', 'settings.js', 'pets.js', 'preload.js', 'updater.js', 'studio.html', 'update.html']) cpSync('src/' + f, S + '/src/' + f);
for (const f of readdirSync('dist')) if (/^(studio|update|bake-worker)\.(js|css)$|\.woff2$/.test(f)) cpSync('dist/' + f, S + '/dist/' + f);
cpSync('assets/icon.ico', S + '/assets/icon.ico');
const [out] = await packager({ dir: S, out: 'out', platform: 'win32', arch: 'x64', prune: false, overwrite: true, icon: 'assets/icon.ico', asar: true, electronVersion: pkg.devDependencies.electron, electronLanguages: ['en-US'],
  appCopyright: '', win32metadata: { CompanyName: NAME, ProductName: NAME, FileDescription: NAME + ' Studio' } });
for (const f of readdirSync(out + '/locales')) if (f !== 'en-US.pak') rmSync(out + '/locales/' + f);
renameSync(out, APP + '/studio');
// give the pet its version number, which its update check compares
const exe = NtExecutable.from(readFileSync('native/pet.exe')), res = NtExecutableResource.from(exe), [info] = Resource.VersionInfo.fromEntries(res.entries), [a, b, c] = pkg.version.split('.').map(Number);
info.setFileVersion(a, b, c, 0); info.setProductVersion(a, b, c, 0); info.outputToResourceEntries(res.entries); res.outputResource(exe); writeFileSync(`${APP}/${NAME}.exe`, Buffer.from(exe.generate()));
// exact list of installed files for the uninstaller
const files = [], dirs = []; (function walk(d) { for (const e of readdirSync(APP + d, { withFileTypes: true })) { const p = d + '/' + e.name; if (e.isDirectory()) { walk(p); dirs.push(p); } else files.push(p); } })('');
const win = (p) => '"$INSTDIR' + p.replaceAll('/', '\\') + '"'; writeFileSync('out/files.nsh', [...files.map((f) => 'Delete ' + win(f)), ...dirs.map((d) => 'RMDir ' + win(d))].join('\n') + '\n');
if (process.argv[2] !== 'folder') execSync(`makensis -V2 -DVER=${pkg.version} installer.nsi`, { stdio: 'inherit' });
console.log(APP);
