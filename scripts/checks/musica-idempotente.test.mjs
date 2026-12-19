/**
 * M-1 — la rigenerazione della banca Musica non perde le soluzioni.
 *
 * La regressione del push `ba48f1b1`: `tagga-musica.mjs` riscriveva
 * `music-themes.json` dai soli tag di `musica-catalogo.json`, che non contiene
 * `work`/`workKind`, e le 45 opere del tema «Colonne sonore» sparivano.
 *
 * Qui si dimostra, su una banca finta in una cartella temporanea:
 *  1. due giri consecutivi danno un file identico byte per byte;
 *  2. le opere scritte nel catalogo restano nell'output;
 *  3. le opere che stanno solo nel file già prodotto non vengono cancellate;
 *  4. senza opera né nel catalogo né nel file, il generatore fallisce invece di
 *     produrre un brano senza domanda.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const script = join(root, 'scripts', 'banche', 'tagga-musica.mjs');
const THEMES = [
  "Anni '70-'80",
  "Anni '90-2000",
  'Anni 2010-oggi',
  'Italiano',
  'Rock',
  'Dance & disco',
  'Pop',
  'Latino & tormentoni',
  'Rap & trap',
  'Colonne sonore',
  'Pubblicità',
];
const FAMILY_THEMES = [
  'Italiano',
  'Rock',
  'Dance & disco',
  'Pop',
  'Latino & tormentoni',
  'Rap & trap',
  'Colonne sonore',
  'Pubblicità',
];
const MIX = ['hit', 'hit', 'medium', 'medium', 'hard'];

function addTrack(catalog, media, ordinal, theme, year, difficulty, extra = {}) {
  const title = `Brano ${ordinal}`;
  const artist = `Artista ${ordinal}`;
  catalog.tracks.push({ title, artist, year, theme, difficulty, ...extra });
  media.music.push({ file: `/media/music/brano-${ordinal}.m4a`, title, artist, albumCover: '/x.jpg' });
}

/** Otto famiglie e tre ere: ogni pool ha cinque brani con mix 2 hit + 2 medi + 1 difficile. */
function fixture({ workInCatalog = true } = {}) {
  const catalog = { version: 1, themes: THEMES, tracks: [] };
  const media = { music: [] };
  FAMILY_THEMES.forEach((theme, themeIndex) => {
    MIX.forEach((difficulty, index) => {
      const ordinal = themeIndex * 5 + index;
      const year = theme === 'Pubblicità' ? 2016 : 1982;
      const extra = {};
      if (theme === 'Colonne sonore' && workInCatalog) {
        extra.work = `Opera ${ordinal}`;
        extra.workKind = 'film';
      }
      // F-2: la campagna è la soluzione del tema Pubblicità, con l'anno dentro.
      if (theme === 'Pubblicità') extra.campaign = `Marca — spot ${ordinal} (2016)`;
      addTrack(catalog, media, ordinal, theme, year, difficulty, extra);
    });
  });
  // I temi d'epoca pescano solo dai temi musicali: due pool in più (anni '90 e
  // 2010) oltre ai brani del 1982 già presenti nelle famiglie musicali.
  [
    { era: "Anni '90-2000", year: 1996 },
    { era: 'Anni 2010-oggi', year: 2014 },
  ].forEach(({ year }, eraIndex) => {
    MIX.forEach((difficulty, index) => {
      const ordinal = 40 + eraIndex * 5 + index;
      addTrack(catalog, media, ordinal, 'Italiano', year, difficulty);
    });
  });
  return { catalog, media };
}

function prepare({ workInCatalog = true, workInOutput = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'musica-idempotente-'));
  const { catalog, media } = fixture({ workInCatalog });
  const catalogPath = join(dir, 'catalogo.json');
  const mediaPath = join(dir, 'media.json');
  const outPath = join(dir, 'temi.json');
  writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), 'utf8');
  writeFileSync(mediaPath, JSON.stringify(media, null, 2), 'utf8');
  if (workInOutput) {
    const tracks = catalog.tracks
      .filter((track) => track.theme === 'Colonne sonore')
      .map((track) => ({
        file: `/media/music/brano-${catalog.tracks.indexOf(track)}.m4a`,
        title: track.title,
        artist: track.artist,
        year: track.year,
        decade: Math.floor(track.year / 10) * 10,
        era: track.theme === 'Colonne sonore' ? "Anni '70-'80" : null,
        theme: track.theme,
        difficulty: track.difficulty,
        work: `Opera scritta a mano ${track.title}`,
        workKind: 'serie',
      }));
    // Ordine e campi non contano per il test: il file prodotto esiste già e le
    // opere vivono solo lì.
    writeFileSync(outPath, JSON.stringify({ tracks }, null, 2), 'utf8');
  }
  mkdirSync(dir, { recursive: true });
  return { dir, catalogPath, mediaPath, outPath };
}

function run(paths) {
  return spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    env: {
      ...process.env,
      QUIZZONE_MUSIC_CATALOG: paths.catalogPath,
      QUIZZONE_MUSIC_MEDIA: paths.mediaPath,
      QUIZZONE_MUSIC_OUT: paths.outPath,
    },
  });
}

const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

function withFolder(fn) {
  const paths = prepare(fn.options ?? {});
  try {
    return fn(paths);
  } finally {
    rmSync(paths.dir, { recursive: true, force: true });
  }
}

test('M-1: due rigenerazioni consecutive danno lo stesso file', () => {
  withFolder((paths) => {
    const first = run(paths);
    assert.equal(first.status, 0, first.stderr);
    const once = sha(paths.outPath);
    const second = run(paths);
    assert.equal(second.status, 0, second.stderr);
    assert.equal(sha(paths.outPath), once);
  });
});

test('M-1: le opere del catalogo restano nel file prodotto', () => {
  withFolder((paths) => {
    const result = run(paths);
    assert.equal(result.status, 0, result.stderr);
    const bank = JSON.parse(readFileSync(paths.outPath, 'utf8'));
    const colonne = bank.tracks.filter((track) => track.theme === 'Colonne sonore');
    assert.equal(colonne.length, 5);
    for (const track of colonne) {
      // Il catalogo scrive l'opera col numero del brano nel titolo: «Brano 30» →
      // «Opera 30». L'ordine del file prodotto non c'entra.
      const ordinal = track.title.split(' ')[1];
      assert.equal(track.work, `Opera ${ordinal}`);
      assert.equal(track.workKind, 'film');
    }
  });
});

test('M-1: un\'opera scritta solo nel file prodotto non viene cancellata', () => {
  const paths = prepare({ workInCatalog: false, workInOutput: true });
  try {
    const result = run(paths);
    assert.equal(result.status, 0, result.stderr);
    const bank = JSON.parse(readFileSync(paths.outPath, 'utf8'));
    const colonne = bank.tracks.filter((track) => track.theme === 'Colonne sonore');
    assert.equal(colonne.length, 5);
    for (const track of colonne) {
      assert.equal(track.work, `Opera scritta a mano ${track.title}`);
      assert.equal(track.workKind, 'serie');
    }
    const ordinals = colonne.map((track) => track.title.split(' ')[1]);
    assert.equal(new Set(ordinals).size, 5);
  } finally {
    rmSync(paths.dir, { recursive: true, force: true });
  }
});

test('M-1: senza opera né nel catalogo né nel file il generatore fallisce', () => {
  const paths = prepare({ workInCatalog: false, workInOutput: false });
  try {
    const result = run(paths);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /senza work\/workKind/);
  } finally {
    rmSync(paths.dir, { recursive: true, force: true });
  }
});

test('PP-05: rigenerare con indice media incompleto non perde brani, file o copertine', () => {
  withFolder((paths) => {
    const first = run(paths);
    assert.equal(first.status, 0, first.stderr);
    const before = JSON.parse(readFileSync(paths.outPath, 'utf8')).tracks;
    assert.equal(before.length, 50);
    const media = JSON.parse(readFileSync(paths.mediaPath, 'utf8'));
    writeFileSync(paths.mediaPath, JSON.stringify({ ...media, music: [] }, null, 2), 'utf8');
    const second = run(paths);
    assert.equal(second.status, 0, second.stderr);
    const after = JSON.parse(readFileSync(paths.outPath, 'utf8')).tracks;
    assert.equal(after.length, before.length);
    for (const track of before) {
      const saved = after.find((row) => row.title === track.title && row.artist === track.artist);
      assert.ok(saved, `brano sparito: ${track.title}`);
      assert.equal(saved.file, track.file);
      assert.equal(saved.albumCover, '/x.jpg');
    }
  });
});

test('PP-05: un brano già in banca che sparisce dal catalogo fa fallire il generatore', () => {
  withFolder((paths) => {
    const first = run(paths);
    assert.equal(first.status, 0, first.stderr);
    const catalog = JSON.parse(readFileSync(paths.catalogPath, 'utf8'));
    catalog.tracks.shift();
    writeFileSync(paths.catalogPath, JSON.stringify(catalog, null, 2), 'utf8');
    const second = run(paths);
    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /sparito dal catalogo/);
  });
});
