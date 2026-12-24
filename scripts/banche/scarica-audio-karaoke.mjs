#!/usr/bin/env node
/**
 * Karaoke — crea le clip da 30 secondi che partono sul rigo del testo.
 *
 * La banca (`questions/karaoke-bank.json`) ha già per ogni canzone il punto in
 * cui deve partire la clip (`offsetMs`, allineato alla prima riga del testo).
 * Questo script scarica solo quella finestra con yt-dlp, la converte in m4a e
 * la salva nel percorso citato dalla banca. Così il testo sincronizzato resta
 * allineato: il primo rigo parte a zero, come nel file locale dei testi.
 *
 * Non scarica il brano intero e non tocca i file già presenti. I file audio non
 * sono versionati.
 *
 * Uso:
 *   node scripts/banche/scarica-audio-karaoke.mjs --dry-run
 *   node scripts/banche/scarica-audio-karaoke.mjs --limit 2
 *   node scripts/banche/scarica-audio-karaoke.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BANK = join(ROOT, 'apps/backend/src/main/resources/questions/karaoke-bank.json');
const STATIC = join(ROOT, 'apps/backend/src/main/resources/static');
const TMP = join(ROOT, '.karaoke-tmp');
const OUT_DIR = join(ROOT, 'docs/test-autonomo/dati');
const REPORT = join(OUT_DIR, 'karaoke-scaricato.json');
const CLIP_SECONDS = 30;
const MIN_BYTES = 8_000;
const PAUSE_MS = 500;

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');
const limitIndex = args.indexOf('--limit');
const limit = limitIndex >= 0 ? Math.max(0, Number(args[limitIndex + 1]) || 0) : 0;
const onlyIndex = args.indexOf('--only');
const only = onlyIndex >= 0 ? fold(String(args[onlyIndex + 1] ?? '')) : '';
const workersIndex = args.indexOf('--workers');
const workers = Math.min(4, Math.max(1, Number(args[workersIndex + 1]) || 3));

function fold(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function sleep(ms) {
  return new Promise((done) => setTimeout(done, ms));
}

function ffprobeDuration(file) {
  try {
    const out = execFileSync('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      file,
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return Number(String(out).trim()) || 0;
  } catch {
    return 0;
  }
}

function makeClip(tmpRoot, startSeconds, searchText, target) {
  const tmp = `${tmpRoot}-${Math.random().toString(36).slice(2, 8)}`;
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const raw = join(tmp, 'raw.%(ext)s');
  const end = startSeconds + CLIP_SECONDS;
  const section = `*${startSeconds.toFixed(2)}-${end.toFixed(2)}`;
  execFileSync('yt-dlp', [
    '--no-warnings', '-q',
    // Su alcuni client YouTube l'audio Opus non parte (403): l'm4a 140 è lo stesso brano e stabile.
    '-f', '140/bestaudio[ext=m4a]/bestaudio/best',
    // Il video deve arrivare almeno alla fine della sezione: senza questo
    // filtro un risultato corto (Festivalbar, live tagliato) fa fallire la clip.
    '--match-filter', `duration > ${Math.ceil(end + 1)}`,
    '--download-sections', section,
    '--force-keyframes-at-cuts',
    '-o', raw,
    `ytsearch5:${searchText}`,
  ], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 180_000 });

  const candidates = ['raw.webm', 'raw.m4a', 'raw.mp4', 'raw.opus', 'raw.mkv'];
  const source = candidates.map((name) => join(tmp, name)).find((path) => existsSync(path));
  if (!source) {
    rmSync(tmp, { recursive: true, force: true });
    return false;
  }

  const part = `${target}.part.m4a`;
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-i', source,
    '-vn', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
    part,
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  if (!existsSync(part) || statSync(part).size < MIN_BYTES) {
    rmSync(tmp, { recursive: true, force: true });
    return false;
  }
  const duration = ffprobeDuration(part);
  if (duration < CLIP_SECONDS - 4) {
    rmSync(tmp, { recursive: true, force: true });
    return false;
  }
  mkdirSync(dirname(target), { recursive: true });
  rmSync(target, { force: true });
  renameSync(part, target);
  rmSync(tmp, { recursive: true, force: true });
  return { duration: Math.round(duration * 10) / 10 };
}

async function main() {
  const bank = JSON.parse(readFileSync(BANK, 'utf8'));
  const songs = Array.isArray(bank.canzoni) ? bank.canzoni : [];
  const missing = [];
  for (const song of songs) {
    const label = `${String(song.artista ?? '').trim()} — ${String(song.titolo ?? '').trim()}`;
    if (only && !fold(label).includes(only)) continue;
    const file = String(song.file ?? '').trim();
    if (!file) continue;
    const target = join(STATIC, file.replace(/^\//, ''));
    if (!force && existsSync(target) && statSync(target).size >= MIN_BYTES) continue;
    missing.push({ song, label, target, file });
  }

  console.log(`Banca karaoke: ${songs.length} canzoni · da scaricare: ${missing.length}`);
  if (dryRun) {
    for (const row of missing.slice(0, 30)) console.log(`  - ${row.label} (${row.file})`);
    if (missing.length > 30) console.log(`  …e altri ${missing.length - 30}`);
    return;
  }

  const work = limit > 0 ? missing.slice(0, limit) : missing;
  const done = [];
  const failed = [];
  let cursor = 0;
  let finished = 0;
  // yt-dlp e ffmpeg sono pesanti: ogni worker usa la sua cartella temporanea.
  const tmpRoot = TMP + '-' + String(process.pid);

  async function processRow(row) {
    const start = Math.max(0, Number(row.song.offsetMs) || 0) / 1000;
    const searchText = `${row.song.artista} ${row.song.titolo} official audio`;
    let saved = null;
    for (const attempt of [searchText, `${row.song.artista} ${row.song.titolo}`]) {
      try {
        saved = makeClip(tmpRoot, start, attempt, row.target);
      } catch {
        saved = null;
      }
      if (saved) break;
    }
    finished += 1;
    const prefix = `[${finished}/${work.length}]`;
    if (saved) {
      done.push({
        canzone: row.label,
        file: row.file,
        offsetMs: row.song.offsetMs,
        secondi: saved.duration,
      });
      console.log(`${prefix} ✓ ${row.label} → ${saved.duration}s da ${start.toFixed(1)}s`);
    } else {
      failed.push({ canzone: row.label, file: row.file, offsetMs: row.song.offsetMs });
      console.log(`${prefix} ✗ ${row.label}: clip non creata`);
    }
    await sleep(PAUSE_MS);
  }

  async function worker() {
    while (true) {
      const index = cursor;
      cursor += 1;
      if (index >= work.length) return;
      await processRow(work[index]);
    }
  }

  await Promise.all(Array.from({ length: workers }, () => worker()));

  rmSync(tmpRoot, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });
  const previous = existsSync(REPORT)
    ? (JSON.parse(readFileSync(REPORT, 'utf8')).create ?? [])
    : [];
  const byFile = new Map(previous.map((entry) => [entry.file, entry]));
  for (const entry of done) byFile.set(entry.file, entry);
  writeFileSync(REPORT, `${JSON.stringify({
    quando: new Date().toISOString(),
    nota: 'Clip di 30 secondi tagliate sul rigo del testo (offsetMs della banca). File locali, non versionati.',
    create: [...byFile.values()],
    mancanti: failed,
  }, null, 2)}\n`, 'utf8');

  console.log(`\nCreate: ${done.length} · non create: ${failed.length}`);
  for (const row of failed.slice(0, 20)) console.log(`  - ${row.canzone}`);
  if (failed.length) process.exitCode = 1;
}

await main();
