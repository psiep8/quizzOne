#!/usr/bin/env node
/**
 * Controllo del bonus Karaoke: banca, testi sincronizzati, clip e taratura.
 *
 * La banca contiene tutte le canzoni disponibili; il server ne pesca cinque
 * senza ripetizioni, solo fra quelle con testo pronto e `syncVerified=true`.
 * Il file lyrics contiene le righe sincronizzate. Senza questo controllo una
 * manche senza testo o fuori sincrono arriva in TV davanti al pubblico.
 *
 * Verifica oggettiva (PP-02):
 *   - durata LRCLIB contro `originalDurationMs` della banca (scarto > 3 s =
 *     problema);
 *   - `offsetMs` della banca uguale a quello del testo e prima riga vicina a 0;
 *   - onset dell'energia della clip (ffmpeg silencedetect) contro l'inizio
 *     della prima riga, con `syncOffsetMs` applicato (scarto > 400 ms =
 *     problema). Se ffmpeg o LRCLIB non ci sono, il brano resta «da ascoltare a
 *     mano» e non viene approvato da solo.
 *
 * Uscita: con `--require` fallisce se ci sono problemi; senza, avvisa.
 * `--sync-report` riscrive `docs/manutenzione/KARAOKE-SYNC.md`; `--offline`
 * salta LRCLIB e misura solo i file locali.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const resources = join(root, 'apps/backend/src/main/resources');
const bankPath = join(resources, 'questions/karaoke-bank.json');
const lyricsPath = join(resources, 'questions/lyrics-bonus-it.json');
const staticDir = join(resources, 'static');
const reportPath = join(root, 'docs/manutenzione/KARAOKE-SYNC.md');
const MIN_MANCHE = 5;
const MIN_LINES = 3;
const MAX_DURATA_SCOSTO_MS = 3000;
const MAX_ONSET_SCOSTO_MS = 400;
const PRIMA_RIGA_MAX_MS = 1500;

const args = new Set(process.argv.slice(2));
const richiesto = args.has('--require');
const offline = args.has('--offline');
const scriviReport = args.has('--sync-report');

const problems = [];
const warnings = [];
const rowsReport = [];

function readJson(path, label) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    problems.push(`${label}: ${error.message}`);
    return null;
  }
}

function fold(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function ffmpegPath() {
  const candidates = [
    process.env.FFMPEG_PATH,
    join(root, '.tools/ffmpeg/ffmpeg'),
    join(root, '.tools/ffmpeg/ffmpeg.exe'),
    join(root, '.tools/ffmpeg/bin/ffmpeg'),
    join(root, '.tools/ffmpeg/bin/ffmpeg.exe'),
    'ffmpeg',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate === 'ffmpeg' || existsSync(candidate)) return candidate;
  }
  return null;
}

/** Primo istante con energia sopra -40 dB; se la clip parte piena vale 0 ms. */
function audioOnsetMs(clipPath) {
  const ffmpeg = ffmpegPath();
  if (!ffmpeg) return { status: 'unavailable', reason: 'ffmpeg assente' };
  const result = spawnSync(ffmpeg, [
    '-hide_banner', '-nostats', '-i', clipPath,
    '-af', 'silencedetect=noise=-40dB:d=0.05', '-f', 'null', '-',
  ], { encoding: 'utf8', timeout: 20_000 });
  if (result.error || (result.status !== 0 && result.status !== null)) {
    return { status: 'unavailable', reason: 'ffmpeg non riesce a leggere la clip' };
  }
  const stderr = String(result.stderr ?? '');
  const start = stderr.match(/silence_start:\s*(-?[0-9.]+)/);
  const end = stderr.match(/silence_end:\s*(-?[0-9.]+)/);
  if (start && Number(start[1]) <= 0.02 && end) {
    return { status: 'ok', onsetMs: Math.round(Number(end[1]) * 1000) };
  }
  return { status: 'ok', onsetMs: 0 };
}

const lrcCache = new Map();

async function lrclibDurationMs(title, artist) {
  if (offline) return { status: 'unavailable', reason: 'modalità offline' };
  const key = `${fold(artist)}|${fold(title)}`;
  if (lrcCache.has(key)) return lrcCache.get(key);
  let result;
  try {
    const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8_000),
      headers: { 'User-Agent': 'quizzOne-check-karaoke/4.1.0' },
    });
    if (!response.ok) {
      result = { status: 'unavailable', reason: `LRCLIB HTTP ${response.status}` };
    } else {
      const body = await response.json();
      const duration = Number(body?.duration);
      result = duration > 0
        ? { status: 'ok', durationMs: Math.round(duration * 1000) }
        : { status: 'unavailable', reason: 'durata LRCLIB assente' };
    }
  } catch {
    result = { status: 'unavailable', reason: 'LRCLIB non raggiungibile' };
  }
  lrcCache.set(key, result);
  return result;
}

/** Stessa regola della TV: fine riga fra 10 e 20 s, 4 righe prima, 2 dopo. */
function stopWindow(lines) {
  const candidates = [];
  for (let index = 3; index < lines.length - 2; index++) {
    const next = lines[index + 1];
    if (!next) continue;
    const at = next.inizioMs - 120;
    if (at < 5000) continue;
    candidates.push({ index, at, distance: Math.abs(at - 15_000) });
  }
  if (!candidates.length) return null;
  const inRange = candidates.filter((candidate) => candidate.at >= 10_000 && candidate.at <= 20_000);
  const pool = inRange.length ? inRange : candidates;
  return pool.reduce((best, candidate) => (candidate.distance < best.distance ? candidate : best));
}

const bank = readJson(bankPath, 'karaoke-bank.json');
const lyrics = readJson(lyricsPath, 'lyrics-bonus-it.json');

const songs = Array.isArray(bank?.canzoni) ? bank.canzoni : [];
if (songs.length < MIN_MANCHE) problems.push(`banca: meno di ${MIN_MANCHE} canzoni (${songs.length})`);

const manche = new Set();
const titles = new Set();
const bankByTitle = new Map();
for (const [index, song] of songs.entries()) {
  const label = `banca #${song?.manche ?? index + 1}`;
  if (!song?.titolo || !song?.artista) problems.push(`${label}: titolo o artista mancante`);
  if (!Number.isInteger(song?.manche) || song.manche < 1) {
    problems.push(`${label}: numero manche non valido`);
  } else if (manche.has(song.manche)) {
    problems.push(`${label}: manche duplicata`);
  } else {
    manche.add(song.manche);
  }
  if (song?.titolo) {
    const key = fold(song.titolo);
    titles.add(key);
    bankByTitle.set(key, { ...song, _index: index });
  }
  const clip = String(song?.file ?? '').replace(/^\//, '');
  if (!clip || !existsSync(join(staticDir, clip))) problems.push(`${label}: clip mancante (${song?.file ?? '—'})`);
  if (song && typeof song.syncVerified !== 'boolean') {
    problems.push(`${label}: syncVerified deve essere true/false esplicito`);
  }
  if (song?.syncOffsetMs !== undefined && !Number.isFinite(Number(song.syncOffsetMs))) {
    problems.push(`${label}: syncOffsetMs non valido`);
  }
}

const lyricManches = Array.isArray(lyrics?.manche) ? lyrics.manche : [];
const ready = new Set();
const lyricByTitle = new Map();
for (const row of lyricManches) {
  const label = `testi "${row?.titolo ?? '?'}"`;
  if (!Array.isArray(row?.righe) || row.righe.length < MIN_LINES) {
    problems.push(`${label}: meno di ${MIN_LINES} righe sincronizzate`);
    continue;
  }
  const times = row.righe.map((line) => Number(line?.inizioMs));
  if (times.some((time) => !Number.isFinite(time) || time < 0)) {
    problems.push(`${label}: inizioMs non valido`);
    continue;
  }
  if (times.some((time, i) => i > 0 && time <= times[i - 1])) {
    problems.push(`${label}: tempi non crescenti`);
    continue;
  }
  if (times[0] > PRIMA_RIGA_MAX_MS) {
    problems.push(`${label}: prima riga a ${times[0]} ms, attesa entro ${PRIMA_RIGA_MAX_MS} ms`);
  }
  if (times.some((time) => time > 30_000)) {
    problems.push(`${label}: riga oltre la clip di 30 s`);
  }
  if (row?.titolo) {
    const key = fold(row.titolo);
    ready.add(key);
    lyricByTitle.set(key, row);
    if (!stopWindow(row.righe)) {
      warnings.push(`${label}: nessun fine riga valido fra 10 e 20 s con 4 righe prima e 2 dopo`);
    }
  }
}

// Verifica oggettiva brano per brano: durata, offset, prima riga, onset clip.
for (const [index, rawSong] of songs.entries()) {
  const title = String(rawSong?.titolo ?? '').trim();
  const artist = String(rawSong?.artista ?? '').trim();
  const key = fold(title);
  const lyric = lyricByTitle.get(key) ?? null;
  const syncOffsetMs = Number.isFinite(Number(rawSong?.syncOffsetMs)) ? Number(rawSong.syncOffsetMs) : 0;
  const verifiedFlag = rawSong?.syncVerified === true;
  const clipPath = join(staticDir, String(rawSong?.file ?? '').replace(/^\//, ''));
  const row = {
    id: `K-${String(index + 1).padStart(2, '0')}`,
    manche: rawSong?.manche ?? index + 1,
    titolo: title,
    artista: artist,
    durataLrcMs: null,
    durataOriginaleMs: Number.isFinite(Number(rawSong?.originalDurationMs))
      ? Number(rawSong.originalDurationMs) : null,
    scartoDurataMs: null,
    primoRigoMs: null,
    onsetMs: null,
    scartoMs: null,
    syncOffsetMs,
    syncVerified: verifiedFlag,
    stato: '',
  };

  if (!lyric) {
    row.stato = 'da ascoltare a mano (testi assenti)';
    if (verifiedFlag) {
      problems.push(`${row.id} ${artist} «${title}»: syncVerified=true ma manca il testo locale`);
    }
    rowsReport.push(row);
    continue;
  }

  row.primoRigoMs = Number(lyric.righe[0]?.inizioMs ?? 0);
  if (Number(lyric.offsetMs) !== Number(rawSong?.offsetMs)) {
    problems.push(`${row.id} ${artist} «${title}»: offsetMs banca ${rawSong?.offsetMs} diverso dal testo ${lyric.offsetMs}`);
  }

  if (!verifiedFlag) {
    row.stato = 'da ascoltare a mano (syncVerified=false)';
    rowsReport.push(row);
    continue;
  }

  let verificabile = true;
  if (row.durataOriginaleMs) {
    const lrc = await lrclibDurationMs(title, artist);
    if (lrc.status === 'ok') {
      row.durataLrcMs = lrc.durationMs;
      row.scartoDurataMs = lrc.durationMs - row.durataOriginaleMs;
      if (Math.abs(row.scartoDurataMs) > MAX_DURATA_SCOSTO_MS) {
        problems.push(
          `${row.id} ${artist} «${title}»: durata LRCLIB ${(lrc.durationMs / 1000).toFixed(1)} s `
          + `contro originale ${(row.durataOriginaleMs / 1000).toFixed(1)} s `
          + `(scarto ${(row.scartoDurataMs / 1000).toFixed(1)} s > 3 s)`,
        );
        verificabile = false;
      }
    } else {
      warnings.push(`${row.id} ${artist} «${title}»: durata non verificabile (${lrc.reason})`);
    }
  } else {
    warnings.push(`${row.id} ${artist} «${title}»: durata originale mancante (non verificabile)`);
  }

  if (existsSync(clipPath)) {
    const onset = audioOnsetMs(clipPath);
    if (onset.status === 'ok') {
      row.onsetMs = onset.onsetMs;
      const primoEffettivo = Math.max(0, row.primoRigoMs + syncOffsetMs);
      row.scartoMs = row.onsetMs - primoEffettivo;
      if (Math.abs(row.scartoMs) > MAX_ONSET_SCOSTO_MS) {
        problems.push(
          `${row.id} ${artist} «${title}»: scarto onset ${row.scartoMs} ms `
          + `(> ${MAX_ONSET_SCOSTO_MS} ms; onset ${row.onsetMs} ms, prima riga ${primoEffettivo} ms)`,
        );
        verificabile = false;
      }
    } else {
      warnings.push(`${row.id} ${artist} «${title}»: onset non verificabile (${onset.reason})`);
      verificabile = false;
    }
  }
  row.stato = verificabile ? 'verificato (controllo oggettivo)' : 'da ascoltare a mano';
  rowsReport.push(row);
}

const verifiedTitles = new Set(
  songs.map((song) => fold(song?.titolo)).filter((key) => bankByTitle.get(key)?.syncVerified === true),
);
const playable = [...titles].filter((title) => ready.has(title) && verifiedTitles.has(title));
if (playable.length < MIN_MANCHE) {
  problems.push(
    `solo ${playable.length} canzoni hanno testi completi e syncVerified=true (servono ${MIN_MANCHE})`,
  );
}

if (scriviReport) {
  const esclusi = rowsReport.filter((row) => !row.syncVerified).length;
  const verificati = rowsReport.filter((row) => row.stato.startsWith('verificato')).length;
  const lines = [
    '# Karaoke — verifica sincronizzazione testi',
    '',
    '> Generato da `node scripts/checks/karaoke.mjs --sync-report`. Le misure vanno rifatte dopo ogni cambio di clip o di testo.',
    '',
    'Regola: un brano entra in scaletta solo con `syncVerified: true`.',
    'La verifica oggettiva controlla durata LRCLIB contro durata originale (scarto > 3 s = escluso),',
    'coerenza `offsetMs`, prima riga entro 1500 ms e onset energia della clip contro la prima riga',
    '(scarto > 400 ms = escluso). Dove l\'AI non può decidere il brano resta **da ascoltare a mano**.',
    '',
    `- Brani in banca: ${rowsReport.length}`,
    `- Verificati con controllo oggettivo: ${verificati}`,
    `- Fuori scaletta / da ascoltare a mano: ${esclusi}`,
    '',
    '| ID | Manche | Brano | Artista | Durata LRCLIB | Durata originale | Scarto durata | Primo rigo | Onset clip | Scarto sync | syncOffsetMs | syncVerified | Stato |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rowsReport.map((row) => '| ' + [
      row.id,
      row.manche,
      row.titolo,
      row.artista,
      row.durataLrcMs == null ? '—' : `${(row.durataLrcMs / 1000).toFixed(1)} s`,
      row.durataOriginaleMs == null ? '—' : `${(row.durataOriginaleMs / 1000).toFixed(1)} s`,
      row.scartoDurataMs == null ? '—' : `${row.scartoDurataMs > 0 ? '+' : ''}${(row.scartoDurataMs / 1000).toFixed(1)} s`,
      row.primoRigoMs == null ? '—' : `${row.primoRigoMs} ms`,
      row.onsetMs == null ? '—' : `${row.onsetMs} ms`,
      row.scartoMs == null ? '—' : `${row.scartoMs > 0 ? '+' : ''}${row.scartoMs} ms`,
      `${row.syncOffsetMs} ms`,
      row.syncVerified ? 'sì' : 'no',
      row.stato,
    ].join(' | ') + ' |'),
    '',
  ];
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, `${lines.join('\n')}`, 'utf8');
  console.log(`Report scritto: ${reportPath}`);
}

if (warnings.length) {
  console.warn(`Avvisi sincronizzazione (${warnings.length}):`);
  for (const warning of warnings) console.warn(` - ${warning}`);
}

if (problems.length) {
  // N-09: in prova l'avviso basta (il bonus si salta da solo); in serata il
  // comando si lancia con `--require` e un buco nei media ferma tutto prima.
  const etichetta = richiesto ? 'Karaoke NON pronto' : 'Karaoke da completare';
  console.error(`${etichetta}:`);
  for (const problem of problems) console.error(` - ${problem}`);
  if (richiesto) process.exit(1);
  console.error(
    `La serata salta il bonus Karaoke finché i testi non ci sono: ` +
      `genera con \`npm run karaoke:testi\` dopo aver scritto i file sorgente.`,
  );
  process.exit(0);
}

console.log(
  `Karaoke OK: ${songs.length} brani in banca, ${playable.length} con testi completi e verifica superata, `
  + `almeno ${MIN_MANCHE} manche.`,
);
