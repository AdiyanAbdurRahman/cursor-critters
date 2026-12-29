import { build } from 'esbuild'; import { cpSync, mkdirSync } from 'fs';
await build({ entryPoints: ['src/overlay.js', 'src/studio.js', 'src/update.js', ...(process.argv[2] === 'dev' ? ['dev/sheet.js'] : [])].filter(Boolean), bundle: true, outdir: 'dist', entryNames: '[name]', format: 'iife', minify: true, loader: { '.woff2': 'file' }, assetNames: '[name]' });
