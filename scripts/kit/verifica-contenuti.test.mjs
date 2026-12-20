import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { trovaCopertineSegnaposto } from './verifica-contenuti.mjs';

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
