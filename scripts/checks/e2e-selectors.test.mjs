// Guardia statica sui selettori ritirati delle prove E2E.
//
// Un selettore può sparire dai template senza che nessuna prova se ne accorga:
// è successo con `.pairing-code`, rimasto in dieci spec e scoperto solo
// rilanciandole. Qui ogni selettore ritirato ha il suo rimpiazzo, viene cercato
// in `e2e/` e si controlla che non sia tornato nei template: se un giorno il
// markup lo ripristina, la lista va aggiornata invece di bloccare una prova
// valida.
//
// Non è un confronto generale fra tutti i selettori delle prove e il DOM: le
// classi sono spesso dinamiche o costruite a runtime, e un controllo simile
// produrrebbe solo falsi positivi. La lista copre i ritiri già avvenuti.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const e2eDir = join(rootDir, 'e2e');
const frontendDir = join(rootDir, 'apps', 'frontend', 'src');

/** Selettori tolti dai template: nelle prove non devono più comparire. */
const RETIRED = [
  {
    selector: '.pairing-code',
    // In HTML la classe si scrive senza punto. L'endpoint `/pairing-code`
    // dell'API non è un selettore e non deve far scattare il controllo.
    className: 'pairing-code',
    replacement: "pairingCode(gameId) di e2e/tv-bootstrap.ts, che legge il codice dall'API",
  },
];

function filesUnder(dir, accept) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...filesUnder(path, accept));
    else if (accept(entry.name)) files.push(path);
  }
  return files;
}

function hitsIn(files, needle) {
  const hits = [];
  for (const file of files) {
    readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, index) => {
      if (line.includes(needle)) hits.push(`${relative(rootDir, file)}:${index + 1}`);
    });
  }
  return hits;
}

test('E2E: i selettori ritirati non ricompaiono nelle prove', () => {
  const proofs = filesUnder(e2eDir, (name) => name.endsWith('.ts'));
  for (const retired of RETIRED) {
    const hits = hitsIn(proofs, retired.selector);
    assert.deepEqual(
      hits,
      [],
      `Il selettore ${retired.selector} non esiste più nei template ma è ancora in e2e/:\n`
      + `${hits.join('\n')}\nUsa ${retired.replacement}.`,
    );
  }
});

test('E2E: la lista dei selettori ritirati è ancora vera', () => {
  // Il markup scrive la classe senza punto; i `.ts` la usano come selettore
  // (querySelector, template inline). L'endpoint API resta fuori da entrambi.
  const html = filesUnder(frontendDir, (name) => name.endsWith('.html'));
  const sources = filesUnder(
    frontendDir,
    (name) => name.endsWith('.ts') && !name.endsWith('.spec.ts'),
  );
  for (const retired of RETIRED) {
    const hits = [...new Set([
      ...hitsIn(html, retired.className),
      ...hitsIn(sources, retired.selector),
    ])];
    assert.deepEqual(
      hits,
      [],
      `${retired.selector} è tornato nei template (${hits.join(', ')}): `
      + 'aggiorna RETIRED in scripts/checks/e2e-selectors.test.mjs.',
    );
  }
});
