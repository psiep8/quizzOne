import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * M-01 — controllo statico sui template.
 *
 * Il totale del Sette e Mezzo si stampa solo dal formattatore unico. Il
 * telefono stampava `handTotal` grezzo («5.5»): qui si rifiuta ogni
 * interpolazione che mostri `handTotal`, `bankTotal` o il totale del banco
 * senza passare da `formatSetteEMezzo`.
 */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FEATURES = join(ROOT, 'apps/frontend/src/app/features');
const TOTAL = /handTotal|bankTotal|bank\?\.total/;

function sources(folder, found = []) {
  for (const entry of readdirSync(folder)) {
    const path = join(folder, entry);
    if (statSync(path).isDirectory()) {
      sources(path, found);
      continue;
    }
    if (/\.(ts|html)$/.test(entry) && !entry.endsWith('.spec.ts')) found.push(path);
  }
  return found;
}

test('nessun template stampa un totale senza formatSetteEMezzo [M-01]', () => {
  const offenders = [];

  for (const path of sources(FEATURES)) {
    const source = readFileSync(path, 'utf8');
    for (const match of source.matchAll(/\{\{[\s\S]*?\}\}/g)) {
      const interpolation = match[0];
      if (!TOTAL.test(interpolation)) continue;
      if (interpolation.includes('formatSetteEMezzo')) continue;
      offenders.push(`${relative(ROOT, path)}: ${interpolation.replace(/\s+/g, ' ').trim()}`);
    }
  }

  assert.deepEqual(offenders, []);
});

test('esiste un solo formattatore del totale [M-01]', () => {
  const source = readFileSync(
    join(FEATURES, 'games/sette-e-mezzo/sette-e-mezzo-format.ts'),
    'utf8',
  );

  assert.match(source, /export function formatSetteEMezzo/);
});
