#!/usr/bin/env node
/**
 * Genera questions/music-themes.json dai tag curati di scripts/banche/musica-catalogo.json.
 *
 * Non si scrive a mano sull'indice media (media-it.json è generato da
 * generate_media.py): qui si uniscono i tag al file locale già scaricato.
 *
 * Regole:
 *  - theme è una sola famiglia per brano (Italiano, Rock, Dance & disco, Pop,
 *    Latino & tormentoni, Rap & trap, Colonne sonore, Pubblicità);
 *  - era si deriva dall'anno REALE di uscita del brano, non dall'anno del film
 *    o dello spot: '70-80 = 1970-1989, '90-2000 = 1990-2009, 2010-oggi = 2010+;
 *    i brani anteriori al 1970 restano raggiungibili solo dalle famiglie (era null);
 *  - i temi d'epoca pescano solo dai sei temi musicali (mai Pubblicità o
 *    Colonne sonore, che restano nei loro round dedicati).
 *  - decade è l'anno d'inizio del decennio reale.
 *  - work/workKind vivono nel catalogo (fonte) e, dove mancano, si conservano
 *    dal file già prodotto: una rigenerazione non deve mai perdere la soluzione
 *    di un tema (T-5). Se l'opera manca in tutti e due i posti, lo script
 *    FALLISCE invece di produrre un brano senza domanda.
 *
 * Il generatore FALLISCE se un brano non ha tema o anno, se uno dei 10 temi
 * non regge 5 brani con il mix 2 hit + 2 medi + 1 difficile e artisti
 * distinti, o se una soluzione del tema non è completa.
 *
 * Per le prove su una banca finta si sovrascrivono i percorsi con
 * `QUIZZONE_MUSIC_CATALOG`, `QUIZZONE_MUSIC_MEDIA` e `QUIZZONE_MUSIC_OUT`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const resolvePath = (fromEnv, fallback) =>
  process.env[fromEnv] ? path.resolve(ROOT, process.env[fromEnv]) : path.join(ROOT, fallback);
const CATALOG_PATH = resolvePath('QUIZZONE_MUSIC_CATALOG', 'scripts/banche/musica-catalogo.json');
const MEDIA_PATH = resolvePath('QUIZZONE_MUSIC_MEDIA', 'apps/backend/src/main/resources/questions/media-it.json');
const OUT_PATH = resolvePath('QUIZZONE_MUSIC_OUT', 'apps/backend/src/main/resources/questions/music-themes.json');

const ERA_THEMES = ["Anni '70-'80", "Anni '90-2000", 'Anni 2010-oggi'];
const FAMILY_THEMES = [
  'Italiano',
  'Rock',
  'Dance & disco',
  'Pop',
  'Latino & tormentoni',
  'Rap & trap',
  'Colonne sonore',
  'Pubblicità',
];
const THEMES = [...ERA_THEMES, ...FAMILY_THEMES];
const DIFFICULTIES = ['hit', 'medium', 'hard'];
/** I temi musicali che alimentano anche i tre temi d'epoca. */
const MUSICAL_FAMILY_THEMES = [
  'Italiano',
  'Rock',
  'Dance & disco',
  'Pop',
  'Latino & tormentoni',
  'Rap & trap',
];

/**
 * Campi che non si generano dai tag: la loro fonte è il catalogo e, se lì non
 * ci sono, il file già prodotto. Toglierli è la regressione che ha cancellato
 * le opere del tema «Colonne sonore» (M-1).
 */
const SOLUTION_FIELDS = ['work', 'workKind', 'campaign'];
/** Quali soluzioni appartiene a quale tema: fuori dal tema sono un errore. */
const SOLUTIONS_BY_THEME = {
  'Colonne sonore': ['work', 'workKind'],
  'Pubblicità': ['campaign'],
};
/** F-2: la finestra degli spot. Una campagna fuori da qui non entra in banca. */
const CAMPAIGN_YEARS = { from: 2006, to: 2026 };

const normalize = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Chiave dello stesso brano fra catalogo e file prodotto. */
const trackKey = (title, artist) => `${normalize(title)}|${normalize(artist)}`;

function eraFor(year) {
  if (year >= 2010) return 'Anni 2010-oggi';
  if (year >= 1990) return "Anni '90-2000";
  if (year >= 1970) return "Anni '70-'80";
  return null;
}

function decadeFor(year) {
  return Math.floor(year / 10) * 10;
}

function loadJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Soluzioni già scritte nel file prodotto, per non perderle alla rigenerazione. */
function loadWrittenSolutions(file) {
  if (!fs.existsSync(file)) return new Map();
  const bank = loadJson(file);
  const written = new Map();
  for (const track of Array.isArray(bank.tracks) ? bank.tracks : []) {
    const solution = {};
    for (const field of SOLUTION_FIELDS) {
      if (track[field] !== undefined) solution[field] = track[field];
    }
    if (Object.keys(solution).length > 0) {
      written.set(trackKey(track.title, track.artist), solution);
    }
  }
  return written;
}

/**
 * Tutti i brani già prodotti, non solo le soluzioni. Servono da ripiego quando
 * `media-it.json` è incompleto (in questo clone contiene solo 24 brani su 386):
 * una rigenerazione non deve perdere file, copertina o brani già in banca.
 */
function loadPreviousTracks(file) {
  if (!fs.existsSync(file)) return new Map();
  const bank = loadJson(file);
  const tracks = new Map();
  for (const track of Array.isArray(bank.tracks) ? bank.tracks : []) {
    if (!track?.title || !track?.artist) continue;
    tracks.set(trackKey(track.title, track.artist), track);
  }
  return tracks;
}

function matchMedia(entry, music) {
  const title = normalize(entry.title);
  const artist = normalize(entry.artist);
  const sameTitle = (item) => normalize(item.title) === title;
  const artistMatches = (item) => {
    const candidate = normalize(item.artist);
    if (!artist || !candidate) return false;
    return artist.includes(candidate) || candidate.includes(artist);
  };
  const exact = music.find((item) => sameTitle(item) && artistMatches(item));
  if (exact) return exact;
  const loose = music.find(
    (item) =>
      (normalize(item.title).includes(title) || title.includes(normalize(item.title))) &&
      artistMatches(item),
  );
  return loose ?? null;
}

/** 2 hit + 2 medium + 1 hard, tutti di artisti diversi. */
function canField(pool) {
  const byDifficulty = (level) => pool.filter((track) => track.difficulty === level);
  const hits = byDifficulty('hit');
  const mediums = byDifficulty('medium');
  const hards = byDifficulty('hard');
  if (hits.length < 2 || mediums.length < 2 || hards.length < 1) return false;

  for (let h1 = 0; h1 < hits.length; h1++) {
    for (let h2 = h1 + 1; h2 < hits.length; h2++) {
      if (normalize(hits[h1].artist) === normalize(hits[h2].artist)) continue;
      for (let m1 = 0; m1 < mediums.length; m1++) {
        for (let m2 = 0; m2 < mediums.length; m2++) {
          if (m1 === m2) continue;
          const used = new Set([hits[h1].artist, hits[h2].artist, mediums[m1].artist, mediums[m2].artist].map(normalize));
          if (used.size < 4) continue;
          const hard = hards.find((track) => !used.has(normalize(track.artist)));
          if (hard) return true;
        }
      }
    }
  }
  return false;
}

function fail(message) {
  console.error(`ERRORE: ${message}`);
  process.exit(1);
}

/** Mescola le soluzioni del catalogo con quelle già scritte, senza perdere. */
function solutionsFor(entry, written, theme) {
  const allowed = SOLUTIONS_BY_THEME[theme] ?? [];
  const fromCatalog = {};
  for (const field of SOLUTION_FIELDS) {
    if (entry[field] !== undefined) {
      if (!allowed.includes(field)) {
        fail(`soluzione «${field}» fuori dal tema «${theme}»: ${entry.artist} - ${entry.title}`);
      }
      fromCatalog[field] = entry[field];
    }
  }
  const fromWritten = written.get(trackKey(entry.title, entry.artist)) ?? {};
  const merged = {};
  for (const field of allowed) {
    const value = fromCatalog[field] ?? fromWritten[field];
    if (value !== undefined) merged[field] = value;
  }
  // Una soluzione del file prodotto ma non ammessa dal tema si scarta: il tema
  // può essere cambiato nel catalogo.
  return merged;
}

/** Una soluzione è completa quando ci sono tutti i campi del tema. */
function solutionComplete(theme, track) {
  return (SOLUTIONS_BY_THEME[theme] ?? []).every((field) => track[field] !== undefined);
}

const catalog = loadJson(CATALOG_PATH);
const media = loadJson(MEDIA_PATH);
const previousTracks = loadPreviousTracks(OUT_PATH);
// Prima i brani già prodotti (file e copertina restano quelli), poi l'indice
// media per i brani nuovi o mancanti nel file prodotto.
const music = [
  ...previousTracks.values().map((track) => ({
    title: track.title,
    artist: track.artist,
    file: track.file,
    albumCover: track.albumCover,
  })),
  ...(media.music ?? []),
];
const written = loadWrittenSolutions(OUT_PATH);

if (!Array.isArray(catalog.tracks) || catalog.tracks.length === 0) {
  fail('catalogo Musica vuoto');
}

// Un brano già in banca che sparisce dal catalogo sarebbe una perdita silenziosa
// alla rigenerazione: meglio fermarsi e segnalarlo.
const catalogKeys = new Set(catalog.tracks.map((entry) => trackKey(entry.title, entry.artist)));
for (const [key, track] of previousTracks) {
  if (!catalogKeys.has(key)) {
    fail(`brano del file prodotto sparito dal catalogo: ${track.artist} - ${track.title}`);
  }
}

const tracks = [];
const unmatched = [];
const seenFiles = new Set();

for (const entry of catalog.tracks) {
  const theme = String(entry.theme ?? '').trim();
  if (!theme) fail(`brano senza tema: ${entry.artist} - ${entry.title}`);
  if (!FAMILY_THEMES.includes(theme)) fail(`tema sconosciuto o non di famiglia "${theme}" per ${entry.artist} - ${entry.title}`);
  const year = Number(entry.year);
  if (!Number.isInteger(year) || year < 1900) {
    fail(`brano senza anno valido: ${entry.artist} - ${entry.title}`);
  }
  const difficulty = String(entry.difficulty ?? '').trim();
  if (!DIFFICULTIES.includes(difficulty)) {
    fail(`difficoltà non valida per ${entry.artist} - ${entry.title}: ${entry.difficulty}`);
  }
  const solutions = solutionsFor(entry, written, theme);
  if (theme === 'Pubblicità') {
    const match = /(\d{4})\s*\)\s*$/.exec(String(solutions.campaign ?? ''));
    const campaignYear = match ? Number(match[1]) : NaN;
    if (!Number.isInteger(campaignYear)
      || campaignYear < CAMPAIGN_YEARS.from || campaignYear > CAMPAIGN_YEARS.to) {
      fail(`campagna senza anno ${CAMPAIGN_YEARS.from}-${CAMPAIGN_YEARS.to}: ${entry.artist} - ${entry.title}`);
    }
  }

  const item = matchMedia(entry, music);
  if (!item || !item.file) {
    unmatched.push(`${entry.artist} - ${entry.title}`);
    continue;
  }
  if (seenFiles.has(item.file)) {
    fail(`file duplicato nel catalogo: ${item.file}`);
  }
  seenFiles.add(item.file);

  const previousTrack = previousTracks.get(trackKey(entry.title, entry.artist));
  const albumCover = String(item.albumCover ?? previousTrack?.albumCover ?? '').trim();
  const startAt = previousTrack?.startAt ?? entry.startAt;
  const track = {
    file: item.file,
    title: entry.title,
    artist: entry.artist,
    year,
    decade: decadeFor(year),
    era: eraFor(year),
    theme,
    difficulty,
    ...solutions,
  };
  if (albumCover) track.albumCover = albumCover;
  if (startAt !== undefined) track.startAt = startAt;
  tracks.push(track);
}

if (unmatched.length > 0) {
  console.warn(`⚠️  ${unmatched.length} brani del catalogo senza anteprima locale (scartati):`);
  for (const row of unmatched) console.warn(`   - ${row}`);
}

for (const track of tracks) {
  const expected = eraFor(track.year);
  if (expected && track.era !== expected) {
    fail(`era incoerente per ${track.artist} - ${track.title}: ${track.era} invece di ${expected}`);
  }
  if (!expected && track.era) {
    fail(`era su brano fuori dalle tre ere: ${track.artist} - ${track.title}`);
  }
}

for (const theme of THEMES) {
  const allowed = SOLUTIONS_BY_THEME[theme] ?? [];
  const pool = tracks.filter((track) => (ERA_THEMES.includes(theme)
    ? track.era === theme && MUSICAL_FAMILY_THEMES.includes(track.theme)
    : track.theme === theme));
  if (pool.length < 5) fail(`tema "${theme}": ${pool.length} brani, servono almeno 5`);
  if (!canField(pool)) {
    fail(`tema "${theme}": non regge il mix 2 hit + 2 medi + 1 difficile con artisti distinti`);
  }
  if (allowed.length > 0) {
    const incomplete = pool.filter((track) => !solutionComplete(theme, track));
    if (incomplete.length > 0) {
      fail(
        `tema "${theme}": ${incomplete.length} brani senza ${allowed.join('/')} ` +
          `(${incomplete.map((track) => track.title).join(', ')})`,
      );
    }
  }
}

tracks.sort((a, b) => a.theme.localeCompare(b.theme) || a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title));

/**
 * `generatedAt` cambia solo quando cambiano i brani: se la rigenerazione dà
 * gli stessi brani il file resta identico byte per byte (M-1), altrimenti ogni
 * giro sporcherebbe la storia di git con una data nuova.
 */
let previous = null;
if (fs.existsSync(OUT_PATH)) {
  try {
    previous = loadJson(OUT_PATH);
  } catch {
    previous = null;
  }
}
const unchanged = previous !== null && JSON.stringify(previous.tracks) === JSON.stringify(tracks);

const out = {
  version: 1,
  generatedAt: unchanged ? previous.generatedAt : new Date().toISOString().slice(0, 19),
  source: 'scripts/banche/tagga-musica.mjs',
  themes: THEMES,
  eraThemes: ERA_THEMES,
  familyThemes: FAMILY_THEMES,
  tracks,
};

const next = `${JSON.stringify(out, null, 2)}\n`;
const original = fs.existsSync(OUT_PATH) ? fs.readFileSync(OUT_PATH, 'utf8') : null;
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
if (next !== original) fs.writeFileSync(OUT_PATH, next, 'utf8');

const counts = Object.fromEntries(
  THEMES.map((theme) => [
    theme,
    tracks.filter((track) => (ERA_THEMES.includes(theme)
      ? track.era === theme && MUSICAL_FAMILY_THEMES.includes(track.theme)
      : track.theme === theme)).length,
  ]),
);

console.log(`music-themes.json: ${tracks.length} brani, ${THEMES.length} temi`);
console.table(counts);
console.log(`scritto in ${path.relative(ROOT, OUT_PATH)}`);
