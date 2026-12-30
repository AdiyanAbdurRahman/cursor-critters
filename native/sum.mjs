// A fingerprint of everything native/pet.exe is made from, so an outdated one is noticed.
import { createHash } from 'crypto'; import { readFileSync } from 'fs';
const at = (f) => new URL(f, import.meta.url), text = ['pet.cpp', 'pet.h', 'paint.h', 'app.h', 'pet-window.h', 'pet.rc', 'pet.manifest', 'build-pet.bat'];
export const sum = () => { const h = createHash('sha256'); for (const f of text) h.update(readFileSync(at(f), 'utf8').replaceAll('\r', '')); h.update(readFileSync(at('../assets/icon.ico'))); h.update(readFileSync(at('pet.exe'))); return h.digest('hex'); };
