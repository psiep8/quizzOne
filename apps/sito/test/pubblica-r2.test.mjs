import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { buildManifest } from '../../../scripts/kit/crea-manifest.mjs';
import {
  percorsoR2Valido,
  pubblica,
  vociDaPubblicare,
} from '../../../scripts/sito/pubblica-r2.mjs';

async function fixture() {
  const radice = await mkdtemp(join(tmpdir(), 'quizzone-r2-'));
  const staging = join(radice, 'staging');
  await mkdir(join(staging, 'core'), { recursive: true });
  await writeFile(join(staging, 'core', 'demo.bin'), 'contenuto demo');
  await writeFile(join(staging, 'core', 'altro.txt'), 'secondo file');
  const manifest = await buildManifest({
    root: staging,
    version: '4.0.0',
    now: new Date('2026-12-06T00:00:00.000Z'),
  });
  const manifestPath = join(radice, 'manifest.json');
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return { radice, staging, manifestPath };
}

test('la pubblicazione R2 prende tutti i file del manifest, manifest compreso e per ultimo', async () => {
  const { radice, staging, manifestPath } = await fixture();
  try {
    const voci = await vociDaPubblicare({ root: staging, manifestPath });
    assert.deepEqual(
      voci.voci.map((voce) => voce.key),
      ['core/altro.txt', 'core/demo.bin', 'manifest.json'],
    );
    assert.equal(
      voci.voci.find((voce) => voce.key === 'core/demo.bin').bytes,
      Buffer.byteLength('contenuto demo'),
    );

    const chiamate = [];
    const esito = await pubblica({
      root: staging,
      manifestPath,
      wrangler: '/finto/wrangler.js',
      log: () => {},
      esegui: (comando, argomenti) => {
        chiamate.push({ comando, argomenti });
        return { status: 0 };
      },
    });
    assert.equal(esito.caricati, 3);
    assert.deepEqual(
      chiamate.map(({ argomenti }) => argomenti[4]),
      ['quizzone-kit/core/altro.txt', 'quizzone-kit/core/demo.bin', 'quizzone-kit/manifest.json'],
    );
    assert.equal(chiamate.at(-1).argomenti.at(-1), '--remote');
    assert.equal(chiamate[0].comando, process.execPath);
  } finally {
    await rm(radice, { recursive: true, force: true });
  }
});

test('la pubblicazione R2 si ferma se un file locale non coincide col manifest', async () => {
  const { radice, staging, manifestPath } = await fixture();
  try {
    await writeFile(join(staging, 'core', 'demo.bin'), 'contenuto cambiato');
    await assert.rejects(
      vociDaPubblicare({ root: staging, manifestPath }),
      /sha256 diverso|byte su disco/,
    );
  } finally {
    await rm(radice, { recursive: true, force: true });
  }
});

test('la pubblicazione R2 rifiuta un file extra e un percorso non sicuro', async () => {
  const { radice, staging, manifestPath } = await fixture();
  try {
    await writeFile(join(staging, 'core', 'extra.bin'), 'non dichiarato');
    await assert.rejects(vociDaPubblicare({ root: staging, manifestPath }), /Manifest non coerente/);
  } finally {
    await rm(radice, { recursive: true, force: true });
  }

  assert.equal(percorsoR2Valido('core/server/game.jar'), true);
  assert.equal(percorsoR2Valido('core/../segreto'), false);
  assert.equal(percorsoR2Valido('/core/game.jar'), false);
  assert.equal(percorsoR2Valido('core\\game.jar'), true);
});

test('la pubblicazione R2 in dry-run non esegue wrangler', async () => {
  const { radice, staging, manifestPath } = await fixture();
  try {
    const esito = await pubblica({
      root: staging,
      manifestPath,
      dryRun: true,
      log: () => {},
      esegui: () => {
        throw new Error('non deve essere chiamato');
      },
    });
    assert.equal(esito.caricati, 0);
    assert.equal(esito.dryRun, true);
  } finally {
    await rm(radice, { recursive: true, force: true });
  }
});
