#!/usr/bin/env node
/**
 * check:bundle — il chunk delle attese non deve superare +25 KB gzip.
 *
 * Misura con esbuild (lo stesso bundler di Angular) le librerie nuove e il
 * codice dei giocattoli. `matter-js` è esterno: è già nel bundle del progetto.
 * Nessuna CDN: tutto viene da `node_modules`.
 */
import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const qui = dirname(fileURLToPath(import.meta.url));
const radice = resolve(qui, '../..');
const BUDGET = 25 * 1024;

const risultato = await build({
  entryPoints: [resolve(qui, 'attesa-bundle-entry.mjs')],
  absWorkingDir: radice,
  bundle: true,
  write: false,
  minify: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  external: ['matter-js'],
  logLevel: 'silent',
});

const codice = risultato.outputFiles[0].contents;
const gzip = gzipSync(codice, { level: 9 }).length;
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

console.log(`check:bundle — attese: ${kb(codice.length)} min, ${kb(gzip)} gzip (budget ${kb(BUDGET)})`);
console.log('  roughjs 4.6.6 (MIT) · canvas-confetti 1.9.4 (ISC) · motion 15.0.2 (MIT, mini)');
console.log('  matter-js 0.20.0 (MIT) escluso: già presente nel bundle del progetto');

if (gzip > BUDGET) {
  console.error(`check:bundle FALLITO: ${kb(gzip)} > ${kb(BUDGET)}`);
  process.exit(1);
}
console.log('check:bundle OK');
