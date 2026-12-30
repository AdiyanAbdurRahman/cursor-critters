// Runs the app from the source code. Extra arguments go to the pet, for example --data=<folder> for other settings.
import { spawn } from 'child_process'; import { createRequire } from 'module'; import { resolve } from 'path';
spawn(resolve('native/pet.exe'), ['--studio=' + createRequire(import.meta.url)('electron'), '--app=' + resolve('.'), ...process.argv.slice(2)], { detached: true, stdio: 'ignore' }).unref();
