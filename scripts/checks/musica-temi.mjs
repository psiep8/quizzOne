/**
 * C / PP-05 — la Musica misurata, non raccontata.
 *
 * <p>La banca ha i brani delle otto famiglie (3 per epoca + 8 famiglie). Questo script
 * risponde a tre domande che il registro non aveva:</p>
 * <ol>
 *   <li>quanti round completi (2 hit + 2 medi + 1 difficile, artisti distinti)
 *       regge ogni tema <b>senza ripetere un brano</b>;</li>
 *   <li>quante serate di fila regge, cioè quanti «difficili» ha a disposizione
 *       (una serata usa un tema una volta sola);</li>
 *   <li>una simulazione di serate e di 1000 estrazioni per tema in cui nessun
 *       brano è fuori regola: i temi d'epoca pescano solo dai sei temi musicali,
 *       mai da Pubblicità o Colonne sonore.</li>
 * </ol>
 *
 * <p>Regole: un solo tema di famiglia per brano; `era = f(year)` con
 * 1970–1989 → «Anni '70-'80», 1990–2009 → «Anni '90-2000», 2010+ →
 * «Anni 2010-oggi». I brani anteriori al 1970 restano senza era (fuori dalle
 * tre epoche per scelta) e sono raggiungibili solo dalle famiglie. I minimi per
 * tema e per era sono in `scripts/banche/musica-conteggi.json`.</p>
 *
 * Uso: `node scripts/checks/musica-temi.mjs [--draws=N]`.
 */

import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const BANK_PATH = 'apps/backend/src/main/resources/questions/music-themes.json';
export const COUNTS_PATH = 'scripts/banche/musica-conteggi.json';
export const MIX = ['hit', 'hit', 'medium', 'medium', 'hard'];
export const ERA_THEMES = ["Anni '70-'80", "Anni '90-2000", 'Anni 2010-oggi'];
export const FAMILY_THEMES = [
  'Colonne sonore',
  'Dance & disco',
  'Italiano',
  'Latino & tormentoni',
  'Pop',
  'Pubblicità',
  'Rap & trap',
  'Rock',
];
/** I sei temi musicali da cui pescano anche i temi d'epoca. */
export const MUSICAL_FAMILY_THEMES = [
  'Italiano',
  'Rock',
  'Dance & disco',
  'Pop',
  'Latino & tormentoni',
  'Rap & trap',
];

/** Normalizzazione uguale a quella del server (`QuestionHistoryService.normalize`). */
export function norm(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Chiave del brano: artista + titolo, come `songKey` del servizio. */
export function songKey(track) {
  return `${norm(track.artist)}|${norm(track.title)}`;
}

/** Era derivata dall'anno di uscita del brano (non dal film o dallo spot). */
export function eraFor(year) {
  const value = Number(year);
  if (!Number.isFinite(value)) return null;
  if (value >= 2010) return 'Anni 2010-oggi';
  if (value >= 1990) return "Anni '90-2000";
  if (value >= 1970) return "Anni '70-'80";
  return null;
}

export function loadBank(root = ROOT) {
  return JSON.parse(readFileSync(resolve(root, BANK_PATH), 'utf8'));
}

export function loadMinima(root = ROOT) {
  const path = resolve(root, COUNTS_PATH);
  if (!existsSync(path)) return { minimi: {}, minimiEra: {} };
  const counts = JSON.parse(readFileSync(path, 'utf8'));
  return {
    minimi: counts.minimi ?? {},
    minimiEra: counts.minimiEra ?? {},
  };
}

/**
 * Gli undici pool veri: i tre temi d'epoca filtrano per `era` e prendono solo
 * i sei temi musicali; gli altri per `theme`.
 */
export function themePools(bank) {
  const pools = new Map();
  for (const theme of ERA_THEMES) {
    pools.set(
      theme,
      bank.tracks.filter((track) => track.era === theme && MUSICAL_FAMILY_THEMES.includes(track.theme)),
    );
  }
  for (const theme of FAMILY_THEMES) {
    pools.set(theme, bank.tracks.filter((track) => track.theme === theme));
  }
  return pools;
}

/** Statistiche di un tema: bande, artisti, brani per artista. */
export function themeStats(pool) {
  const byBand = { hit: [], medium: [], hard: [] };
  for (const track of pool) {
    (byBand[track.difficulty] ??= []).push(track);
  }
  const perArtist = new Map();
  for (const track of pool) {
    const artist = norm(track.artist);
    perArtist.set(artist, (perArtist.get(artist) ?? 0) + 1);
  }
  const hardest = Math.max(0, ...perArtist.values());
  // Round completi senza riusare un brano: limite delle bande.
  const capacity = Math.min(
    Math.floor(byBand.hit.length / 2),
    Math.floor(byBand.medium.length / 2),
    byBand.hard.length,
  );
  return {
    total: pool.length,
    hit: byBand.hit.length,
    medium: byBand.medium.length,
    hard: byBand.hard.length,
    maxPerArtist: hardest,
    artists: perArtist.size,
    capacity,
  };
}

/** RNG deterministico, per una simulazione ripetibile. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, random) {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

/**
 * Un round: 2 hit + 2 medi + 1 difficile, cinque artisti diversi e — dove il
 * tema ha una soluzione (opera o campagna) — cinque soluzioni diverse, brani
 * non ancora usati nella serata. Se il tema non basta accetta il riuso (come
 * il servizio) e lo segnala.
 */
export function pickRound(pool, usedSongs, random) {
  const picked = [];
  const artists = new Set();
  const solutions = new Set();
  const solutionOf = (track) => norm(track.campaign ?? track.work ?? '');
  let reused = 0;

  for (const band of MIX) {
    const candidates = shuffle(
      pool.filter((track) => track.difficulty === band),
      random,
    );
    const fresh = candidates.find(
      (track) => !usedSongs.has(songKey(track))
        && !artists.has(norm(track.artist))
        && !(solutionOf(track) && solutions.has(solutionOf(track))),
    );
    const fallback = candidates.find((track) => !artists.has(norm(track.artist))
      && !(solutionOf(track) && solutions.has(solutionOf(track)))) ?? candidates[0];
    const chosen = fresh ?? fallback;
    if (!chosen) return null;
    if (!fresh) reused += 1;
    picked.push(chosen);
    artists.add(norm(chosen.artist));
    if (solutionOf(chosen)) solutions.add(solutionOf(chosen));
    usedSongs.add(songKey(chosen));
  }

  return { songs: picked, reused };
}

function allowedInTheme(theme, track) {
  if (ERA_THEMES.includes(theme)) {
    return track.era === theme && MUSICAL_FAMILY_THEMES.includes(track.theme);
  }
  return track.theme === theme;
}

/**
 * Simula `evenings` serate: ogni serata pesca `rounds` temi diversi dai dieci,
 * un round per tema. Restituisce i round e le violazioni trovate.
 */
export function simulateEvenings(bank, { evenings = 3, rounds = 4, seed = 2026 } = {}) {
  const pools = themePools(bank);
  const themes = [...pools.keys()];
  const random = seeded(seed);
  const report = [];

  for (let evening = 1; evening <= evenings; evening += 1) {
    const drawn = shuffle(themes, random).slice(0, rounds);
    const usedSongs = new Set();
    const errors = [];
    const picks = [];

    for (const theme of drawn) {
      const round = pickRound(pools.get(theme), usedSongs, random);
      if (!round) {
        errors.push(`${theme}: round impossibile`);
        continue;
      }
      for (const track of round.songs) {
        if (!allowedInTheme(theme, track)) {
          errors.push(`${theme}: brano fuori regola (${track.artist} — ${track.title})`);
        }
      }
      const artists = round.songs.map((track) => norm(track.artist));
      if (new Set(artists).size !== 5) {
        errors.push(`${theme}: artisti doppi nel round`);
      }
      if (round.reused > 0) {
        errors.push(`${theme}: ${round.reused} brani riusati nella serata`);
      }
      picks.push({ theme, songs: round.songs.map((track) => `${track.artist} — ${track.title}`) });
    }

    if (new Set(drawn).size !== drawn.length) {
      errors.push('tema ripetuto nella serata');
    }

    report.push({ evening, themes: drawn, picks, errors });
  }

  return report;
}

/** Quante serate di fila lo stesso tema regge senza ripetere un difficile. */
export function eveningsPerTheme(stats) {
  return stats.hard;
}

/**
 * 1000 estrazioni (o quante chieste) per ognuno degli undici temi. Ogni round
 * viene ricontrollato contro la regola del tema: i temi d'epoca non devono mai
 * pescare Pubblicità/Colonne sonore né un'era diversa da quella del round.
 */
export function simulateThemeDraws(bank, { draws = 1000, seed = 2026 } = {}) {
  const pools = themePools(bank);
  const themes = [...pools.keys()];
  const random = seeded(seed);
  const errors = [];
  let checked = 0;

  for (const theme of themes) {
    const pool = pools.get(theme);
    for (let draw = 1; draw <= draws; draw += 1) {
      const usedSongs = new Set();
      const round = pickRound(pool, usedSongs, random);
      if (!round) {
        errors.push(`${theme}: estrazione ${draw} senza round`);
        break;
      }
      checked += 1;
      for (const track of round.songs) {
        if (!allowedInTheme(theme, track)) {
          errors.push(`${theme}: estrazione ${draw} con brano fuori regola (${track.artist} — ${track.title})`);
        }
        if (!FAMILY_THEMES.includes(track.theme)) {
          errors.push(`${theme}: estrazione ${draw} con tema non di famiglia (${track.theme})`);
        }
        if (track.year >= 1970 && !track.era) {
          errors.push(`${theme}: estrazione ${draw} con brano senza era (${track.title})`);
        }
        if (ERA_THEMES.includes(track.era) && track.era !== eraFor(track.year)) {
          errors.push(`${theme}: estrazione ${draw} con era incoerente (${track.title})`);
        }
      }
      if (errors.length > 100) break;
    }
    if (errors.length > 100) break;
  }

  return { draws, themes: themes.length, checked, errors };
}

/**
 * Controllo completo della banca: tema/era coerenti, nessun brano senza
 * tema/era (salvo i pre-1970 fuori dalle tre ere), nessun doppione, pool
 * d'epoca solo musicali, mix e minimi per tema/era, estrazioni simulate.
 */
export function auditMusicBank(bank, {
  draws = 1000,
  seed = 2026,
  minima = null,
} = {}) {
  const problems = [];
  const tracks = Array.isArray(bank?.tracks) ? bank.tracks : [];
  const limits = minima ?? loadMinima();
  if (!tracks.length) problems.push('banca Musica vuota');
  if (!Array.isArray(bank?.themes) || bank.themes.length !== ERA_THEMES.length + FAMILY_THEMES.length) {
    problems.push('temi dichiarati mancanti o in numero diverso da 11');
  }

  const seen = new Map();
  const themeCounts = Object.fromEntries([...ERA_THEMES, ...FAMILY_THEMES].map((theme) => [theme, 0]));
  for (const track of tracks) {
    const label = `${String(track.artist ?? '').trim()} — ${String(track.title ?? '').trim()}`;
    const theme = String(track.theme ?? '').trim();
    const year = Number(track.year);
    const rawEra = track.era == null ? '' : String(track.era).trim();
    const decade = Number(track.decade);

    if (!String(track.title ?? '').trim()) problems.push(`titolo mancante: ${label}`);
    if (!String(track.artist ?? '').trim()) problems.push(`artista mancante: ${label}`);
    if (!theme) problems.push(`brano senza tema: ${label}`);
    else if (!FAMILY_THEMES.includes(theme)) problems.push(`tema sconosciuto «${theme}» per ${label}`);

    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      problems.push(`anno non valido per ${label}: ${track.year}`);
    } else {
      const expected = eraFor(year);
      if (expected) {
        if (!rawEra) problems.push(`brano senza era: ${label} (${year})`);
        else if (rawEra !== expected) problems.push(`era incoerente per ${label}: «${rawEra}» invece di «${expected}» (anno ${year})`);
      } else if (rawEra) {
        problems.push(`era «${rawEra}» su un brano fuori dalle tre ere: ${label} (${year})`);
      }
      if (!Number.isInteger(decade) || decade !== Math.floor(year / 10) * 10) {
        problems.push(`decennio incoerente per ${label}: ${track.decade} (anno ${year})`);
      }
    }

    const key = songKey(track);
    if (seen.has(key)) problems.push(`brano doppio fra temi: ${label} (anche ${seen.get(key)})`);
    else seen.set(key, label);

    if (!['hit', 'medium', 'hard'].includes(track.difficulty)) {
      problems.push(`difficoltà non valida per ${label}: ${track.difficulty}`);
    }
  }

  const pools = themePools(bank);
  for (const theme of FAMILY_THEMES) {
    themeCounts[theme] = pools.get(theme).length;
  }
  for (const theme of ERA_THEMES) {
    themeCounts[theme] = pools.get(theme).length;
    for (const track of bank.tracks.filter((item) => item.era === theme)) {
      if (!MUSICAL_FAMILY_THEMES.includes(track.theme)) {
        // Il brano resta nella sua famiglia (es. Pubblicità), ma non entra nel
        // tema d'epoca: non è un errore di dato, lo è se entra nel round.
        continue;
      }
    }
  }

  const palette = [...ERA_THEMES, ...FAMILY_THEMES];
  for (const theme of palette) {
    const pool = pools.get(theme);
    const stats = themeStats(pool);
    if (stats.hit < 2 || stats.medium < 2 || stats.hard < 1 || stats.artists < 5 || stats.capacity < 1) {
      problems.push(`tema ${theme}: non regge il mix 2 hit + 2 medium + 1 hard con 5 artisti distinti`);
    }
    const minimum = NUMBER_OR_NULL(theme in (limits.minimiEra ?? {}) ? limits.minimiEra[theme] : limits.minimi?.[theme]);
    if (minimum !== null && pool.length < minimum) {
      problems.push(`tema ${theme}: ${pool.length} brani, minimo ${minimum} dopo le esclusioni`);
    }
  }

  const simulated = draws > 0 ? simulateThemeDraws(bank, { draws, seed }) : { draws: 0, themes: palette.length, checked: 0, errors: [] };
  for (const error of simulated.errors) problems.push(`estrazione: ${error}`);

  return {
    ok: problems.length === 0,
    problems,
    themeCounts,
    eraCounts: Object.fromEntries(ERA_THEMES.map((theme) => [theme, pools.get(theme).length])),
    draws: simulated.draws,
    themes: simulated.themes,
    checked: simulated.checked,
    pools,
  };
}

function NUMBER_OR_NULL(value) {
  return Number.isInteger(value) && value >= 0 ? value : null;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const bank = loadBank();
  const pools = themePools(bank);
  const argDraws = process.argv.find((arg) => arg.startsWith('--draws='));
  const draws = argDraws ? Number(argDraws.slice('--draws='.length)) : 1000;
  console.log(`MUSICA — ${bank.tracks.length} brani, ${pools.size} temi`);
  console.log('');
  console.log('TEMA                    TOT  HIT  MED  HARD  ARTISTI  MAX/ART  ROUND PIENI  SERATE');
  for (const [theme, pool] of pools) {
    const stats = themeStats(pool);
    console.log(
      theme.padEnd(23)
      + String(stats.total).padStart(4)
      + String(stats.hit).padStart(5)
      + String(stats.medium).padStart(5)
      + String(stats.hard).padStart(6)
      + String(stats.artists).padStart(9)
      + String(stats.maxPerArtist).padStart(9)
      + String(stats.capacity).padStart(13)
      + String(eveningsPerTheme(stats)).padStart(8),
    );
  }

  console.log('');
  const report = simulateEvenings(bank);
  for (const evening of report) {
    console.log(`SERATA ${evening.evening}: ${evening.themes.join(' · ')}`);
    for (const round of evening.picks) {
      console.log(`  ${round.theme}: ${round.songs.length} brani`);
    }
    console.log(`  esito: ${evening.errors.length ? evening.errors.join('; ') : 'ok'}`);
  }

  const fuoriEpoca = bank.tracks.filter((track) => !track.era);
  console.log('');
  console.log(`BRANI FUORI EPOCA: ${fuoriEpoca.length} (tutti anteriori al 1970: ${fuoriEpoca.every((track) => track.year < 1970)})`);

  const audit = auditMusicBank(bank, { draws: Number.isFinite(draws) ? draws : 1000 });
  console.log('');
  if (!audit.ok) {
    console.error(`MUSICA-TEMI — ${audit.problems.length} problemi:`);
    for (const problem of audit.problems) console.error(`- ${problem}`);
    for (const evening of report) {
      for (const error of evening.errors) console.error(`- serata ${evening.evening}: ${error}`);
    }
    process.exitCode = 1;
  } else if (report.some((evening) => evening.errors.length > 0)) {
    console.error('MUSICA-TEMI — serate simulate con errori:');
    for (const evening of report) {
      for (const error of evening.errors) console.error(`- serata ${evening.evening}: ${error}`);
    }
    process.exitCode = 1;
  } else {
    console.log(
      `MUSICA-TEMI — ok: ${bank.tracks.length} brani, ${pools.size} temi, `
      + `${audit.draws} estrazioni per tema, minimi per tema ed era rispettati`,
    );
  }
}
