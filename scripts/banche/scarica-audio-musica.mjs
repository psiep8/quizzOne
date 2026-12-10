#!/usr/bin/env node
/**
 * Musica — riempie la banca audio con le anteprime da 30 secondi.
 *
 * La banca versionata (`questions/music-themes.json`) cita `/media/music/...`,
 * ma i file non sono versionati: in un clone pulito la cartella statica è
 * vuota e in TV i brani non partono. Questo script cerca ogni brano mancante
 * su Deezer (anteprima ufficiale da 30 secondi), la converte in m4a nel percorso
 * esatto citato dalla banca e verifica durata e dimensione con ffprobe.
 *
 * Deezer non ha i limiti severi dell'API iTunes: si possono scaricare tutte le
 * anteprime in una volta. Se un brano non c'è, lo script prova il ripiego sul
 * catalogo dell'artista e scrive il nome nel rapporto: la regia sa cosa
 * controllare prima della serata.
 *
 * Non tocca i file già presenti: si può rilanciare quante volte serve.
 *
 * Uso:
 *   node scripts/banche/scarica-audio-musica.mjs --dry-run
 *   node scripts/banche/scarica-audio-musica.mjs --limit 10
 *   node scripts/banche/scarica-audio-musica.mjs
 *   node scripts/banche/scarica-audio-musica.mjs --only "Vasco"
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BANK = join(ROOT, 'apps/backend/src/main/resources/questions/music-themes.json');
const STATIC = join(ROOT, 'apps/backend/src/main/resources/static');
const OUT_DIR = join(ROOT, 'docs/test-autonomo/dati');
const REPORT = join(OUT_DIR, 'musica-scaricata.json');
const MIN_BYTES = 8_000;
const MIN_SECONDS = 20;
const PAUSE_MS = 250;

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const force = args.includes('--force');
const limitIndex = args.indexOf('--limit');
const limit = limitIndex >= 0 ? Math.max(0, Number(args[limitIndex + 1]) || 0) : 0;
const onlyIndex = args.indexOf('--only');
const only = onlyIndex >= 0 ? fold(String(args[onlyIndex + 1] ?? '')) : '';
const workersIndex = args.indexOf('--workers');
const workers = Math.min(6, Math.max(1, Number(args[workersIndex + 1]) || 4));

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

/** Il primo nome utile: «Fedez, Annalisa & Articolo 31» → «Fedez». */
function primaryArtist(artist) {
  return String(artist ?? '').split(/,|&| feat\.? | featuring /i)[0].trim();
}

function score(result, artist, title) {
  const wantedArtist = fold(primaryArtist(artist));
  const fullArtist = fold(artist);
  const wantedTitle = fold(title);
  const foundArtist = fold(result.artist?.name);
  const foundTitle = fold(result.title);
  const compact = (value) => value.replace(/\s+/g, '');
  if (!result.preview) return -1;
  let points = 0;
  if (foundArtist === wantedArtist || foundArtist === fullArtist
    || compact(foundArtist) === compact(wantedArtist)) points += 50;
  else if (foundArtist.includes(wantedArtist) || wantedArtist.includes(foundArtist)
    || compact(foundArtist).includes(compact(wantedArtist))) points += 30;
  else if (foundTitle.includes(wantedArtist)) points += 10;
  else return -1;
  if (foundTitle === wantedTitle) points += 60;
  else if (foundTitle.startsWith(wantedTitle)) points += 40;
  else if (foundTitle.includes(wantedTitle)) points += 25;
  else if (wantedTitle.includes(foundTitle) && foundTitle.length > 3) points += 15;
  else if (wantedTitle.split(' ').filter(Boolean).every((token) => foundTitle.includes(token))) points += 20;
  else return -1;
  return points;
}

async function search(artist, title) {
  const queries = [
    `artist:"${artist}" track:"${title}"`,
    `${artist} ${title}`,
    `${primaryArtist(artist)} ${title}`,
  ];
  for (const query of queries) {
    const url = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=15`;
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!response?.ok) continue;
    const body = await response.json().catch(() => null);
    const rows = Array.isArray(body?.data) ? body.data : [];
    const ranked = rows
      .map((row) => ({ row, points: score(row, artist, title) }))
      .filter((entry) => entry.points >= 0)
      .sort((a, b) => b.points - a.points)
      .slice(0, 5);
    if (ranked.length) return ranked;
  }
  return [];
}

async function downloadMp3(url, part) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!response?.ok) return false;
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < MIN_BYTES) return false;
  writeFileSync(part, buffer);
  return true;
}

/** L'anteprima Deezer è MP3: si converte in m4a, che il server serve come audio/mp4. */
function toM4a(source, target) {
  const part = `${target}.part.m4a`;
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-i', source,
    '-vn', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
    part,
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  if (!existsSync(part) || statSync(part).size < MIN_BYTES) return 0;
  const duration = ffprobeDuration(part);
  if (duration < MIN_SECONDS) return 0;
  mkdirSync(dirname(target), { recursive: true });
  rmSync(target, { force: true });
  renameSync(part, target);
  return duration;
}

async function main() {
  const bank = JSON.parse(readFileSync(BANK, 'utf8'));
  const tracks = Array.isArray(bank.tracks) ? bank.tracks : [];
  const missing = [];
  for (const track of tracks) {
    const label = `${String(track.artist ?? '').trim()} — ${String(track.title ?? '').trim()}`;
    if (only && !fold(label).includes(only)) continue;
    const file = String(track.file ?? '').trim();
    if (!file) continue;
    const target = join(STATIC, file.replace(/^\//, ''));
    if (!force && existsSync(target) && statSync(target).size >= MIN_BYTES) continue;
    missing.push({ track, label, target, file });
  }

  console.log(`Banca: ${tracks.length} brani · da scaricare: ${missing.length}`);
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

  async function processRow(row) {
    const candidates = await search(
      String(row.track.artist ?? ''),
      String(row.track.title ?? ''),
    );
    let saved = null;
    for (const candidate of candidates) {
      const mp3 = `${row.target}.part.mp3`;
      if (!(await downloadMp3(candidate.row.preview, mp3))) {
        rmSync(mp3, { force: true });
        continue;
      }
      let duration = 0;
      try {
        duration = toM4a(mp3, row.target);
      } catch {
        duration = 0;
      }
      rmSync(mp3, { force: true });
      if (duration) {
        saved = {
          brano: row.label,
          file: row.file,
          trovato: `${candidate.row.artist?.name ?? ''} — ${candidate.row.title ?? ''}`,
          secondi: Math.round(duration * 10) / 10,
        };
        break;
      }
      rmSync(`${row.target}.part.m4a`, { force: true });
    }
    finished += 1;
    const prefix = `[${finished}/${work.length}]`;
    if (saved) {
      done.push(saved);
      console.log(`${prefix} ✓ ${row.label} → ${saved.secondi}s`);
    } else {
      failed.push({ brano: row.label, file: row.file });
      console.log(`${prefix} ✗ ${row.label}: anteprima non trovata`);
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

  mkdirSync(OUT_DIR, { recursive: true });
  const previous = existsSync(REPORT)
    ? (JSON.parse(readFileSync(REPORT, 'utf8')).scaricati ?? [])
    : [];
  const byFile = new Map(previous.map((entry) => [entry.file, entry]));
  for (const entry of done) byFile.set(entry.file, entry);
  writeFileSync(REPORT, `${JSON.stringify({
    quando: new Date().toISOString(),
    nota: 'Anteprime Deezer da circa 30 secondi, convertite in m4a, solo per i file mancanti. I file audio non sono versionati.',
    scaricati: [...byFile.values()],
    mancanti: failed,
  }, null, 2)}\n`, 'utf8');

  console.log(`\nScaricati: ${done.length} · non trovati: ${failed.length}`);
  for (const row of failed.slice(0, 20)) console.log(`  - ${row.brano}`);
  if (failed.length) process.exitCode = 1;
}

await main();
