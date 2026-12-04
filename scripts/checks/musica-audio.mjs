#!/usr/bin/env node
/**
 * Musica: nessun brano della banca resta senza audio.
 *
 * La banca versionata (`music-themes.json`) cita `/media/music/...`, ma i file
 * `.m4a` non sono versionati: in un clone pulito non esistono. Per questo il
 * controllo, senza argomenti, **avvisa** (elenca i brani senza file ed esce 0),
 * mentre con `--require` **fallisce** (esce 1): è la modalità della serata,
 * quando un brano muto in scaletta non deve arrivare in TV.
 *
 * La cartella statica si sovrascrive con `QUIZZONE_STATIC_DIR` e la banca con
 * `QUIZZONE_MUSIC_BANK`, così le prove lavorano su una banca finta.
 *
 * Uso: node scripts/checks/musica-audio.mjs [--require]
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const DEFAULT_STATIC = 'apps/backend/src/main/resources/static';
export const DEFAULT_BANK = 'apps/backend/src/main/resources/questions/music-themes.json';

/** I brani della banca a cui manca il file audio, con il percorso cercato. */
export function missingAudioFiles(bank, staticDir = resolve(ROOT, DEFAULT_STATIC)) {
  const tracks = Array.isArray(bank?.tracks) ? bank.tracks : [];
  const missing = [];
  for (const track of tracks) {
    const file = String(track?.file ?? '').trim();
    const label = `${String(track?.artist ?? '').trim()} — ${String(track?.title ?? '').trim()}`;
    if (!file) {
      missing.push({ track: label, file: '(assente)' });
      continue;
    }
    const path = resolve(staticDir, file.replace(/^\//, ''));
    if (!existsSync(path)) missing.push({ track: label, file });
  }
  return missing;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const requireAudio = process.argv.slice(2).includes('--require');
  const bankPath = process.env.QUIZZONE_MUSIC_BANK
    ? resolve(ROOT, process.env.QUIZZONE_MUSIC_BANK)
    : resolve(ROOT, DEFAULT_BANK);
  const staticDir = process.env.QUIZZONE_STATIC_DIR
    ? resolve(ROOT, process.env.QUIZZONE_STATIC_DIR)
    : resolve(ROOT, DEFAULT_STATIC);

  const bank = JSON.parse(readFileSync(bankPath, 'utf8'));
  const missing = missingAudioFiles(bank, staticDir);
  const total = Array.isArray(bank.tracks) ? bank.tracks.length : 0;

  if (missing.length === 0) {
    console.log(`MUSICA-AUDIO — ok: ${total} brani con il file audio (${relative(ROOT, staticDir)})`);
  } else if (requireAudio) {
    console.error(`MUSICA-AUDIO — ${missing.length} brani senza audio su ${total}:`);
    for (const row of missing.slice(0, 40)) console.error(`- ${row.track} (${row.file})`);
    if (missing.length > 40) console.error(`…e altri ${missing.length - 40}.`);
    process.exit(1);
  } else {
    console.log(
      `MUSICA-AUDIO — avviso: ${missing.length} brani su ${total} senza file audio ` +
        `(${relative(ROOT, staticDir)}); in serata usa --require.`,
    );
  }
}
