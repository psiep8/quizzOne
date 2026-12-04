/**
 * C — la Musica misurata, non raccontata.
 *
 * <p>La banca ha 366 brani e 11 temi (3 per epoca + 8 famiglie). Questo script
 * risponde a tre domande che il registro non aveva:</p>
 * <ol>
 *   <li>quanti round completi (2 hit + 2 medi + 1 difficile, artisti distinti)
 *       regge ogni tema senza ripetere brani, opere o campagne;</li>
 *   <li>quante serate di fila regge, cioè quanti «difficili» ha a disposizione
 *       (una serata usa un tema una volta sola);</li>
 *   <li>una simulazione di 3 serate da 4 round × 5 manche in cui nessun tema si
 *       ripete nella serata, nessun brano si ripete nella serata e nessun
 *       artista o soluzione compare due volte nello stesso round.</li>
 * </ol>
 *
 * <p>I brani con `era` vuota sono quelli anteriori al 1970: le tre epoche
 * partono dai '70, quindi restano fuori dai temi d'epoca per scelta (e l'audit
 * lo pretende). Restano disponibili nei temi famiglia.</p>
 *
 * Uso: `node scripts/checks/musica-temi.mjs`.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const BANK_PATH = 'apps/backend/src/main/resources/questions/music-themes.json';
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

export function loadBank(root = ROOT) {
  return JSON.parse(readFileSync(resolve(root, BANK_PATH), 'utf8'));
}

/** Gli undici pool veri: i tre d'epoca filtrano per `era`, gli altri per `theme`. */
export function themePools(bank) {
  const pools = new Map();
  for (const theme of ERA_THEMES) {
    pools.set(theme, bank.tracks.filter((track) => track.era === theme));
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
    artists: perArtist.size,
    maxPerArtist: hardest,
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
 * Un round: 2 hit + 2 medi + 1 difficile, cinque artisti diversi, brani non
 * ancora usati nella serata. Se il tema non basta, viene saltato.
 */
export function pickRound(pool, usedSongs, random) {
  const picked = [];
  const artists = new Set();
  const answerField = pool.some((track) => track.work)
    ? 'work'
    : pool.some((track) => track.campaign) ? 'campaign' : null;
  const answers = new Set();
  const trialUsed = new Set(usedSongs);

  for (const band of MIX) {
    const candidates = shuffle(
      pool.filter((track) => track.difficulty === band),
      random,
    );
    const chosen = candidates.find(
      (track) => !trialUsed.has(songKey(track))
        && !artists.has(norm(track.artist))
        && (!answerField || !answers.has(norm(track[answerField]))),
    );
    if (!chosen) return null;
    picked.push(chosen);
    artists.add(norm(chosen.artist));
    if (answerField) answers.add(norm(chosen[answerField]));
    trialUsed.add(songKey(chosen));
  }

  for (const key of trialUsed) {
    usedSongs.add(key);
  }
  return { songs: picked };
}

/**
 * Simula `evenings` serate: ogni serata pesca `rounds` temi diversi dagli undici,
 * un round per tema. Restituisce i round e le violazioni trovate.
 */
export function simulateEvenings(bank, { evenings = 3, rounds = 4, seed = 2026 } = {}) {
  const pools = themePools(bank);
  const themes = [...pools.keys()];
  const random = seeded(seed);
  const report = [];

  for (let evening = 1; evening <= evenings; evening += 1) {
    const remaining = shuffle(themes, random);
    const drawn = [];
    const usedSongs = new Set();
    const errors = [];
    const picks = [];

    for (let roundIndex = 0; roundIndex < rounds; roundIndex += 1) {
      let selected = null;
      let selectedIndex = -1;
      for (let index = 0; index < remaining.length; index += 1) {
        const theme = remaining[index];
        const round = pickRound(pools.get(theme), usedSongs, random);
        if (round) {
          selected = { theme, round };
          selectedIndex = index;
          break;
        }
      }
      if (!selected) {
        errors.push(`nessun tema disponibile per il round ${roundIndex + 1} senza riusi`);
        break;
      }

      const { theme, round } = selected;
      remaining.splice(selectedIndex, 1);
      drawn.push(theme);
      const artists = round.songs.map((track) => norm(track.artist));
      if (new Set(artists).size !== 5) {
        errors.push(`${theme}: artisti doppi nel round`);
      }
      if (round.songs.length !== 5) {
        errors.push(`${theme}: ${round.songs.length} brani invece di 5`);
      }
      picks.push({ theme, songs: round.songs.map((track) => `${track.artist} — ${track.title}`) });
    }

    const keys = picks.flatMap((round) => round.songs.map((label) => norm(label)));
    if (new Set(keys).size !== keys.length) {
      errors.push('brano ripetuto nella serata');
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

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const bank = loadBank();
  const pools = themePools(bank);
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
}
