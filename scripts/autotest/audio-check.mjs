#!/usr/bin/env node
/**
 * Inventario e misura dei media audio di quizzOne.
 *
 * Legge i registri veri (audio-files.ts, audio-catalog.ts, bed-loops.ts,
 * bed-map.ts), misura ogni .m4a con ffprobe/ffmpeg — durata, frequenza, picco,
 * loudness integrata, silenzi in testa e in coda — e per i loop confronta i
 * primi e gli ultimi 50 ms per stimare il salto di giunzione.
 *
 * Scrive docs/test-autonomo/dati/audio.json. Non modifica nulla.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const ROOT = process.cwd();
const AUDIO = join(ROOT, 'apps/frontend/public/assets/audio');
const OUT = join(ROOT, 'docs/test-autonomo/dati/audio.json');

function walk(dir) {
  const rows = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) rows.push(...walk(path));
    else if (extname(entry.name).toLowerCase() === '.m4a') rows.push(path);
  }
  return rows;
}

function read(path) {
  return readFileSync(join(ROOT, path), 'utf8');
}

/** Percorsi citati in audio-files.ts (valori degli array). */
function referencedAudioFiles() {
  const source = read('apps/frontend/src/app/core/services/audio-files.ts');
  const out = new Set();
  for (const match of source.matchAll(/'([^']+\.m4a)'/g)) out.add(match[1]);
  return out;
}

function bedLoops() {
  const source = read('apps/frontend/src/app/core/services/bed-loops.ts');
  const out = [];
  for (const match of source.matchAll(/'?([\w-]+)'?:\s*\{\s*id:\s*'([^']+)',\s*label:\s*'([^']*)',\s*file:\s*'([^']+)'/g)) {
    out.push({ id: match[1], key: match[2], label: match[3], file: match[4] });
  }
  return out;
}

function actBeds() {
  const source = read('apps/frontend/src/app/core/services/bed-map.ts');
  const out = [];
  for (const match of source.matchAll(/(\d):\s*\{\s*id:\s*'([^']+)',\s*label:\s*'([^']*)',\s*file:\s*'([^']+)'/g)) {
    out.push({ act: Number(match[1]), id: match[2], label: match[3], file: match[4] });
  }
  return out;
}

function audioEvents() {
  const source = read('apps/frontend/src/app/core/services/audio-catalog.ts');
  const out = [];
  const blocks = source.split(/\n  (?=[a-zA-Z]+: \{)/);
  for (const block of blocks) {
    const id = block.match(/id:\s*'([^']+)'/)?.[1];
    const label = block.match(/label:\s*'([^']+)'/)?.[1];
    const volume = Number(block.match(/volume:\s*([\d.]+)/)?.[1]);
    if (id) out.push({ id, label, volume });
  }
  return out;
}

function probe(file) {
  const json = JSON.parse(
    execFileSync('ffprobe', [
      '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file,
    ], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }),
  );
  const stream = json.streams.find((row) => row.codec_type === 'audio') ?? json.streams[0] ?? {};
  return {
    duration: Number(json.format?.duration ?? stream.duration ?? 0),
    sampleRate: Number(stream.sample_rate ?? 0),
    channels: Number(stream.channels ?? 0),
    codec: stream.codec_name ?? '',
    bitrate: Number(json.format?.bit_rate ?? 0),
    bytes: Number(json.format?.size ?? 0),
  };
}

function loudness(file) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-filter_complex',
    'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const stderr = String(result.stderr ?? '');
  const integrated = stderr.match(/I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/g)?.pop()?.match(/-?\d+(?:\.\d+)?/)?.[0];
  const peak = stderr.match(/Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/g)?.pop()?.match(/-?\d+(?:\.\d+)?/)?.[0];
  return {
    lufs: integrated === undefined ? null : Number(integrated),
    truePeakDb: peak === undefined ? null : Number(peak),
  };
}

function silences(file) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af',
    'silencedetect=noise=-50dB:d=0.15', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const stderr = String(result.stderr ?? '');
  const rows = [];
  const regex = /silence_(start|end):\s*(-?\d+(?:\.\d+)?)/g;
  let match;
  while ((match = regex.exec(stderr))) rows.push({ kind: match[1], at: Number(match[2]) });
  const first = rows.find((row) => row.kind === 'end' && row.at < 0.6);
  const tail = rows.filter((row) => row.kind === 'start').pop();
  return { headSilenceSeconds: first?.at ?? 0, tailSilenceAt: tail?.at ?? null };
}

/** Campioni PCM mono 48 kHz: primi/ultimi 50 ms e statistiche d'onda. */
function pcm(file) {
  const buffer = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '48000',
    '-f', 'f32le', '-'], { maxBuffer: 256 * 1024 * 1024 });
  const view = new Float32Array(buffer.buffer, buffer.byteOffset, Math.floor(buffer.byteLength / 4));
  const head = view.subarray(0, Math.min(view.length, 2400));
  const tail = view.subarray(Math.max(0, view.length - 2400));
  let peak = 0;
  let sum = 0;
  let crossings = 0;
  for (let i = 0; i < view.length; i += 1) {
    const value = Math.abs(view[i]);
    if (value > peak) peak = value;
    sum += view[i] * view[i];
    if (i > 0 && (view[i - 1] <= 0) !== (view[i] <= 0)) crossings += 1;
  }
  const rms = Math.sqrt(sum / Math.max(1, view.length));
  const headRms = Math.sqrt(head.reduce((total, value) => total + value * value, 0) / Math.max(1, head.length));
  const tailRms = Math.sqrt(tail.reduce((total, value) => total + value * value, 0) / Math.max(1, tail.length));
  const seam = Math.abs((view[view.length - 1] ?? 0) - (view[0] ?? 0));
  return {
    peakLinear: peak,
    peakDb: peak > 0 ? Math.round(20 * Math.log10(peak) * 10) / 10 : null,
    rmsDb: rms > 0 ? Math.round(20 * Math.log10(rms) * 10) / 10 : null,
    headRmsDb: headRms > 0 ? Math.round(20 * Math.log10(headRms) * 10) / 10 : null,
    tailRmsDb: tailRms > 0 ? Math.round(20 * Math.log10(tailRms) * 10) / 10 : null,
    seamJump: Math.round(seam * 1000) / 1000,
    zeroCrossings: crossings,
    seconds: Math.round((view.length / 48000) * 100) / 100,
  };
}

function runPool(items, worker, size = 4) {
  return new Promise((resolve) => {
    const results = new Array(items.length);
    let index = 0;
    let active = 0;
    const next = () => {
      if (index >= items.length && active === 0) return resolve(results);
      while (active < size && index < items.length) {
        const current = index;
        index += 1;
        active += 1;
        Promise.resolve()
          .then(() => worker(items[current], current))
          .then((value) => { results[current] = value; })
          .catch((error) => { results[current] = { errore: String(error?.message ?? error) }; })
          .finally(() => { active -= 1; next(); });
      }
    };
    next();
  });
}

const loopFiles = bedLoops();
const acts = actBeds();
const referenced = referencedAudioFiles();
for (const loop of loopFiles) referenced.add(loop.file);
for (const act of acts) referenced.add(act.file);

const files = walk(AUDIO);
const results = await runPool(files, async (file) => {
  const rel = relative(AUDIO, file).replaceAll('\\', '/');
  const isLoop = rel.startsWith('loop/');
  const row = { file: rel, bytes: statSync(file).size, ...probe(file) };
  row.loudness = loudness(file);
  row.silence = silences(file);
  row.pcm = pcm(file);
  if (isLoop) {
    row.loopSeam = {
      jump: row.pcm.seamJump,
      headRmsDb: row.pcm.headRmsDb,
      tailRmsDb: row.pcm.tailRmsDb,
      // Salto grande con entrambi i bordi in suono = possibile click.
      sospetto: row.pcm.seamJump > 0.25 && (row.pcm.headRmsDb ?? -99) > -30 && (row.pcm.tailRmsDb ?? -99) > -30,
    };
  }
  return row;
});

const byFile = new Map(results.map((row) => [row.file, row]));
const missing = [...referenced].filter((file) => !existsSync(join(AUDIO, file)));
const orphans = results
  .map((row) => row.file)
  .filter((file) => !referenced.has(file));

const loops = loopFiles.map((loop) => ({
  ...loop,
  esiste: byFile.has(loop.file),
  misura: byFile.get(loop.file) ?? null,
}));
const actRows = acts.map((act) => ({
  ...act,
  esiste: byFile.has(act.file),
  misura: byFile.get(act.file) ?? null,
}));

const levels = {
  loopFuoriTarget: results
    .filter((row) => row.file.startsWith('loop/'))
    .filter((row) => row.loudness.lufs !== null && Math.abs(row.loudness.lufs + 23) > 3)
    .map((row) => ({ file: row.file, lufs: row.loudness.lufs })),
  effettiFuoriTarget: results
    .filter((row) => !row.file.startsWith('loop/'))
    .filter((row) => row.loudness.lufs !== null && Math.abs(row.loudness.lufs + 16) > 3)
    .map((row) => ({ file: row.file, lufs: row.loudness.lufs })),
  clipProbabili: results
    .filter((row) => (row.pcm.peakDb ?? -99) > -0.2)
    .map((row) => ({ file: row.file, peakDb: row.pcm.peakDb })),
};

const report = {
  quando: new Date().toISOString(),
  conteggi: {
    fileMisurati: results.length,
    riferimenti: referenced.size,
    mancanti: missing.length,
    orfani: orphans.length,
    loop: loops.length,
    atti: actRows.length,
  },
  riferimentiMancanti: missing,
  orfani: orphans,
  loop: loops,
  atti: actRows,
  livelli: levels,
  eventi: audioEvents(),
  risultati: results,
  nonVerificabile: {
    musica: 'clip /media/music/*.m4a assenti in questo ambiente (0 file in data/media/music)',
    karaoke: 'questions/lyrics-bonus-it.json e clip karaoke assenti (solo example tracciato)',
  },
};

mkdirSync(join(ROOT, 'docs/test-autonomo/dati'), { recursive: true });
writeFileSync(OUT, JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  fileMisurati: results.length,
  mancanti: missing,
  orfani: orphans,
  loop: loops.map((row) => ({ file: row.file, esiste: row.esiste, lufs: row.misura?.loudness?.lufs, seam: row.misura?.loopSeam })),
  livelli: levels,
}, null, 2));
