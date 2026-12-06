import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { generaManuali, STILE_INIZIO } from './galleria.mjs';

/**
 * G — `docs:galleria` è idempotente.
 *
 * Il generatore riscrive stile e tavole a ogni giro: se appendesse invece di
 * sostituire, i manuali accumulerebbero una copia di stile per esecuzione (è
 * successo davvero, con la vecchia regola a sette colonne dentro). Qui si parte
 * da una copia temporanea con un blocco doppio già dentro e si lancia due volte.
 */

const ROOT = resolve(import.meta.dirname, '../..');
const MANUALI = ['manuale-serata.html', 'manuale-serata-bn.html'];

const conta = (testo, ago) => testo.split(ago).length - 1;

/** Un manuale con un blocco di stile in più, come dopo un giro difettoso. */
function conDoppione(html) {
  return html.replace(
    '</style>',
    '/* GALLERIA:STILE:INIZIO */\n    .gallery.phones{grid-template-columns:repeat(7,1fr);gap:2mm}\n/* GALLERIA:STILE:FINE */\n</style>',
  );
}

test('G: il generatore della galleria lascia un solo blocco di stile e non cambia più', () => {
  const temp = mkdtempSync(join(tmpdir(), 'quizzone-galleria-'));
  try {
    for (const nome of MANUALI) {
      const originale = readFileSync(join(ROOT, 'docs', nome), 'utf8');
      writeFileSync(join(temp, nome), conDoppione(originale), 'utf8');
    }
    const opzioni = { docs: temp, shots: join(ROOT, 'docs/screens/manuale'), quiet: true };

    generaManuali(opzioni);
    const prima = MANUALI.map((nome) => readFileSync(join(temp, nome), 'utf8'));
    generaManuali(opzioni);
    const dopo = MANUALI.map((nome) => readFileSync(join(temp, nome), 'utf8'));

    for (let i = 0; i < MANUALI.length; i += 1) {
      assert.equal(conta(prima[i], STILE_INIZIO), 1, `${MANUALI[i]}: il blocco doppio va ridotto a uno`);
      assert.equal(conta(dopo[i], STILE_INIZIO), 1, `${MANUALI[i]}: il secondo giro non aggiunge blocchi`);
      assert.equal(dopo[i], prima[i], `${MANUALI[i]}: il secondo giro lascia il file identico`);
      const tavole = prima[i].match(/\.gallery\.phones\s*\{[^}]*\}/g) ?? [];
      assert.equal(tavole.length, 1, `${MANUALI[i]}: una sola regola .gallery.phones`);
      assert.match(tavole[0], /repeat\(\s*3\s*,\s*50mm\s*\)/, `${MANUALI[i]}: la tavola resta a tre colonne da 50 mm`);
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
