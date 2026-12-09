import { BONUS_TYPES, BonusType } from '../../shared/enums/bonus-type';
import { GameModeType } from '../../shared/enums/game-mode-type';
import {
  BIGLIE_FIRST,
  BIGLIE_LAST,
  BOMBA_PEAK,
  BONUS_CASINO_NUMBER_POINTS,
  BONUS_KARAOKE_MANCHE_POINTS,
  CACCIA_TREASURE_POINTS,
  IMAGE_BLUR_MANCHE_POINTS,
  MUSIC_FIRST_LISTEN_POINTS,
  MUSIC_SECOND_LISTEN_PENALTY,
  QUIZ_ROUND_MAX,
  QUIZ_ROUND_MIN,
  SPEED_RUSH_FIRST,
  SPEED_RUSH_LAST,
  TENNIS_LOSS,
  TENNIS_WIN,
  TIME_BUZZER_FIRST,
  TIME_BUZZER_LAST,
  TIMELINE_POSITION_POINTS_BY_SIZE,
  casinoSevenManchesPoints,
  scoringRuleFor,
  signedPoints,
} from '../../shared/models/scoring-rules';
import { WHEEL_MANCHE_POINTS } from '../../shared/models/wheel-scoring';
import { scheduledModes } from '../../shared/schedule';
import { BONUS_COPY, GAME_COPY, INTRO_COPY } from './demo/demo-copy';

/**
 * Copioni delle demo TV.
 *
 * Una demo è un piccolo video animato del gioco vero, in tre battute:
 * GUARDA (la scena del gioco in TV), TOCCA (il telefono con il tocco giusto),
 * PUNTI (tre cifre dalla regola ufficiale). Qui ci sono solo titolo, icona,
 * battute e cifre: le scene stanno in `demo/`, i numeri in `SCORING_RULES`.
 * Il test `demo-scripts.spec.ts` fallisce se una voce manca, se una riga è
 * troppo lunga per la TV o se una cifra non è più quella della regola.
 */
export type DemoBeatKind = 'GUARDA' | 'TOCCA' | 'PUNTI';

export interface DemoBeat {
  kind: DemoBeatKind;
  /** Sottotitolo in sala: max 3 righe, max 10 parole per riga. */
  caption: string[];
  /** Durata della battuta: è la durata della sua animazione, non un timer unico. */
  ms: number;
}

export interface DemoPointsRow {
  label: string;
  value: string;
  tone: 'good' | 'bad' | 'neutral';
}

export interface DemoScript {
  key: string;
  title: string;
  icon: string;
  kind: 'INTRO' | 'GAME' | 'BONUS';
  beats: DemoBeat[];
  points: DemoPointsRow[];
  /** Cosa dice il presentatore: solo in regia, mai sullo schermo pubblico. */
  presenter: string;
  note: string;
}

export const DEMO_BEAT_MS: Readonly<Record<DemoBeatKind, number>> = {
  GUARDA: 9_000,
  TOCCA: 6_000,
  PUNTI: 5_000,
};

/** Massimo e minimo per voce, dalle costanti della regola. */
const POINTS: Record<string, [string, string, string]> = {
  QUIZ: [`+${QUIZ_ROUND_MAX}`, `−${Math.abs(QUIZ_ROUND_MIN)}`, '0'],
  IMAGE_BLUR: [
    `+${IMAGE_BLUR_MANCHE_POINTS.reduce((a, b) => a + b, 0)}`,
    `−${IMAGE_BLUR_MANCHE_POINTS.reduce((a, b) => a + b, 0)}`,
    '0',
  ],
  MUSIC: [`+${MUSIC_FIRST_LISTEN_POINTS}`, `−${Math.abs(MUSIC_SECOND_LISTEN_PENALTY)}`, '0'],
  WHEEL_OF_FORTUNE: [`+${WHEEL_MANCHE_POINTS * 2}`, `−${WHEEL_MANCHE_POINTS * 2}`, '0'],
  TIMELINE: [
    `+${TIMELINE_POSITION_POINTS_BY_SIZE[8][8]}`,
    `−${Math.abs(TIMELINE_POSITION_POINTS_BY_SIZE[8][0])}`,
    '0',
  ],
  TIME_BUZZER: [`+${TIME_BUZZER_FIRST}`, `−${Math.abs(TIME_BUZZER_LAST)}`, '0'],
  BOMBA: ['0', `−${Math.abs(BOMBA_PEAK)}`, '0'],
  SPEED_RUSH: [`+${SPEED_RUSH_FIRST}`, `−${Math.abs(SPEED_RUSH_LAST)}`, '0'],
  TENNIS_BATTLE: [`+${TENNIS_WIN}`, signedPoints(TENNIS_LOSS), '0'],
  ARENA: ['+1000', '−300', '0'],
  ULTIMA_SPIAGGIA: ['+500', '−500', '0'],
  AZZARDO: ['+500', '−500', '0'],
  BIGLIE: [`+${BIGLIE_FIRST}`, `−${Math.abs(BIGLIE_LAST)}`, '0'],
  BONUS_KARAOKE: [`+${BONUS_KARAOKE_MANCHE_POINTS[BONUS_KARAOKE_MANCHE_POINTS.length - 1]}`, '0', '0'],
  BONUS_SETTE_E_MEZZO: ['+1000', '0', '0'],
  BONUS_CACCIA: [`+${CACCIA_TREASURE_POINTS.raro}`, '0', '0'],
  BONUS_CAVALLO: ['PREMIO', '0', '0'],
  BONUS_CASINO: [`+${casinoSevenManchesPoints([true, true, true, true], true)}`, '0', '0'],
};

const LABELS = ['GIUSTO', 'SBAGLIATO', 'NON RISPOSTA'] as const;

function pointsFor(key: string): DemoPointsRow[] {
  const values = POINTS[key];
  if (!values) throw new Error(`Demo: cifre mancanti per ${key}`);
  return values.map((value, index) => ({
    label: LABELS[index],
    value,
    tone: index === 0 ? 'good' : index === 1 ? 'bad' : 'neutral',
  }));
}

function beatsFor(script: DemoScript, watch: string[], touch: string[]): DemoBeat[] {
  const pointsLine = script.kind === 'BONUS'
    ? ['Punti del bonus: la regola in tre cifre.']
    : ['Punti del round: la regola in tre cifre.'];
  return [
    { kind: 'GUARDA', caption: watch, ms: DEMO_BEAT_MS.GUARDA },
    { kind: 'TOCCA', caption: touch, ms: DEMO_BEAT_MS.TOCCA },
    { kind: 'PUNTI', caption: pointsLine, ms: DEMO_BEAT_MS.PUNTI },
  ];
}

const PRESENTER = {
  INTRO: 'Cinque schermi: leggi il titolo e lascia che sia la scena a parlare.',
  GAME: 'Annuncia il gioco, lascia scorrere le tre battute, premi SALTA quando la sala ha capito.',
  BONUS: 'Annuncia il bonus senza descrivere l’entrata: le battute lo spiegano da sole.',
} as const;

function gameScript(type: GameModeType): DemoScript {
  const copy = GAME_COPY[type];
  const script: DemoScript = {
    key: type,
    title: copy.title,
    icon: copy.icon,
    kind: 'GAME',
    beats: [],
    points: pointsFor(type),
    presenter: PRESENTER.GAME,
    note: scoringRuleFor(type)?.note ?? '',
  };
  script.beats = beatsFor(script, copy.watch, copy.touch);
  return script;
}

function bonusScript(type: BonusType): DemoScript {
  const key = `BONUS_${type}`;
  const copy = BONUS_COPY[type];
  const script: DemoScript = {
    key,
    title: copy.title,
    icon: copy.icon,
    kind: 'BONUS',
    beats: [],
    points: pointsFor(key),
    presenter: PRESENTER.BONUS,
    note: scoringRuleFor(key)?.note ?? '',
  };
  script.beats = beatsFor(script, copy.watch, copy.touch);
  return script;
}

const introScript: DemoScript = {
  key: 'INTRO',
  title: INTRO_COPY.title,
  icon: INTRO_COPY.icon,
  kind: 'INTRO',
  beats: INTRO_COPY.beats.map((caption) => ({
    kind: 'GUARDA' as DemoBeatKind,
    caption,
    ms: DEMO_BEAT_MS.GUARDA,
  })),
  points: [],
  presenter: PRESENTER.INTRO,
  note: 'Quaranta round, cinque atti, cinque bonus sparsi nei round degli atti.',
};

const scripts: Record<string, DemoScript> = { INTRO: introScript };
for (const type of scheduledModes()) scripts[type] = gameScript(type);
for (const type of BONUS_TYPES) scripts[`BONUS_${type}`] = bonusScript(type);

export const DEMO_SCRIPTS: Readonly<Record<string, DemoScript>> = scripts;

/** Ordine in regia: introduzione, giochi della scaletta, bonus degli atti. */
export const DEMO_ORDER: readonly string[] = [
  'INTRO',
  ...scheduledModes(),
  ...BONUS_TYPES.map((type) => `BONUS_${type}`),
];

export function demoScriptFor(key: string | null | undefined): DemoScript | null {
  if (!key) return null;
  return DEMO_SCRIPTS[key] ?? null;
}
