import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { buildManifest } from '../../../scripts/kit/crea-manifest.mjs';
import {
  idRelease,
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

test('la pubblicazione R2 crea una release immutabile e cambia il manifest per ultimo', async () => {
  const { radice, staging, manifestPath } = await fixture();
  try {
    const voci = await vociDaPubblicare({ root: staging, manifestPath });
    assert.match(voci.release, /^4\.0\.0-[a-f0-9]{16}$/);
    assert.equal(voci.releasePrefix, `releases/${voci.release}`);
    assert.deepEqual(
      voci.voci.map((voce) => voce.key),
      [
        `${voci.releasePrefix}/core/altro.txt`,
        `${voci.releasePrefix}/core/demo.bin`,
        `${voci.releasePrefix}/manifest.json`,
        'manifest.json',
      ],
    );
    assert.equal(voci.voci.at(-1).key, 'manifest.json');
    assert.equal(voci.manifestDaPubblicare.release, voci.releasePrefix);
    assert.equal(
      voci.voci.find((voce) => voce.tipo === 'manifest-release').manifest.release,
      voci.releasePrefix,
    );
    assert.equal(
      voci.voci.find((voce) => voce.key === `${voci.releasePrefix}/core/demo.bin`).bytes,
      Buffer.byteLength('contenuto demo'),
    );
    assert.equal(voci.voci.filter((voce) => voce.tipo === 'file').every((voce) => voce.key.startsWith(`${voci.releasePrefix}/`)), true);

    const chiamate = [];
    const esito = await pubblica({
      root: staging,
      manifestPath,
      wrangler: '/finto/wrangler.js',
      log: () => {},
      esegui: (comando, argomenti) => {
        chiamate.push({ comando, argomenti });
        if (argomenti[4].endsWith('/manifest.json')) {
          const manifest = JSON.parse(readFileSync(argomenti[6], 'utf8'));
          assert.equal(manifest.release, voci.releasePrefix);
        }
        return { status: 0 };
      },
    });
    assert.equal(esito.caricati, 4);
    assert.deepEqual(
      chiamate.map(({ argomenti }) => argomenti[4]),
      [
        `quizzone-kit/${voci.releasePrefix}/core/altro.txt`,
        `quizzone-kit/${voci.releasePrefix}/core/demo.bin`,
        `quizzone-kit/${voci.releasePrefix}/manifest.json`,
        'quizzone-kit/manifest.json',
      ],
    );
    assert.equal(chiamate.at(-1).argomenti.at(-1), '--remote');
    assert.equal(chiamate[0].comando, process.execPath);
    assert.equal(
      chiamate.some(({ argomenti }) => argomenti[4] === 'quizzone-kit/core/demo.bin'),
      false,
      'i file della versione attiva non vengono sovrascritti',
    );
  } finally {
    await rm(radice, { recursive: true, force: true });
  }
});

test('lo stesso contenuto dà la stessa release; un file cambiato ne dà una nuova', async () => {
  const { radice, staging, manifestPath } = await fixture();
  try {
    const primo = await vociDaPubblicare({ root: staging, manifestPath });
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    assert.equal(idRelease({ ...manifest, generatedAt: 'data-diversa' }), primo.release);

    const cambiato = {
      ...manifest,
      packages: manifest.packages.map((pacchetto) => ({ ...pacchetto, files: pacchetto.files.map((file) => ({ ...file, sha256: 'f'.repeat(64) })) })),
    };
    assert.notEqual(idRelease(cambiato), primo.release);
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
