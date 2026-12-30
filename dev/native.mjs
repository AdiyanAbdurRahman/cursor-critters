// Builds native/pet.exe with the Visual Studio C++ build tools.
import { execSync } from 'child_process'; import { sum } from '../native/sum.mjs'; import { writeFileSync } from 'fs';
execSync('native\\build-pet.bat', { stdio: 'inherit', shell: 'cmd.exe', env: { ...process.env, NoDefaultCurrentDirectoryInExePath: undefined } }); writeFileSync('native/pet.sum', sum() + '\n');
