#!/usr/bin/env node
/**
 * Controllo PRIMA DELLA SERATA da riga di comando.
 *
 * Stessa logica del pannello MEDIA: file presenti e leggibili, coerenza di
 * categoria PP-05, karaoke verificati, simulazione di 20 serate, impronte sha
 * dei JSON, verifica HTTP opzionale e prova Playwright opzionale.
 *
 *   node scripts/kit/controllo-pre-serata.mjs
 *   node scripts/kit/controllo-pre-serata.mjs --json --no-http --no-playback
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { readVersion } from '../versione.mjs';

const RADICE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REQUIRED_BANKS = [
  'questions-it.json', 'azzardo-it.json', 'bomba-it.json', 'timeline-it.json',
  'bonus-scelte.json', 'celebrita-ambiti.json', 'celebrita-indizi.json', 'media-it.json',
  'music-themes.json', 'karaoke-bank.json', 'lyrics-bonus-it.json',
];
const LOOPS = [
  'atto-1', 'atto-2', 'atto-3', 'atto-4', 'atto-5', 'biglie', 'classifica',
  'gioco-arena', 'gioco-azzardo', 'gioco-biglie', 'gioco-bomba', 'gioco-caccia',
  'gioco-casino-finale', 'gioco-casino', 'gioco-cavallo', 'gioco-sette-e-mezzo',
  'gioco-speed-rush', 'gioco-tennis', 'gioco-timeline', 'gioco-ultima-spiaggia', 'lobby',
];
const SOUNDS = [
  'attesa/clock', 'attesa/heartbeat',
  'bonus/bonusEntrance-1', 'bonus/bonusEntrance-2', 'bonus/bonusEntrance-3',
  'bonus/bonusEntrance-4', 'bonus/bonusEntrance-5',
  'caccia/caccia-caldo', 'caccia/caccia-conferma', 'caccia/caccia-fine', 'caccia/caccia-muro',
  'caccia/caccia-passo-1', 'caccia/caccia-passo-2', 'caccia/caccia-scelta',
  'caccia/caccia-tesoro-100', 'caccia/caccia-tesoro-200', 'caccia/caccia-tesoro-50',
  'caccia/caccia-ultimi10', 'caccia/caccia-via', 'caccia/caccia-x',
  'casino/rouletteLanding', 'casino/rouletteTicks',
  'gioco/bell', 'gioco/bombSiren', 'gioco/coins', 'gioco/correct', 'gioco/elimination',
  'gioco/explosion', 'gioco/fuse', 'gioco/gong', 'gioco/marbleHit', 'gioco/marbleSurfaceHard',
  'gioco/marbleSurfaceSoft', 'gioco/marbleWall', 'gioco/musicaScratchIn', 'gioco/musicaScratchOut',
  'gioco/racket', 'gioco/reveal', 'gioco/timeUp', 'gioco/uuuh', 'gioco/wrong',
  'interface/confirm', 'interface/countdownBong', 'interface/countdownTick', 'interface/error',
  'interface/join', 'interface/rankReveal-1', 'interface/rankReveal-2', 'interface/slotSpin',
  'interface/slotStop', 'interface/slotWin', 'interface/tick', 'interface/whoosh',
  'sala/applause', 'sala/drumroll', 'sala/podium', 'sala/podiumReveal-1',
  'sala/podiumReveal-2', 'sala/podiumReveal-3',
];
const ERA_THEMES = ["Anni '70-'80", "Anni '90-2000", 'Anni 2010-oggi'];
const MUSICAL_THEMES = ['Italiano', 'Rock', 'Dance & disco', 'Pop', 'Latino & tormentoni', 'Rap & trap'];
const AUDIO_EXT = ['.m4a', '.mp3', '.ogg', '.wav'];
const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.webp'];
const AZZARDO_CATEGORIES = ['CELEBRITÀ', 'CANZONI', 'PAESI', 'STORIA'];
const ULTIMA_BANDS = ['facile', 'medio-facile', 'media', 'medio-difficile', 'difficile'];
const MUSIC_ROUNDS = 4;
const MUSIC_MANCHES = 5;
const IMAGE_BLUR_ROUNDS = 3;
const IMAGE_BLUR_MANCHES = 4;
const KARAOKE_MANCHES = 5;
const QUIZ_ROUNDS = 5;
const QUIZ_MANCHES = 4;
const TIMELINE_MIN_EVENTS = 18;
const AZZARDO_MANCHES = 8;
const AZZARDO_LEVELS = 3;
const BOMBA_ROUNDS = 2;
const BOMBA_MIN_STATEMENTS = 10;
const TRUE_FALSE_MIN_QUESTIONS = 20;
const TENNIS_MIN_QUESTIONS = 20;
const ULTIMA_SPIAGGIA_ROUNDS = 5;
const SIMULATION_EVENINGS = 20;

const normalize = (value) => String(value ?? '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim();
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const ext = (name) => {
  const dot = String(name).lastIndexOf('.');
  return dot < 0 ? '' : String(name).slice(dot).toLowerCase();
};
const readJson = (root, name) => {
  try {
    const parsed = JSON.parse(readFileSync(join(root, 'apps/backend/src/main/resources/questions', name), 'utf8'));
    return Array.isArray(parsed) ? { items: parsed } : parsed;
  } catch {
    return null;
  }
};
const asArray = (value) => (Array.isArray(value) ? value : []);
const musicEraFor = (year) => {
  if (year >= 2010) return 'Anni 2010-oggi';
  if (year >= 1990) return "Anni '90-2000";
  if (year >= 1970) return "Anni '70-'80";
  return null;
};

function filePresent(root, logical) {
  const raw = String(logical ?? '').trim();
  if (!raw) return false;
  const path = raw.startsWith('/media/')
    ? join(root, 'apps/backend/src/main/resources/static', raw.replace(/^\/+/, ''))
    : join(root, 'apps/frontend/public', raw.replace(/^\/+/, ''));
  try {
    return existsSync(path) && statSync(path).isFile() && statSync(path).size > 0;
  } catch {
    return false;
  }
}

function findTrack(tracks, title, artist) {
  const cleanTitle = normalize(title);
  const cleanArtist = normalize(artist);
  if (!cleanTitle) return null;
  let prefix = null;
  for (const track of tracks) {
    const trackTitle = normalize(track.title);
    const trackArtist = normalize(track.artist);
    if (trackTitle === cleanTitle && trackArtist === cleanArtist) return track;
    if (prefix) continue;
    const sameTitle = trackTitle === cleanTitle
      || trackTitle.startsWith(`${cleanTitle} `) || cleanTitle.startsWith(`${trackTitle} `);
    const sameArtist = !cleanArtist || trackArtist.includes(cleanArtist) || cleanArtist.includes(trackArtist);
    if (sameTitle && sameArtist) prefix = track;
  }
  return prefix;
}

function categoryAnomalies(root) {
  const out = [];
  const add = (category, game, title, file, detail) => out.push({
    id: `anomalia:${out.length}`, category, game, title, file, detail,
  });
  const banks = Object.fromEntries(REQUIRED_BANKS.map((name) => [name, readJson(root, name)]));

  // Musica (PP-05 e tipologia).
  const music = banks['music-themes.json'];
  if (music) {
    const declared = new Set(asArray(music.themes).map((x) => String(x).trim()).filter(Boolean));
    const seenTracks = new Set();
    const seenFiles = new Set();
    const seenCampaigns = new Map();
    for (const track of asArray(music.tracks)) {
      const title = `${String(track.artist ?? '').trim()} — ${String(track.title ?? '').trim()}`.trim();
      const theme = String(track.theme ?? '').trim();
      const difficulty = String(track.difficulty ?? '').trim();
      const file = 'questions/music-themes.json';
      if (!theme) add('musica', 'MUSICA', title, file, 'tema mancante');
      else if (!declared.has(theme)) add('musica', 'MUSICA', title, file, `tema non valido: ${theme}`);
      const year = Number(track.year);
      const yearOk = Number.isFinite(year) && Number.isInteger(year) && year >= 1900 && year <= 2100;
      const era = String(track.era ?? '').trim();
      if (!yearOk) add('musica', 'MUSICA', title, file, `anno non valido: ${track.year}`);
      else {
        const expected = musicEraFor(year);
        if (expected && expected !== era) {
          add('musica', 'MUSICA', title, file, `era incoerente: attesa «${expected}», trovata «${era}»`);
        } else if (!expected && era) {
          add('musica', 'MUSICA', title, file, `era non ammessa per anno ${year}: «${era}»`);
        }
        const expectedDecade = Math.floor(year / 10) * 10;
        if (Number(track.decade) !== expectedDecade) {
          add('musica', 'MUSICA', title, file, `decennio incoerente: ${track.decade} invece di ${expectedDecade}`);
        }
      }
      if (!['hit', 'medium', 'hard'].includes(difficulty)) {
        add('musica', 'MUSICA', title, file, `difficoltà non ammessa: ${difficulty}`);
      }
      const work = String(track.work ?? '').trim();
      const workKind = String(track.workKind ?? '').trim();
      if (theme === 'Colonne sonore') {
        if (!work) add('musica', 'MUSICA', title, file, 'opera mancante per tema Colonne sonore');
        if (!['film', 'serie', 'cartone'].includes(workKind)) {
          add('musica', 'MUSICA', title, file, `workKind non ammesso: ${workKind}`);
        }
      } else if (work || Object.prototype.hasOwnProperty.call(track, 'workKind')) {
        add('musica', 'MUSICA', title, file, 'work/workKind fuori da Colonne sonore');
      }
      const campaign = String(track.campaign ?? '').trim();
      if (theme === 'Pubblicità') {
        if (!campaign) add('musica', 'MUSICA', title, file, 'campagna mancante per tema Pubblicità');
        else {
          const match = /(\d{4})\s*\)\s*$/.exec(campaign);
          const campaignYear = match ? Number(match[1]) : -1;
          if (campaignYear < 2006 || campaignYear > 2026) {
            add('musica', 'MUSICA', title, file, `campagna senza anno 2006-2026: ${campaign}`);
          }
          const key = normalize(campaign);
          if (seenCampaigns.has(key) && key) add('musica', 'MUSICA', title, file, `campagna duplicata: ${campaign}`);
          else if (key) seenCampaigns.set(key, title);
        }
      } else if (campaign || Object.prototype.hasOwnProperty.call(track, 'campaign')) {
        add('musica', 'MUSICA', title, file, 'campagna fuori da Pubblicità');
      }
      const key = `${normalize(track.artist)}|${normalize(track.title)}`;
      if (seenTracks.has(key)) add('musica', 'MUSICA', title, file, 'brano duplicato nella banca');
      seenTracks.add(key);
      const nf = normalize(track.file);
      if (nf && seenFiles.has(nf)) add('musica', 'MUSICA', title, file, 'file audio usato da più brani');
      if (nf) seenFiles.add(nf);
    }
  }

  // Domande: soluzione presente e unica.
  const questions = banks['questions-it.json'];
  asArray(questions?.questions).forEach((row, i) => {
    const id = row?.id ?? `q${i}`;
    const type = String(row?.type ?? '').trim().toUpperCase();
    const answer = String(row?.correctAnswer ?? '').trim();
    const file = 'questions/questions-it.json';
    if (!answer) {
      add('banche_domande', 'QUIZ', id, file, 'soluzione mancante');
      return;
    }
    const options = asArray(row.options);
    if (options.length) {
      const occurrences = options.filter((o) => normalize(o) === normalize(answer)).length;
      if (occurrences !== 1) add('banche_domande', 'QUIZ', id, file, `soluzione non unica nelle opzioni: ${occurrences} occorrenze`);
    } else if (type !== 'IMAGE_BLUR') {
      add('banche_domande', 'QUIZ', id, file, 'opzioni mancanti: soluzione non verificabile');
    }
  });

  // Azzardo.
  asArray(banks['azzardo-it.json']?.items).forEach((row, i) => {
    const id = row?.id ?? `azzardo${i}`;
    const file = 'questions/azzardo-it.json';
    if (!String(row?.question ?? '').trim()) add('banche_domande', 'AZZARDO', id, file, 'domanda mancante');
    if (typeof row?.value !== 'number' || !Number.isFinite(row.value)) {
      add('banche_domande', 'AZZARDO', id, file, 'soluzione (value) mancante');
    }
  });

  // Timeline.
  const seenTimeline = new Set();
  asArray(banks['timeline-it.json']?.events).forEach((row, i) => {
    const label = String(row?.label ?? '').trim();
    const file = 'questions/timeline-it.json';
    if (!label || typeof row?.year !== 'number') {
      add('banche_domande', 'TIMELINE', `evento:${i + 1}`, file, 'soluzione mancante (label/anno)');
      return;
    }
    const key = `${normalize(label)}|${row.year}`;
    if (seenTimeline.has(key)) add('banche_domande', 'TIMELINE', label, file, 'soluzione duplicata');
    seenTimeline.add(key);
  });

  // Bomba.
  const seenBomba = new Set();
  asArray(banks['bomba-it.json']?.statements).forEach((row, i) => {
    const id = row?.id ?? `bomba${i}`;
    const statement = String(row?.statement ?? '').trim();
    const file = 'questions/bomba-it.json';
    if (!statement || typeof row?.true !== 'boolean') {
      add('banche_domande', 'BOMBA', id, file, 'soluzione mancante');
      return;
    }
    const key = normalize(statement);
    if (seenBomba.has(key)) add('banche_domande', 'BOMBA', id, file, 'soluzione duplicata');
    seenBomba.add(key);
  });

  // Karaoke: syncVerified e presenza testo/clip.
  const lyricsTitles = new Set();
  for (const row of asArray(banks['lyrics-bonus-it.json']?.manche)) {
    if (asArray(row?.righe).length >= 3) {
      lyricsTitles.add(String(row?.titolo ?? '').trim().toLowerCase());
    }
  }
  asArray(banks['karaoke-bank.json']?.canzoni).forEach((song) => {
    const title = `${String(song?.titolo ?? '').trim()} — ${String(song?.artista ?? '').trim()}`.trim();
    const file = 'questions/karaoke-bank.json';
    const key = String(song?.titolo ?? '').trim().toLowerCase();
    const sync = song?.syncVerified === true;
    if (!sync) add('karaoke', 'KARAOKE', title, file, 'syncVerified mancante');
    else {
      if (!lyricsTitles.has(key) || !filePresent(root, song?.file)) {
        add('karaoke', 'KARAOKE', title, file, 'syncVerified senza testo o clip');
      }
      if (typeof song?.offsetMs !== 'number') {
        add('karaoke', 'KARAOKE', title, file, 'sincronia stimata mancante (offsetMs)');
      }
    }
  });
  return out;
}

function audioPresent(root, paths) {
  return paths.filter((logical) => filePresent(root, logical)).length;
}

function keysOf(rows, fn) {
  return rows.map(fn);
}

function duplicateCount(keys) {
  const seen = new Set();
  let count = 0;
  for (const key of keys) {
    if (!key) continue;
    if (seen.has(key)) count += 1;
    seen.add(key);
  }
  return count;
}

function simulate(root, banks, counts) {
  let empty = 0;
  let rounds = 0;
  const minimums = {
    'musica:round': MUSIC_ROUNDS, 'musica:manche': MUSIC_MANCHES,
    'karaoke:canzoni': KARAOKE_MANCHES, 'quiz:domande': QUIZ_ROUNDS * QUIZ_MANCHES,
    'timeline:eventi': TIMELINE_MIN_EVENTS, 'bomba:affermazioni': BOMBA_MIN_STATEMENTS,
    'true_false:domande': TRUE_FALSE_MIN_QUESTIONS, 'tennis:domande': TENNIS_MIN_QUESTIONS,
    'ultima_spiaggia:round': ULTIMA_SPIAGGIA_ROUNDS,
  };
  for (const era of ERA_THEMES) minimums[`musica:era:${era}`] = MUSIC_MANCHES;
  const music = banks['music-themes.json'];
  const declared = [...new Set(asArray(music?.themes).map((x) => String(x).trim()).filter(Boolean))];
  const tracks = asArray(music?.tracks).filter((track) => {
    const file = String(track?.file ?? '');
    return file.startsWith('/media/') && filePresent(root, file);
  });
  const pools = new Map();
  const usableThemes = [];
  for (const theme of declared) {
    const pool = tracks.filter((track) => ERA_THEMES.includes(theme)
      ? String(track.era ?? '').trim() === theme && MUSICAL_THEMES.includes(String(track.theme ?? '').trim())
      : String(track.theme ?? '').trim() === theme);
    pools.set(theme, pool);
    minimums[`musica:tema:${theme}`] = MUSIC_MANCHES;
    const count = (band) => pool.filter((t) => t.difficulty === band).length;
    if (count('hit') >= 2 && count('medium') >= 2 && count('hard') >= 1) usableThemes.push(theme);
  }
  const pickRound = (pool, used) => {
    const wanted = { hit: 2, medium: 2, hard: 1 };
    const out = [];
    for (const band of ['hit', 'medium', 'hard']) {
      let taken = 0;
      for (const track of pool) {
        if (taken >= wanted[band]) break;
        if (track.difficulty !== band) continue;
        const key = `${normalize(track.artist)}|${normalize(track.title)}`;
        if (used.has(key)) continue;
        out.push(track);
        taken += 1;
      }
      if (taken < wanted[band]) return null;
    }
    return out;
  };

  const hasUniqueSolution = (row) => {
    const answer = String(row?.correctAnswer ?? '').trim();
    if (!answer) return false;
    const options = asArray(row?.options);
    if (!options.length) return false;
    return options.filter((o) => normalize(o) === normalize(answer)).length === 1;
  };
  const rowsOf = (bank, key, filter) => asArray(bank?.[key]).filter(filter);
  const quizPool = rowsOf(banks['questions-it.json'], 'questions',
    (row) => String(row?.type ?? '').trim().toUpperCase() === 'QUIZ' && hasUniqueSolution(row));
  const trueFalsePool = rowsOf(banks['questions-it.json'], 'questions',
    (row) => String(row?.type ?? '').trim().toUpperCase() === 'TRUE_FALSE' && hasUniqueSolution(row));
  const tennisPool = rowsOf(banks['questions-it.json'], 'questions',
    (row) => String(row?.type ?? '').trim().toUpperCase() === 'TENNIS_BATTLE' && hasUniqueSolution(row));
  const timelinePool = rowsOf(banks['timeline-it.json'], 'events',
    (row) => String(row?.label ?? '').trim() && typeof row?.year === 'number');
  const bombaPool = rowsOf(banks['bomba-it.json'], 'statements',
    (row) => String(row?.statement ?? '').trim() && typeof row?.true === 'boolean');
  const choicePool = rowsOf(banks['bonus-scelte.json'], 'manche',
    (row) => String(row?.titolo ?? '').trim() && String(row?.artista ?? '').trim() && String(row?.file ?? '').trim());
  const azzardoPool = rowsOf(banks['azzardo-it.json'], 'items', (row) => (
    String(row?.question ?? '').trim() && typeof row?.value === 'number'
    && AZZARDO_CATEGORIES.includes(String(row?.category ?? '').trim().toUpperCase())
    && Number(row?.level ?? 2) >= 1 && Number(row?.level ?? 2) <= AZZARDO_LEVELS));
  const azzardoCounts = new Map();
  for (const row of azzardoPool) {
    const key = `${Number(row.level ?? 2)}|${String(row.category ?? '').trim().toUpperCase()}`;
    azzardoCounts.set(key, (azzardoCounts.get(key) ?? 0) + 1);
  }
  const perPair = AZZARDO_MANCHES / AZZARDO_CATEGORIES.length;
  let azzardoOk = azzardoPool.length >= AZZARDO_MANCHES;
  for (let level = 1; level <= AZZARDO_LEVELS; level += 1) {
    for (const category of AZZARDO_CATEGORIES) {
      if ((azzardoCounts.get(`${level}|${category}`) ?? 0) < perPair) azzardoOk = false;
    }
  }
  const bandsByCategory = new Map();
  for (const row of asArray(banks['questions-it.json']?.questions)) {
    if (String(row?.type ?? '').trim().toUpperCase() !== 'QUIZ' || !hasUniqueSolution(row)) continue;
    const band = String(row?.spiaggiaBand ?? '').trim().toLowerCase();
    const category = String(row?.category ?? '').trim();
    if (!band || !category) continue;
    if (!bandsByCategory.has(category)) bandsByCategory.set(category, new Map());
    const bands = bandsByCategory.get(category);
    bands.set(band, (bands.get(band) ?? 0) + 1);
  }
  let ultimaRounds = 0;
  for (const bands of bandsByCategory.values()) {
    const min = Math.min(...ULTIMA_BANDS.map((band) => bands.get(band) ?? 0));
    ultimaRounds += Number.isFinite(min) ? min : 0;
  }
  const musicCapacity = Math.min(MUSIC_ROUNDS, usableThemes.length);
  let repeats = duplicateCount(keysOf(quizPool, (row) => row?.id ?? ''))
    + duplicateCount(keysOf(timelinePool, (row) => `${normalize(row?.label)}|${row?.year}`))
    + duplicateCount(keysOf(bombaPool, (row) => normalize(row?.statement)));
  const emptyFor = (pool, minimum, emptyRounds) => (pool.length < minimum ? emptyRounds : 0);
  for (let evening = 0; evening < SIMULATION_EVENINGS; evening += 1) {
    rounds += MUSIC_ROUNDS + IMAGE_BLUR_ROUNDS + QUIZ_ROUNDS + 1 + 3 + 1
      + BOMBA_ROUNDS + 1 + 1 + 1 + ULTIMA_SPIAGGIA_ROUNDS;
    if (musicCapacity < MUSIC_ROUNDS) empty += MUSIC_ROUNDS - musicCapacity;
    else {
      const used = new Set();
      for (let round = 0; round < MUSIC_ROUNDS; round += 1) {
        const theme = usableThemes[(evening + round) % usableThemes.length];
        const picked = pickRound(pools.get(theme) ?? [], used);
        if (!picked) empty += 1;
        else {
          for (const track of picked) {
            const key = `${normalize(track.artist)}|${normalize(track.title)}`;
            if (used.has(key)) repeats += 1;
            used.add(key);
          }
        }
      }
    }
    if (counts.volti < IMAGE_BLUR_ROUNDS * IMAGE_BLUR_MANCHES
      || counts.indizi < IMAGE_BLUR_ROUNDS * IMAGE_BLUR_MANCHES) empty += IMAGE_BLUR_ROUNDS;
    if (counts.canzoniKaraoke < KARAOKE_MANCHES) empty += 1;
    if (choicePool.length < KARAOKE_MANCHES) empty += 1;
    empty += emptyFor(quizPool, QUIZ_ROUNDS * QUIZ_MANCHES, QUIZ_ROUNDS);
    empty += emptyFor(trueFalsePool, TRUE_FALSE_MIN_QUESTIONS, 1);
    empty += emptyFor(tennisPool, TENNIS_MIN_QUESTIONS, 1);
    empty += emptyFor(timelinePool, TIMELINE_MIN_EVENTS, 1);
    empty += emptyFor(bombaPool, BOMBA_MIN_STATEMENTS, BOMBA_ROUNDS);
    if (!azzardoOk || azzardoPool.length < AZZARDO_MANCHES) empty += 1;
    if (ultimaRounds < ULTIMA_SPIAGGIA_ROUNDS) empty += 1;
  }
  const issues = [];
  if (empty > 0) issues.push(`simulazione serate: ${empty} round vuoti in ${SIMULATION_EVENINGS} serate`);
  if (repeats > 0) issues.push(`simulazione serate: ${repeats} ripetizioni`);
  return { evenings: SIMULATION_EVENINGS, rounds, emptyRounds: empty, repeats, issues, minimums };
}

async function playbackProbe(baseUrl, urls, audioUrls, deep) {
  if (!urls.length) {
    return { status: 'NON_ESEGUITO', checked: 0, failed: 0, autoplayBlocked: false, failures: [], message: 'Nessuna voce da riprodurre' };
  }
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    const failures = [];
    let checked = 0;
    for (const url of urls) {
      checked += 1;
      const full = `${baseUrl}${url}`;
      try {
        const response = await context.request.get(full, { timeout: 10000 });
        if (!response.ok()) {
          failures.push(`${url} (HTTP ${response.status()})`);
          continue;
        }
        const bytes = await response.body();
        const base64 = bytes.toString('base64');
        const extension = ext(url);
        const kind = AUDIO_EXT.includes(extension) ? 'audio' : IMAGE_EXT.includes(extension) ? 'image' : 'data';
        if (kind === 'data') continue;
        const decoded = await page.evaluate(async ({ base64, kind }) => {
          const binary = atob(base64);
          const array = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i += 1) array[i] = binary.charCodeAt(i);
          if (kind === 'image') {
            const blob = new Blob([array]);
            const img = new Image();
            img.src = URL.createObjectURL(blob);
            try {
              await img.decode();
              return { ok: img.naturalWidth > 0 && img.naturalHeight > 0, detail: `${img.naturalWidth}x${img.naturalHeight}` };
            } catch (error) {
              return { ok: false, detail: String(error?.message ?? error) };
            } finally {
              URL.revokeObjectURL(img.src);
            }
          }
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          const context = new AudioCtx();
          try {
            await context.decodeAudioData(array.buffer);
            return { ok: true, detail: 'decodificato' };
          } catch (error) {
            return { ok: false, detail: String(error?.message ?? error) };
          } finally {
            await context.close().catch(() => {});
          }
        }, { base64, kind });
        if (!decoded.ok) failures.push(`${url} (${decoded.detail})`);
      } catch (error) {
        failures.push(`${url} (${error?.message ?? error})`);
      }
    }
    let autoplayBlocked = false;
    let autoplayDetail = '';
    if (audioUrls.length) {
      const autoplayPage = await context.newPage();
      try {
        const result = await autoplayPage.evaluate(async ({ full }) => {
          const audio = new Audio(full);
          audio.muted = false;
          try {
            await Promise.race([
              audio.play(),
              new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
            ]);
            audio.pause();
            return { blocked: false, detail: 'riprodotto' };
          } catch (error) {
            const name = String(error?.name ?? '');
            const message = String(error?.message ?? error);
            return { blocked: name === 'NotAllowedError' || /not allowed|gesture/i.test(message), detail: `${name}: ${message}` };
          }
        }, { full: `${baseUrl}${audioUrls[0]}` });
        autoplayBlocked = result.blocked;
        autoplayDetail = result.detail;
      } catch (error) {
        autoplayBlocked = true;
        autoplayDetail = String(error?.message ?? error);
      }
    }
    const failed = failures.length;
    let message;
    if (failed > 0) message = `${failures.length} voci non decodificate in Chromium headless`;
    else if (autoplayBlocked) message = 'Autoplay TV bloccato senza gesto: lo sblocco utente resta necessario';
    else message = deep ? 'Tutte le voci riprodotte in Chromium headless' : 'Campione riprodotto in Chromium headless';
    return {
      status: failed > 0 ? 'FALLITO' : 'OK',
      checked,
      failed,
      autoplayBlocked,
      failures: failures.slice(0, 50),
      message: autoplayDetail ? `${message} (${autoplayDetail})` : message,
    };
  } catch (error) {
    return {
      status: 'NON_ESEGUITO', checked: 0, failed: 0, autoplayBlocked: false, failures: [],
      message: `Playwright non disponibile: ${error?.message ?? error}`,
    };
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

async function httpProbe(baseUrl, urls) {
  const failures = [];
  let checked = 0;
  let failed = 0;
  for (const url of urls) {
    checked += 1;
    try {
      let response = await fetch(`${baseUrl}${url}`, { method: 'HEAD', redirect: 'follow' });
      if (!response.ok) {
        response = await fetch(`${baseUrl}${url}`, { method: 'GET', redirect: 'follow' });
      }
      if (!response.ok) {
        failed += 1;
        if (failures.length < 50) failures.push(`${url} (GET ${response.status})`);
      }
    } catch (error) {
      failed += 1;
      if (failures.length < 50) failures.push(`${url} (${error?.message ?? error})`);
    }
  }
  return { checked, failed, baseUrl, failures };
}

export async function controlloPreSerata(options = {}) {
  const root = resolve(options.root ?? RADICE);
  const banks = Object.fromEntries(REQUIRED_BANKS.map((name) => [name, readJson(root, name)]));
  const fingerprints = {};
  for (const name of REQUIRED_BANKS) {
    try {
      fingerprints[name] = sha256(readFileSync(join(root, 'apps/backend/src/main/resources/questions', name), 'utf8'));
    } catch {
      fingerprints[name] = 'assente';
    }
  }
  const fingerprint = sha256(Object.entries(fingerprints).map(([k, v]) => `${k}=${v}\n`).join(''));
  const musicTracks = asArray(banks['music-themes.json']?.tracks);
  const braniTotale = musicTracks.length;
  const braniPresenti = musicTracks.filter((t) => {
    const file = String(t?.file ?? '').trim();
    return file.startsWith('/media/music/') && AUDIO_EXT.includes(ext(file)) && filePresent(root, file);
  }).length;
  const peopleTotal = asArray(banks['media-it.json']?.people).length;
  const peoplePresent = new Set(asArray(banks['media-it.json']?.people)
    .filter((p) => filePresent(root, p?.file))
    .map((p) => normalize(p?.name))).size;
  const clueMap = new Map();
  for (const row of asArray(banks['celebrita-indizi.json']?.persone)) {
    const valid = asArray(row?.indizi).filter((clue) => String(clue?.testo ?? '').trim()).length;
    clueMap.set(normalize(row?.nome), valid);
  }
  const withClues = asArray(banks['celebrita-indizi.json']?.persone)
    .filter((row) => asArray(row?.indizi).filter((clue) => String(clue?.testo ?? '').trim()).length >= 4).length;
  const lyricTitles = new Set();
  const lyricAudio = new Set();
  for (const row of asArray(banks['lyrics-bonus-it.json']?.manche)) {
    const title = String(row?.titolo ?? '').trim().toLowerCase();
    const hasText = asArray(row?.righe).length >= 3 && title;
    if (hasText) lyricTitles.add(title);
    if (hasText && filePresent(root, row?.file)) lyricAudio.add(title);
  }
  let canzoniKaraoke = 0;
  const counted = new Set();
  for (const song of asArray(banks['karaoke-bank.json']?.canzoni)) {
    const title = String(song?.titolo ?? '').trim().toLowerCase();
    if (title && lyricTitles.has(title) && lyricAudio.has(title)
      && song?.syncVerified === true && filePresent(root, song?.file) && !counted.has(title)) {
      canzoniKaraoke += 1;
      counted.add(title);
    }
  }
  const testiKaraoke = asArray(banks['lyrics-bonus-it.json']?.manche).length;
  const loopsPaths = LOOPS.map((name) => `assets/audio/loop/${name}.m4a`);
  const soundsPaths = SOUNDS.map((name) => `assets/audio/${name}.m4a`);
  const loopsPresent = audioPresent(root, loopsPaths);
  const soundsPresent = audioPresent(root, soundsPaths);
  const audioTotale = loopsPaths.length + soundsPaths.length;
  const audioPresenti = loopsPresent + soundsPresent;
  const anomalies = categoryAnomalies(root);
  const counts = { volti: peoplePresent, indizi: withClues, canzoniKaraoke };
  const simulation = simulate(root, banks, counts);

  // Controllo problemi di presenza per verdetto e missing (come pannello).
  const missing = [];
  for (const bank of REQUIRED_BANKS) {
    const path = join(root, 'apps/backend/src/main/resources/questions', bank);
    if (!existsSync(path) || statSync(path).size === 0) {
      missing.push({ id: `bank:${bank}`, category: 'banche_domande', game: 'SISTEMA', title: bank, file: `questions/${bank}`, status: 'missing', reason: 'assente' });
    }
  }
  for (const track of musicTracks) {
    if (!filePresent(root, track?.file)) {
      missing.push({
        id: `music:${musicTracks.indexOf(track)}:audio`, category: 'musica', game: 'MUSICA',
        title: `${track?.artist ?? ''} — ${track?.title ?? ''}`.trim(), file: String(track?.file ?? ''),
        status: 'missing', reason: 'assente',
      });
    }
    const cover = String(track?.albumCover ?? '').trim();
    if (!cover || !filePresent(root, cover)) {
      missing.push({
        id: `music:${musicTracks.indexOf(track)}:cover`, category: 'musica', game: 'MUSICA',
        title: `${track?.artist ?? ''} — ${track?.title ?? ''} [copertina]`.trim(),
        file: cover || '/media/covers/[assente]', status: 'missing', reason: 'assente',
      });
    }
  }
  for (const [index, person] of asArray(banks['media-it.json']?.people).entries()) {
    if (!filePresent(root, person?.file)) {
      missing.push({
        id: `person:${index}`, category: 'indovina_chi', game: 'IMAGE_BLUR',
        title: String(person?.name ?? ''), file: String(person?.file ?? ''),
        status: 'missing', reason: 'assente',
      });
    }
  }
  for (const [index, row] of asArray(banks['lyrics-bonus-it.json']?.manche).entries()) {
    if (asArray(row?.righe).length < 3) {
      missing.push({
        id: `lyrics:${index}:righe`, category: 'karaoke', game: 'KARAOKE',
        title: String(row?.titolo ?? ''), file: 'questions/lyrics-bonus-it.json',
        status: 'missing', reason: 'vuoto',
      });
    }
    if (!filePresent(root, row?.file)) {
      missing.push({
        id: `lyrics:${index}:audio`, category: 'karaoke', game: 'KARAOKE',
        title: String(row?.titolo ?? ''), file: String(row?.file ?? ''),
        status: 'missing', reason: 'assente',
      });
    }
  }
  for (const [index, song] of asArray(banks['karaoke-bank.json']?.canzoni).entries()) {
    const title = `${String(song?.titolo ?? '').trim()} — ${String(song?.artista ?? '').trim()}`.trim();
    if (!lyricTitles.has(String(song?.titolo ?? '').trim().toLowerCase())) {
      missing.push({
        id: `karaoke:${index}:testo`, category: 'karaoke', game: 'KARAOKE',
        title, file: 'questions/lyrics-bonus-it.json', status: 'missing', reason: 'assente',
      });
    }
    if (!filePresent(root, song?.file)) {
      missing.push({
        id: `karaoke:${index}:clip`, category: 'karaoke', game: 'KARAOKE',
        title, file: String(song?.file ?? ''), status: 'missing', reason: 'assente',
      });
    }
    const match = findTrack(musicTracks, song?.titolo, song?.artista);
    const cover = String(match?.albumCover ?? '').trim();
    if (!match || !cover || !filePresent(root, cover)) {
      missing.push({
        id: `karaoke:${index}:cover`, category: 'karaoke', game: 'KARAOKE',
        title: `${title} [copertina]`, file: cover || '/media/covers/[assente]',
        status: 'missing', reason: 'assente',
      });
    }
  }
  for (const logical of [...loopsPaths, ...soundsPaths]) {
    if (!filePresent(root, logical)) {
      missing.push({
        id: `${logical.includes('/loop/') ? 'loop' : 'suono'}:${logical.slice(logical.lastIndexOf('/') + 1)}`,
        category: 'loop_suoni', game: 'AUDIO', title: logical, file: logical,
        status: 'missing', reason: 'assente',
      });
    }
  }

  const httpBase = (options.baseUrl || process.env.MEDIA_BASE_URL
    || `http://127.0.0.1:${process.env.SERVER_PORT || 8080}`).replace(/\/+$/, '');
  const mediaCandidates = [];
  for (const track of musicTracks) {
    const file = String(track?.albumCover ?? '').trim();
    if (file && filePresent(root, file)) mediaCandidates.push(file);
    const audio = String(track?.file ?? '').trim();
    if (audio && filePresent(root, audio)) mediaCandidates.push(audio);
  }
  for (const row of asArray(banks['media-it.json']?.people)) {
    const file = String(row?.file ?? '').trim();
    if (file && filePresent(root, file)) mediaCandidates.push(file);
  }
  for (const song of asArray(banks['karaoke-bank.json']?.canzoni)) {
    const file = String(song?.file ?? '').trim();
    if (file && filePresent(root, file)) mediaCandidates.push(file);
  }
  for (const logical of [...loopsPaths, ...soundsPaths]) {
    if (filePresent(root, logical)) mediaCandidates.push(`/${logical}`);
  }
  const uniqueMedia = [...new Set(mediaCandidates)];
  const urlPool = uniqueMedia.map((url) => (url.startsWith('/') ? url : `/${url}`));
  const sampleUrls = urlPool.slice(0, 12);
  let http = { checked: 0, failed: 0, baseUrl: httpBase, failures: [] };
  if (!options.noHttp) {
    http = await httpProbe(httpBase, urlPool);
  }
  let playback = {
    status: 'NON_ESEGUITO', checked: 0, failed: 0, autoplayBlocked: false,
    failures: [], message: 'Prova Playwright non eseguita (--no-playback)',
  };
  if (!options.noPlayback) {
    const audioCandidates = urlPool.filter((url) => AUDIO_EXT.includes(ext(url)));
    const playbackUrls = options.deep ? urlPool : sampleUrls;
    playback = await playbackProbe(httpBase, playbackUrls, audioCandidates, Boolean(options.deep));
  }

  const verdictIssues = [];
  if (missing.length) verdictIssues.push(`mancano ${missing.length} contenuti`);
  if (anomalies.length) {
    verdictIssues.push(`coerenza categorie: ${anomalies.length} ${anomalies.length === 1 ? 'anomalia' : 'anomalie'} (vedi elenco)`);
  }
  verdictIssues.push(...simulation.issues);
  if (http.failed) verdictIssues.push(`HTTP: ${http.failed} URL non raggiungibili`);
  if (playback.status === 'FALLITO') verdictIssues.push(`riproduzione: ${playback.failed} file non decodificati`);
  const ready = missing.length === 0 && anomalies.length === 0 && simulation.issues.length === 0
    && playback.status !== 'FALLITO' && http.failed === 0;
  const metrics = {
    braniMusica: braniPresenti,
    braniTotali: braniTotale,
    volti: peoplePresent,
    voltiTotali: peopleTotal,
    indizi: withClues,
    testiKaraoke,
    canzoniKaraoke,
    chunkMappa: 0,
    personaggiMappa: 0,
    loop: loopsPresent,
    suoni: soundsPresent,
    audioPresenti,
    audioTotali: audioTotale,
    anomalieCategoria: anomalies.length,
    serateSimulate: simulation.evenings,
    roundVuoti: simulation.emptyRounds,
    ripetizioni: simulation.repeats,
    httpVerificati: http.checked,
    httpFalliti: http.failed,
    riproduzioneVerificati: playback.checked,
    riproduzioneFalliti: playback.failed,
    autoplayBloccato: playback.autoplayBlocked ? 1 : 0,
  };
  const state = ready ? 'PRONTO' : 'NON PRONTO';
  const summary = `Media: ${state} · ${metrics.braniMusica}/${metrics.braniTotali} brani · `
    + `${metrics.volti}/${metrics.voltiTotali} volti · ${metrics.audioPresenti}/${metrics.audioTotali} audio · `
    + `${anomalies.length} anomalie di categoria`;
  const checkedAt = Date.now();
  return {
    status: 'DONE', checkedAt, checkedAtIso: new Date(checkedAt).toISOString(), deep: Boolean(options.deep),
    version: readVersion(), fingerprint, fingerprints,
    ready, light: ready ? 'verde' : 'rosso', stale: false, staleReason: null,
    summary, categoryAnomalies: anomalies, simulation, http, playback,
    metrics, total: missing.length, present: 0, missingCount: missing.length,
    missing, orphans: [], commands: [], categories: [],
    verdictIssues, progress: 'completato', progressPercent: 100,
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = (name) => {
    const index = process.argv.indexOf(name);
    return index >= 0 ? process.argv[index + 1] : undefined;
  };
  const result = await controlloPreSerata({
    root: arg('--root') || RADICE,
    baseUrl: arg('--base-url'),
    noHttp: process.argv.includes('--no-http'),
    noPlayback: process.argv.includes('--no-playback'),
    deep: process.argv.includes('--tutte') || process.argv.includes('--approfondita'),
  });
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = 0;
  } else {
    console.log(result.summary);
    console.log(`Versione ${result.version} · ${result.checkedAtIso} · impronta ${result.fingerprint.slice(0, 12)}…`);
    console.log(`Simulazione: ${result.simulation.evenings} serate, ${result.simulation.emptyRounds} round vuoti, ${result.simulation.repeats} ripetizioni`);
    console.log(`HTTP: ${result.http.checked} verificati, ${result.http.failed} falliti${result.http.baseUrl ? ` (${result.http.baseUrl})` : ''}`);
    console.log(`Riproduzione: ${result.playback.status} · ${result.playback.checked} voci · autoplay ${result.playback.autoplayBlocked ? 'BLOCCATO' : 'ok'} — ${result.playback.message}`);
    for (const issue of result.verdictIssues.slice(0, 20)) console.log(`  ✗ ${issue}`);
    process.exitCode = result.ready ? 0 : 1;
  }
}