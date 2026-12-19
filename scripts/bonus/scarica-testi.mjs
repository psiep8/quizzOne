#!/usr/bin/env node
/**
 * «Canta la canzone» — scarica i testi sincronizzati per le clip da 30 secondi.
 *
 * I testi delle canzoni sono protetti dal diritto d'autore e il repository è
 * pubblico: qui non si committa nulla. Lo script legge le canzoni scelte da un
 * file locale (`questions/bonus-scelte.json`, ignorato da git), chiede i testi
 * sincronizzati a LRCLIB (formato LRC, licenza aperta per i dati) e scrive solo
 * le righe che servono — quelle della clip più le due successive — in
 * `questions/lyrics-bonus-it.json`, anch'esso ignorato da git.
 *
 * Nel repository resta solo la struttura: id della canzone, indici di riga,
 * tempi. L'esempio tracciato `lyrics-bonus-it.example.json` ha testi finti.
 *
 * Regole (specifica §2.4):
 *   - niente testo nel repo, mai;
 *   - se il testo non c'è o non è sincronizzato, la canzone non entra;
 *   - la punta della clip deve contenere almeno 4 righe prima dello stop e 2
 *     dopo, e lo stop deve cadere a fine riga fra 5 e 25 secondi.
 *
 * Uso:
 *   node scripts/bonus/scarica-testi.mjs              # scarica e scrive il file locale
 *   node scripts/bonus/scarica-testi.mjs --check      # non scrive: controlla e stampa
 *   node scripts/bonus/scarica-testi.mjs --dal-banca  # crea bonus-scelte.json dalla
 *                                                     # banca se manca, poi scarica
 *   node scripts/bonus/scarica-testi.mjs --forza      # rigenera scelte e testi
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const questionsDir = join(rootDir, 'apps', 'backend', 'src', 'main', 'resources', 'questions');
const sceltePath = join(questionsDir, 'bonus-scelte.json');
const outputPath = join(questionsDir, 'lyrics-bonus-it.json');

const CLIP_MS = 30_000;
const STOP_MIN_MS = 10_000;
const STOP_MAX_MS = 20_000;
const STOP_TARGET_MS = 15_000;
const MIN_RIGHE_PRIMA = 4;
const MIN_RIGHE_DOPO = 2;

const args = new Set(process.argv.slice(2));
const checkOnly = args.has('--check');
const dalBanca = args.has('--dal-banca') || args.has('--forza');
const forza = args.has('--forza');
const bankPath = join(questionsDir, 'karaoke-bank.json');

/**
 * «Generabile ogni volta»: le canzoni le sceglie la banca, non una mano.
 *
 * <p>Tutte le canzoni della banca (non solo cinque) ricevono il testo: la
 * partita pesca le cinque manche con il seed, quindi ogni brano deve poter
 * entrare in scaletta. I punti li decide la posizione della manche, non il
 * file. Il file resta locale e ignorato.</p>
 */
function scelteDallaBanca() {
  const banca = JSON.parse(readFileSync(bankPath, 'utf8'));
  const canzoni = Array.isArray(banca.canzoni) ? banca.canzoni : [];
  const manche = canzoni.map((brano, index) => ({
    manche: index + 1,
    punti: 100 + Math.min(4, index) * 50,
    titolo: String(brano.titolo ?? '').trim(),
    artista: String(brano.artista ?? '').trim(),
    file: String(brano.file ?? '').trim(),
    offsetMs: Math.max(0, Number(brano.offsetMs) || 0),
  }));
  return { version: 2, nota: 'Generato da tutta la banca del karaoke (locale, ignorato da git).', manche };
}

const LRCLIB_GET = 'https://lrclib.net/api/get';
const LRCLIB_SEARCH = 'https://lrclib.net/api/search';

function fold(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Righe dell'LRC: [mm:ss.xx] testo. Le righe vuote diventano intervalli. */
function parseLrc(lrc) {
  const righe = [];
  let indice = 0;
  for (const raw of String(lrc ?? '').split(/\r?\n/)) {
    const match = raw.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
    if (!match) continue;
    const testo = match[3].trim();
    indice += 1;
    righe.push({
      indice,
      inizioMs: Math.round((Number(match[1]) * 60 + Number(match[2])) * 1000),
      testo,
    });
  }
  return righe;
}

/**
 * LRCLIB limita le richieste: con una raffica risponde 429. Si riprova con
 * attesa crescente (o `Retry-After`) invece di scartare la canzone.
 */
async function fetchJson(url, attempts = 5) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    } catch {
      // Rete caduta o server che non risponde: si riprova come per il 429.
      if (attempt === attempts) return null;
      await new Promise((done) => setTimeout(done, 1000 * attempt));
      continue;
    }
    if (response.ok) return response.json();
    if (response.status !== 429 && response.status < 500) return null;
    const retryAfter = Number(response.headers.get('retry-after'));
    const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 * attempt;
    await new Promise((done) => setTimeout(done, waitMs));
  }
  return null;
}

async function findByGet(titolo, artista) {
  const url = `${LRCLIB_GET}?artist_name=${encodeURIComponent(artista)}&track_name=${encodeURIComponent(titolo)}`;
  return fetchJson(url);
}

async function findBySearch(titolo, artista) {
  const rows = await fetchJson(`${LRCLIB_SEARCH}?q=${encodeURIComponent(`${titolo} ${artista}`)}`);
  return Array.isArray(rows) ? rows : [];
}

/** Il testo sincronizzato della canzone, o null se non c'è. */
async function lyricsFor(titolo, artista) {
  const direct = await findByGet(titolo, artista).catch(() => null);
  // La ricerca parte anche quando `get` trova una versione senza tempi: quella
  // riga non basta al karaoke, ma un'altra versione dello stesso brano può averli.
  const candidates = direct?.syncedLyrics ? [direct] : await findBySearch(titolo, artista).catch(() => []);
  const exact = candidates.find((row) => fold(row.artistName) === fold(artista))
    ?? candidates.find((row) => fold(row.artistName).includes(fold(artista)))
    ?? null;
  if (!exact || !exact.syncedLyrics) return null;
  return {
    righe: parseLrc(exact.syncedLyrics),
    durataMs: Math.round(Number(exact.duration) * 1000),
    album: exact.albumName ?? '',
    parolaSync: exact.hasWordSync === true,
  };
}

/**
 * Righe della clip: si portano i tempi del brano sul tempo della clip togliendo
 * l'offset. `offsetMs` è dove comincia la clip dentro il brano e va tarato a
 * mano per ogni canzone (le anteprime iTunes partono a metà brano).
 */
function clipLines(righe, offsetMs) {
  return righe
    .map((riga) => ({ indice: riga.indice, inizioMs: riga.inizioMs - offsetMs, testo: riga.testo }))
    .filter((riga) => riga.inizioMs >= 0 && riga.inizioMs < CLIP_MS && riga.testo.length > 0);
}

/** Lo stop cade a fine riga, il più vicino possibile alla metà della clip (15 s). */
function chooseStop(lines, wantedIndex) {
  const wanted = lines.findIndex((riga) => riga.indice === wantedIndex);
  if (wantedIndex && wanted >= 0 && wanted >= MIN_RIGHE_PRIMA - 1 && wanted <= lines.length - 1 - MIN_RIGHE_DOPO) {
    const next = lines[wanted + 1];
    const at = (next ? next.inizioMs : CLIP_MS) - 120;
    if (at >= 5000) return { riga: lines[wanted], tempoMs: at };
  }
  const candidates = [];
  for (let index = MIN_RIGHE_PRIMA - 1; index <= lines.length - 1 - MIN_RIGHE_DOPO; index++) {
    const next = lines[index + 1];
    if (!next) continue;
    const at = next.inizioMs - 120;
    if (at < 5000) continue;
    candidates.push({ riga: lines[index], tempoMs: at, distanza: Math.abs(at - STOP_TARGET_MS) });
  }
  if (!candidates.length) return null;
  const inRange = candidates.filter(({ tempoMs }) => tempoMs >= STOP_MIN_MS && tempoMs <= STOP_MAX_MS);
  const pool = inRange.length ? inRange : candidates;
  return pool.reduce((best, candidate) => (candidate.distanza < best.distanza ? candidate : best));
}

async function main() {
  if (dalBanca && (forza || !existsSync(sceltePath))) {
    const scelte = scelteDallaBanca();
    if (!scelte.manche.length) {
      console.error('La banca non ha canzoni con una manca: niente da scegliere.');
      process.exitCode = 1;
      return;
    }
    writeFileSync(sceltePath, `${JSON.stringify(scelte, null, 2)}\n`, 'utf8');
    console.log(`Scelte create dalla banca: ${scelte.manche.length} manche in ${sceltePath}`);
  }
  if (!existsSync(sceltePath)) {
    console.error(`Manca ${sceltePath}: è il file locale con le canzoni scelte (ignorato da git).`);
    console.error('Copia la struttura da lyrics-bonus-it.example.json e metti i brani veri.');
    process.exitCode = 1;
    return;
  }
  const scelte = JSON.parse(readFileSync(sceltePath, 'utf8'));
  const manche = Array.isArray(scelte.manche) ? scelte.manche : [];
  if (manche.length === 0) {
    console.error('Nessuna manche in bonus-scelte.json.');
    process.exitCode = 1;
    return;
  }

  const output = { version: 1, generatoDa: 'scripts/bonus/scarica-testi.mjs', fonte: 'LRCLIB (LRC)', manche: [] };
  const problemi = [];
  let msPeggiore = 0;

  for (const voce of manche) {
    const titolo = String(voce.titolo ?? '').trim();
    const artista = String(voce.artista ?? '').trim();
    const offsetMs = Math.max(0, Number(voce.offsetMs) || 0);
    const label = `manche ${voce.manche ?? '?'} — ${artista} «${titolo}»`;

    if (!titolo || !artista) {
      problemi.push(`${label}: titolo o artista mancante`);
      console.log(`✗ ${label}: titolo o artista mancante`);
      continue;
    }

    const lyrics = await lyricsFor(titolo, artista);
    if (!lyrics) {
      problemi.push(`${label}: testo sincronizzato assente in LRCLIB`);
      console.log(`✗ ${label}: nessun testo sincronizzato → la canzone non entra`);
      continue;
    }

    const lines = clipLines(lyrics.righe, offsetMs);
    if (lines.length < MIN_RIGHE_PRIMA + MIN_RIGHE_DOPO + 1) {
      problemi.push(`${label}: solo ${lines.length} righe nella clip`);
      console.log(`✗ ${label}: solo ${lines.length} righe nella clip`);
      continue;
    }

    const stop = chooseStop(lines, Number(voce.rigaStop) || null);
    if (!stop) {
      problemi.push(`${label}: nessuna riga dove fermare la clip fra ${STOP_MIN_MS / 1000} e ${STOP_MAX_MS / 1000} s`);
      console.log(`✗ ${label}: nessuna riga valida per lo stop`);
      continue;
    }

    const stopIndex = lines.findIndex((riga) => riga.indice === stop.riga.indice);
    const before = lines.slice(0, stopIndex + 1);
    const successive = lines.slice(stopIndex + 1, stopIndex + 1 + Number(voce.righeSuccessive ?? MIN_RIGHE_DOPO));

    // Scarto dello stop dal battito della riga: lo stop deve essere a fine
    // riga, quindi il tempo utile è la distanza dalla riga successiva.
    const next = lines[stopIndex + 1];
    const finestraMs = next ? next.inizioMs - stop.riga.inizioMs : CLIP_MS - stop.riga.inizioMs;
    msPeggiore = Math.max(msPeggiore, finestraMs);

    output.manche.push({
      manche: Number(voce.manche) || 0,
      punti: Number(voce.punti) || 0,
      titolo,
      artista,
      file: String(voce.file ?? ''),
      offsetMs,
      righe: lines.map((riga) => ({ indice: riga.indice, inizioMs: riga.inizioMs, testo: riga.testo })),
      stop: { indice: stop.riga.indice, tempoMs: stop.tempoMs },
      righeCorrette: successive.map((riga) => ({ indice: riga.indice, testo: riga.testo })),
    });

    console.log(
      `✓ ${label}: ${lines.length} righe nella clip, ${before.length} prima dello stop, `
      + `${successive.length} da cantare, stop a ${(stop.tempoMs / 1000).toFixed(2)} s `
      + `(finestra ${finestraMs} ms, ${lyrics.parolaSync ? 'sync a parola' : 'sync a riga'})`,
    );
    await new Promise((done) => setTimeout(done, 400));
  }

  console.log(`\nScarto massimo fra due righe: ${msPeggiore} ms (l'LRC è al centesimo: 10 ms).`);
  if (problemi.length) {
    console.log(`\n${problemi.length} problemi:`);
    for (const problema of problemi) console.log(`  - ${problema}`);
  }

  if (checkOnly) return;
  if (!output.manche.length) {
    console.error('Nessuna manche valida: il file locale non viene scritto.');
    process.exitCode = 1;
    return;
  }
  if (resolve(outputPath).endsWith('.example.json')) {
    console.error('Il file d’uscita non può essere quello di esempio.');
    process.exitCode = 1;
    return;
  }
  writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(`\nScritto ${outputPath} (locale, ignorato da git).`);
  if (problemi.length) process.exitCode = 1;
}

await main();
