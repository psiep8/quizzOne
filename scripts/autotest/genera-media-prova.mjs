#!/usr/bin/env node
/**
 * Riempie i buchi della banca media locale con clip di prova da 30 secondi.
 *
 * I file veri di Musica e Karaoke non sono versionati (`static/media/` è
 * ignorata): un clone pulito ha il catalogo ma non l'audio. Questo script crea
 * SOLO i file mancanti, con un tono diverso per brano, così i test possono
 * esercitare play, taglio a fine riga e passaggio alla manche successiva. Non
 * scarica musica e non tocca i file già presenti.
 *
 * Uso:
 *   node scripts/autotest/genera-media-prova.mjs --dry-run
 *   node scripts/autotest/genera-media-prova.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const ROOT = process.cwd();
const MUSIC_DIR = join(ROOT, 'apps/backend/src/main/resources/static/media/music');
const OUT = join(ROOT, 'docs/test-autonomo/dati/media-generati.json');
const DURATION = 30;
const dryRun = process.argv.includes('--dry-run');

const banks = [
  {
    name: 'musica',
    path: 'apps/backend/src/main/resources/questions/music-themes.json',
    rows: (root) => root.tracks,
  },
  {
    name: 'karaoke',
    path: 'apps/backend/src/main/resources/questions/karaoke-bank.json',
    rows: (root) => root.canzoni,
  },
  {
    name: 'media',
    path: 'apps/backend/src/main/resources/questions/media-it.json',
    rows: (root) => root.music,
  },
];

const missing = new Map();
for (const bank of banks) {
  const root = JSON.parse(readFileSync(join(ROOT, bank.path), 'utf8'));
  for (const row of bank.rows(root) ?? []) {
    const file = String(row?.file ?? '').trim();
    if (!file.toLowerCase().endsWith('.m4a')) continue;
    const name = basename(file);
    const path = join(MUSIC_DIR, name);
    if (existsSync(path) && statSync(path).size > 3000) continue;
    if (!missing.has(name)) {
      missing.set(name, {
        file: name,
        title: String(row?.title ?? row?.titolo ?? '').trim(),
        artist: String(row?.artist ?? row?.artista ?? '').trim(),
        banchi: [],
      });
    }
    missing.get(name).banchi.push(bank.name);
  }
}

const rows = [...missing.values()];
console.log(`File mancanti: ${rows.length} (${DURATION}s di tono di prova ciascuno)`);
if (dryRun) {
  for (const row of rows.slice(0, 20)) console.log(`  - ${row.file}`);
  if (rows.length > 20) console.log(`  …e altri ${rows.length - 20}`);
  process.exit(0);
}

mkdirSync(MUSIC_DIR, { recursive: true });
let done = 0;
for (const row of rows) {
  const hash = [...row.file].reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);
  const frequency = 196 + (hash % 220);
  const path = join(MUSIC_DIR, row.file);
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'lavfi',
    '-i', `sine=frequency=${frequency}:duration=${DURATION}`,
    '-af', 'volume=0.08,afade=t=in:st=0:d=0.3,afade=t=out:st=29.4:d=0.6',
    '-c:a', 'aac', '-b:a', '32k', '-ar', '22050', '-ac', '1',
    '-movflags', '+faststart',
    '-metadata', 'comment=quizzOne test tone (not the real song)',
    path,
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  done += 1;
  if (done % 25 === 0 || done === rows.length) {
    console.log(`  ${done}/${rows.length}`);
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify({
  quando: new Date().toISOString(),
  nota: 'Clip sintetiche da 30 s create solo per i file mancanti; i file reali non sono stati toccati.',
  generati: rows.length,
  file: rows.map((row) => ({ file: row.file, titolo: row.title, artista: row.artist, banchi: row.banchi })),
}, null, 2)}\n`, 'utf8');
console.log(`Scritti ${rows.length} file in ${MUSIC_DIR}`);
console.log(`Evidenza: ${OUT}`);
