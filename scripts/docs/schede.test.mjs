import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { controllaVoci, generaSchede, STILE } from './schede.mjs';

/**
 * Le schede del manuale: 19 voci, due foto ciascuna, generatore idempotente.
 *
 * <p>Le foto sono quelle vere di `docs/screens/`: il test le controlla tutte,
 * così una voce senza scatto non arriva al PDF. Il secondo giro deve lasciare
 * i due manuali identici: le schede stanno dentro i loro marcatori.</p>
 */

const ROOT = resolve(import.meta.dirname, '../..');
const MANUALI = ['manuale-serata.html', 'manuale-serata-bn.html'];
const VOCI = JSON.parse(readFileSync(join(ROOT, 'scripts/docs/schede.json'), 'utf8'));

const conta = (testo, ago) => testo.split(ago).length - 1;

test('S: le 19 voci hanno tutte le due foto vere', () => {
  const problemi = controllaVoci(VOCI, join(ROOT, 'docs/screens'));
  assert.deepEqual(problemi, []);
  assert.equal(VOCI.length, 19);
  assert.equal(new Set(VOCI.map((voce) => voce.slug)).size, 19);
});

test('S: il generatore scrive 19 pagine, una per voce, e non cambia più', () => {
  const temp = mkdtempSync(join(tmpdir(), 'quizzone-schede-'));
  try {
    for (const nome of MANUALI) {
      writeFileSync(join(temp, nome), readFileSync(join(ROOT, 'docs', nome), 'utf8'), 'utf8');
    }
    const opzioni = {
      docs: temp,
      screens: join(ROOT, 'docs/screens'),
      voci: VOCI,
      quiet: true,
    };

    generaSchede(opzioni);
    const prima = MANUALI.map((nome) => readFileSync(join(temp, nome), 'utf8'));
    generaSchede(opzioni);
    const dopo = MANUALI.map((nome) => readFileSync(join(temp, nome), 'utf8'));

    for (let i = 0; i < MANUALI.length; i += 1) {
      assert.equal(dopo[i], prima[i], `${MANUALI[i]}: il secondo giro lascia il file identico`);
      assert.equal(conta(prima[i], 'class="page scheda"'), 19, `${MANUALI[i]}: 19 schede`);
      assert.equal(conta(prima[i], 'SCHEDE:STILE:INIZIO'), 1, `${MANUALI[i]}: un solo blocco di stile`);
      const immagini = (prima[i].match(/<section class="page scheda">[\s\S]*?<\/section>/g) ?? [])
        .flatMap((pagina) => pagina.match(/<img /g) ?? []);
      assert.equal(immagini.length, 38, `${MANUALI[i]}: due foto per scheda`);
    }
    assert.match(prima[0], /screens\/manuale\/quiz-tv\.png/);
    assert.doesNotMatch(prima[0], /grayscale/);
    assert.match(prima[1], /filter:grayscale\(1\)/, 'il B/N stampa le foto in inchiostro');
    assert.match(STILE, /\.scheda-shots img/);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
