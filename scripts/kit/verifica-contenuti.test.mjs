import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { trovaCopertineSegnaposto, trovaToniDiProva } from './verifica-contenuti.mjs';

function clip(radice, nome, contenuto) {
  const cartella = join(radice, 'apps/backend/src/main/resources/static/media/music');
  mkdirSync(cartella, { recursive: true });
  writeFileSync(join(cartella, nome), contenuto);
}

test('blocca i toni di prova nel media: musica con dimensione da tono di prova', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-toni-'));
  try {
    clip(radice, 'tono.m4a', Buffer.alloc(124_000, 1));
    clip(radice, 'brano.m4a', Buffer.alloc(500_000, 2));
    const problemi = trovaToniDiProva(radice);
    assert.equal(problemi.length, 1);
    assert.match(problemi[0], /tono\.m4a/);
    assert.match(problemi[0], /tono di prova/);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('blocca i toni di prova nel media: anche una clip grande con la marca di prova', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-toni-'));
  try {
    clip(radice, 'marcato.m4a', Buffer.concat([Buffer.alloc(200_000, 1), Buffer.from('quizzOne test tone (not the real song)')]));
    const problemi = trovaToniDiProva(radice);
    assert.equal(problemi.length, 1);
    assert.match(problemi[0], /marcato\.m4a/);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

function hashDi(contenuto) {
  return createHash('sha256').update(contenuto).digest('hex');
}

function allowlist(radice, condivise) {
  const cartella = join(radice, 'scripts/kit');
  mkdirSync(cartella, { recursive: true });
  writeFileSync(join(cartella, 'copertine-condivise.json'), JSON.stringify({ version: 1, condivise }));
}

function copertina(radice, nome, contenuto) {
  const cartella = join(radice, 'apps/backend/src/main/resources/static/media/covers');
  mkdirSync(cartella, { recursive: true });
  writeFileSync(join(cartella, nome), contenuto);
  return `/media/covers/${nome}`;
}

test('blocca una copertina segnaposto marcata nel JPEG', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-copertine-'));
  try {
    const albumCover = copertina(radice, 'marcata.jpg', Buffer.from('fake-jpeg-quizzone-segnaposto'));
    const problemi = trovaCopertineSegnaposto(radice, [
      { title: 'Brano', artist: 'Artista', albumCover },
    ]);
    assert.equal(problemi.length, 1);
    assert.match(problemi[0], /copertine segnaposto/);
    assert.match(problemi[0], /quizzone-segnaposto/);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('blocca copertine identiche usate da artisti diversi', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-copertine-'));
  try {
    const primo = copertina(radice, 'primo.jpg', Buffer.from('stessa-immagine-finta'));
    const secondo = copertina(radice, 'secondo.jpg', Buffer.from('stessa-immagine-finta'));
    const problemi = trovaCopertineSegnaposto(radice, [
      { title: 'Brano 1', artist: 'Artista Uno', albumCover: primo },
      { title: 'Brano 2', artist: 'Artista Due', albumCover: secondo },
    ]);
    assert.equal(problemi.length, 1);
    assert.match(problemi[0], /2 file con lo stesso contenuto/);
    assert.match(problemi[0], /2 artisti diversi/);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('accetta la stessa copertina per brani dello stesso album e artista', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-copertine-'));
  try {
    const primo = copertina(radice, 'brano-1.jpg', Buffer.from('copertina-album-vera'));
    const secondo = copertina(radice, 'brano-2.jpg', Buffer.from('copertina-album-vera'));
    const problemi = trovaCopertineSegnaposto(radice, [
      { title: 'Brano 1', artist: 'Stesso Artista', albumCover: primo },
      { title: 'Brano 2', artist: 'Stesso Artista', albumCover: secondo },
    ]);
    assert.deepEqual(problemi, []);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('accetta una copertina condivisa da artisti diversi se è in allowlist con motivo', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-copertine-'));
  try {
    const dati = Buffer.from('copertina-vera-di-un-album-con-piu-artisti');
    allowlist(radice, [{ hash: hashDi(dati), motivo: 'Album «Voci» con più artisti' }]);
    const primo = copertina(radice, 'primo.jpg', dati);
    const secondo = copertina(radice, 'secondo.jpg', dati);
    const problemi = trovaCopertineSegnaposto(radice, [
      { title: 'Brano 1', artist: 'Artista Uno', albumCover: primo },
      { title: 'Brano 2', artist: 'Artista Due', albumCover: secondo },
    ]);
    assert.deepEqual(problemi, []);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('una voce di allowlist senza motivo non accetta la copertina condivisa', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-copertine-'));
  try {
    const dati = Buffer.from('copertina-condivisa-senza-motivo');
    allowlist(radice, [{ hash: hashDi(dati), motivo: '  ' }]);
    const primo = copertina(radice, 'primo.jpg', dati);
    const secondo = copertina(radice, 'secondo.jpg', dati);
    const problemi = trovaCopertineSegnaposto(radice, [
      { title: 'Brano 1', artist: 'Artista Uno', albumCover: primo },
      { title: 'Brano 2', artist: 'Artista Due', albumCover: secondo },
    ]);
    assert.equal(problemi.length, 2);
    assert.ok(problemi.some((problema) => /senza motivo/.test(problema)));
    assert.ok(problemi.some((problema) => /2 artisti diversi/.test(problema) && /aggiungi in scripts\/kit\/copertine-condivise\.json/.test(problema)));
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('la marca segnaposto resta bloccata anche se l hash è in allowlist', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-copertine-'));
  try {
    const dati = Buffer.from('fake-jpeg-quizzone-segnaposto');
    allowlist(radice, [{ hash: hashDi(dati), motivo: 'album con più artisti' }]);
    const albumCover = copertina(radice, 'marcata.jpg', dati);
    const problemi = trovaCopertineSegnaposto(radice, [
      { title: 'Brano', artist: 'Artista', albumCover },
    ]);
    assert.equal(problemi.length, 1);
    assert.match(problemi[0], /quizzone-segnaposto/);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('allowlist non leggibile o con hash non valido diventa un problema', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-copertine-'));
  try {
    const cartella = join(radice, 'scripts/kit');
    mkdirSync(cartella, { recursive: true });
    writeFileSync(join(cartella, 'copertine-condivise.json'), '{ rotto');
    const problemiRotti = trovaCopertineSegnaposto(radice, []);
    assert.equal(problemiRotti.length, 1);
    assert.match(problemiRotti[0], /copertine condivise: scripts\/kit\/copertine-condivise\.json non leggibile/);

    allowlist(radice, [{ hash: 'abc', motivo: 'motivo valido' }]);
    const problemiHash = trovaCopertineSegnaposto(radice, []);
    assert.equal(problemiHash.length, 1);
    assert.match(problemiHash[0], /senza hash sha256 valido/);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});
