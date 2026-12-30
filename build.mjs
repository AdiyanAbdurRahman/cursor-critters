import { build } from 'esbuild'; const dev = process.argv[2] === 'dev';
await build({ entryPoints: ['src/studio.js', 'src/update.js', ...(dev ? ['dev/sheet.js', 'dev/overlay.js'] : [])], bundle: true, outdir: 'dist', entryNames: '[name]', format: 'iife', minify: true, loader: { '.woff2': 'file' }, assetNames: '[name]' });
await build({ entryPoints: ['src/bake-worker.js'], bundle: true, outdir: 'dist', platform: 'node', format: 'cjs', minify: true });
