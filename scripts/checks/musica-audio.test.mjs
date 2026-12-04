/**
 * Il controllo «nessun brano senza audio»: avviso senza `--require`, errore con
 * `--require`, e nessun falso positivo per un file che c'è davvero.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { missingAudioFiles } from './musica-audio.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const script = join(root, 'scripts', 'checks', 'musica-audio.mjs');

function prepare() {
  const dir = mkdtempSync(join(tmpdir(), 'musica-audio-'));
  const staticDir = join(dir, 'static');
  mkdirSync(join(staticDir, 'media', 'music'), { recursive: true });
  writeFileSync(join(staticDir, 'media', 'music', 'c-e.m4a'), 'audio');
  const bank = {
    tracks: [
      { file: '/media/music/a-b.m4a', title: 'B', artist: 'A' },
      { file: '/media/music/c-e.m4a', title: 'E', artist: 'C' },
      { file: '/media/music/f-g.m4a', title: 'G', artist: 'F' },
      { file: '', title: 'I', artist: 'H' },
    ],
  };
  const bankPath = join(dir, 'temi.json');
  writeFileSync(bankPath, JSON.stringify(bank), 'utf8');
  return { dir, staticDir, bankPath, bank };
}

function run(fixture, args = []) {
  return spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      QUIZZONE_STATIC_DIR: fixture.staticDir,
      QUIZZONE_MUSIC_BANK: fixture.bankPath,
    },
  });
}

test('elenca i brani con il file mancante e ignora quelli che ci sono', () => {
  const fixture = prepare();
  try {
    const missing = missingAudioFiles(fixture.bank, fixture.staticDir);
    assert.equal(missing.length, 3);
    assert.ok(missing.every((row) => !row.file.includes('c-e')));
    assert.ok(missing.some((row) => row.file === '(assente)'));
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true });
  }
});

test('senza --require avvisa ed esce 0', () => {
  const fixture = prepare();
  try {
    const result = run(fixture);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /avviso: 3 brani/);
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true });
  }
});

test('con --require fallisce', () => {
  const fixture = prepare();
  try {
    const result = run(fixture, ['--require']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /3 brani senza audio su 4/);
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true });
  }
});

test('con tutti i file presenti esce 0 anche con --require', () => {
  const fixture = prepare();
  try {
    fixture.bank.tracks = fixture.bank.tracks.filter((track) => track.file === '/media/music/c-e.m4a');
    writeFileSync(fixture.bankPath, JSON.stringify(fixture.bank), 'utf8');
    const result = run(fixture, ['--require']);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /ok: 1 brani/);
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true });
  }
});
