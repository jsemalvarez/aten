// Arma el sitio en dist/: copia public/ (página y tipografías) y empaqueta src/main.js en dist/app.js.
import { build } from 'esbuild';
import { cpSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
cpSync('public', 'dist', { recursive: true });
await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  outfile: 'dist/app.js',
});
console.log('Sitio listo en dist/');
