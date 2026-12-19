import { DEMO_SCRIPTS } from '../../features/tv/demo-scripts';
import { BONUS_TYPES } from '../enums/bonus-type';
import { GAME_TIMINGS } from '../models/game-timings';
import {
  BONUS_CHOICE_SECONDS,
  BONUS_KARAOKE_SECONDS,
  CASINO_MANCHES,
} from '../models/scoring-rules';
import { MANUAL_ENTRIES } from './manual-content';

/**
 * Demo e manuale raccontano le stesse regole del gioco.
 *
 * Se una pagina cita un tempo diverso da quello vero (per esempio “200
 * secondi” quando le manche sono da 30) questo test fallisce: è il modo per
 * non lasciare il pubblico con istruzioni sbagliate.
 */
const SECONDS_CITED: Record<string, readonly number[]> = {
  QUIZ: [GAME_TIMINGS.QUIZ.mancheSeconds],
  MUSIC: [
    ...GAME_TIMINGS.MUSIC.listenSeconds,
    GAME_TIMINGS.MUSIC.revealSeconds,
    GAME_TIMINGS.MUSIC.fadeOutSeconds,
    GAME_TIMINGS.MUSIC.breathSeconds,
    GAME_TIMINGS.MUSIC.fadeInSeconds,
    // La storpiatura resta 0–8 / 8–20 / 20–30 s: i manuali citano i secondi forti.
    8, 20, 28,
  ],
  IMAGE_BLUR: [GAME_TIMINGS.IMAGE_BLUR.seconds, GAME_TIMINGS.IMAGE_BLUR.clueEverySeconds],
  WHEEL_OF_FORTUNE: [
    GAME_TIMINGS.WHEEL_OF_FORTUNE.mancheSeconds,
    GAME_TIMINGS.WHEEL_OF_FORTUNE.seconds,
  ],
  TIMELINE: [GAME_TIMINGS.TIMELINE.seconds],
  TIME_BUZZER: [
    GAME_TIMINGS.TIME_BUZZER.mancheSeconds,
    GAME_TIMINGS.TIME_BUZZER.minTargetSeconds,
    GAME_TIMINGS.TIME_BUZZER.maxTargetSeconds,
  ],
  BOMBA: [20, 30],
  SPEED_RUSH: [
    GAME_TIMINGS.SPEED_RUSH.safetySeconds,
    GAME_TIMINGS.SPEED_RUSH.countdownSeconds,
  ],
  TENNIS_BATTLE: [12],
  ARENA: [GAME_TIMINGS.ARENA.seconds, GAME_TIMINGS.ARENA.shrinkAfterSeconds],
  AZZARDO: [15, 1.5],
  ULTIMA_SPIAGGIA: [15],
  BIGLIE: [],
  BONUS_KARAOKE: [BONUS_KARAOKE_SECONDS, BONUS_CHOICE_SECONDS],
  BONUS_SETTE_E_MEZZO: [],
  BONUS_CACCIA: [],
  BONUS_CAVALLO: [],
  BONUS_CASINO: [BONUS_CHOICE_SECONDS],
};

const MANCHES_CITED: Record<string, readonly number[]> = {
  QUIZ: [GAME_TIMINGS.QUIZ.manches],
  MUSIC: [GAME_TIMINGS.MUSIC.manches],
  WHEEL_OF_FORTUNE: [GAME_TIMINGS.WHEEL_OF_FORTUNE.manches],
  TIME_BUZZER: [GAME_TIMINGS.TIME_BUZZER.manches],
  AZZARDO: [8],
  BONUS_KARAOKE: [5],
  BONUS_CASINO: [CASINO_MANCHES],
};

function numbers(text: string, unit: RegExp): number[] {
  return [...text.matchAll(unit)].map((match) => Number(match[1].replace(',', '.')));
}

// Accetta anche i decimali con la virgola: «1,5 secondi» è un tempo, non 5.
const SECONDS = /(\d+(?:,\d+)?)\s*(?:secondi|\bs\b)/gi;
const MANCHES = /(\d+)\s*manch/gi;

function expectKnown(key: string, text: string): void {
  const allowedSeconds = SECONDS_CITED[key] ?? [];
  for (const seconds of numbers(text, SECONDS)) {
    expect(
      allowedSeconds,
      `${key}: il testo cita ${seconds} secondi, il gioco non li prevede`,
    ).toContain(seconds);
  }
  const allowedManches = MANCHES_CITED[key] ?? [];
  for (const manche of numbers(text, MANCHES)) {
    expect(allowedManches, `${key}: il testo cita ${manche} manche`).toContain(manche);
  }
}

describe('demo e manuale allineati ai tempi del gioco', () => {
  it('ogni scheda del manuale cita i secondi veri', () => {
    for (const entry of MANUAL_ENTRIES) {
      expectKnown(entry.key, [entry.summary, entry.objective, ...entry.phone, entry.tip].join(' '));
    }
  });

  it('ogni demo cita i secondi veri', () => {
    for (const [key, script] of Object.entries(DEMO_SCRIPTS)) {
      if (key === 'INTRO') continue;
      // Le tre battute sono GUARDA, TOCCA, PUNTI; la nota porta la regola vera.
      const text = [
        script.title,
        ...script.beats.flatMap((beat) => beat.caption),
        ...script.points.map((row) => row.value),
        script.note,
      ].join(' ');
      expectKnown(key, text);
    }
  });

  it('ogni gioco e bonus della serata ha una voce di tempi dichiarata', () => {
    for (const key of [...Object.keys(DEMO_SCRIPTS), ...BONUS_TYPES.map((t) => `BONUS_${t}`)]) {
      if (key === 'INTRO') continue;
      expect(SECONDS_CITED, `tempi non dichiarati per ${key}`).toHaveProperty(key);
    }
  });
});
