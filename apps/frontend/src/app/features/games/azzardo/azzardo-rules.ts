/**
 * Regole pure di Azzardo.
 *
 * Otto manche, due giri da quattro categorie, con quattro opzioni numeriche
 * molto vicine. Ogni manche dà dodici fiches da cinquanta punti: vanno puntate
 * tutte, quelle lasciate sul banco si perdono e non tornano nella manche dopo.
 * La vincita è fiches giuste × 50 × quota, moltiplicata per la copertura:
 * una risposta ×1,0, due ×0,9, tre ×0,7, quattro ×2/3. La perdita non cambia
 * con la copertura e scende lungo ogni giro: 100%, 80%, 60%, 40%. Le fiches
 * lasciate sul banco sono perse: entrano nella perdita come le sbagliate.
 * Se la risposta giusta non è la puntata più alta, la vincita scende di 100
 * punti per ogni fiche di scarto dalla seconda: è il costo della primaria
 * sbagliata. La perdita si ferma a 500 quando la giusta resta vuota; con una
 * fiche sulla giusta scende a 450, con due o più a 400. Nessun esito porta la
 * classifica sotto zero.
 */

export type AzzardoLevel = 1 | 2 | 3;

export const AZZARDO_CATEGORIES = ['CELEBRITÀ', 'CANZONI', 'PAESI', 'STORIA'] as const;
export type AzzardoCategory = (typeof AZZARDO_CATEGORIES)[number];

/** Fiches della manche: dodici gettoni tutti uguali, da cinquanta punti. */
export const AZZARDO_CHIPS = 12;
export const AZZARDO_CHIP_VALUE = 50;

/**
 * Più risposte si coprono, meno paga quella giusta. Il moltiplicatore si
 * applica alle sole vincite: le fiches sbagliate perdono sempre come prima.
 * I valori sono meno punitivi di prima, così le fiches messe sulla risposta
 * giusta contano davvero; la difesa resta sotto zero perché paga tutte le
 * fiches sbagliate e, se copre quattro risposte, incassa solo ×2/3.
 */
export const AZZARDO_COVERAGE_MULTIPLIERS = [1, 0.9, 0.7, 2 / 3] as const;
export const AZZARDO_COVERAGE_HINT = 'Scegli almeno una risposta su cui puntare di più.';

/** Tetto di vincita di una manche, quota e copertura comprese. */
export const AZZARDO_MAX_WIN_PER_MANCHE = 500;

/**
 * Costo della primaria sbagliata: 100 punti di vincita in meno per ogni fiche
 * con cui la risposta giusta resta sotto la seconda puntata più alta.
 */
export const AZZARDO_PRIMARY_MISS_PENALTY = 100;

/** Tetto di perdita di una manche. */
export const AZZARDO_MAX_LOSS_PER_MANCHE = 500;

/**
 * Tetto di perdita con una sola fiche sulla risposta giusta: la fiche giusta
 * non si perde mai del tutto, quindi la perdita massima scende di un gettone
 * (50 punti) rispetto al tetto di 500.
 */
export const AZZARDO_MAX_LOSS_WITH_CORRECT_PER_MANCHE =
  AZZARDO_MAX_LOSS_PER_MANCHE - AZZARDO_CHIP_VALUE;

/**
 * Tetto di perdita con due o più fiche sulla risposta giusta: il malus scende
 * di un altro gettone, così non resta appiattito su 450.
 */
export const AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT_PER_MANCHE =
  AZZARDO_MAX_LOSS_PER_MANCHE - 2 * AZZARDO_CHIP_VALUE;

/** Tetto di round: otto manche da ±500 non possono superare questo saldo. */
export const AZZARDO_MAX_WIN_PER_ROUND = 4000;

/** Tetto di round in perdita. */
export const AZZARDO_MAX_LOSS_PER_ROUND = 4000;

/** Tetto di perdita in base alle fiche sulla risposta giusta. */
export function maxLossFor(correctChips: number): number {
  const chips = Math.max(0, Math.floor(Number(correctChips) || 0));
  if (chips <= 0) return AZZARDO_MAX_LOSS_PER_MANCHE;
  if (chips === 1) return AZZARDO_MAX_LOSS_WITH_CORRECT_PER_MANCHE;
  return AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT_PER_MANCHE;
}

/** Quante risposte hanno almeno una fiche. */
export function coveredAnswers(chips: number[]): number {
  return (Array.isArray(chips) ? chips : [])
    .filter((value) => Math.max(0, Math.floor(Number(value) || 0)) > 0)
    .length;
}

/** Moltiplicatore della copertura: 1 risposta ×1,0, 2 ×0,9, 3 ×0,7, 4 ×2/3. */
export function coverageMultiplierFor(covered: number): number {
  const count = Math.max(1, Math.min(
    AZZARDO_COVERAGE_MULTIPLIERS.length,
    Math.floor(Number(covered) || 0),
  ));
  return AZZARDO_COVERAGE_MULTIPLIERS[count - 1];
}

/** Otto manche per round: due giri da quattro categorie. */
export const AZZARDO_MANCHES = 8;

/** Moltiplicatore della perdita: ogni giro riparte da 100% e scende a 40%. */
export const AZZARDO_LOSS_MULTIPLIERS = [1, 0.8, 0.6, 0.4, 1, 0.8, 0.6, 0.4] as const;

/** L'Azzardo arriva tre volte nella serata: la terza è la più difficile. */
export function levelForOccurrence(occurrence: number): AzzardoLevel {
  const value = Math.floor(occurrence);
  if (!Number.isFinite(value) || value <= 1) return 1;
  return value >= 3 ? 3 : 2;
}

/** Azzardo della vincita: ×2 facile, ×3 media, ×4 difficile. */
export function oddsForLevel(level: AzzardoLevel): number {
  return level + 1;
}

/** Perdita della manche: 100%, 80%, 60%, 40%, poi di nuovo a ogni giro. */
export function lossMultiplierFor(manche: number): number {
  const index = Math.min(
    AZZARDO_LOSS_MULTIPLIERS.length - 1,
    Math.max(0, Math.floor(manche)),
  );
  return AZZARDO_LOSS_MULTIPLIERS[index];
}

/**
 * Credito minimo di manche.
 *
 * Chi arriva all'Azzardo con pochi o zero punti in classifica deve poter
 * giocare lo stesso: il tavolo gli dà un credito di 600 punti, abbastanza per
 * tutte e dodici le fiches. La perdita però si taglia sempre sui punti veri,
 * così la classifica non va mai sotto zero.
 */
export const AZZARDO_MIN_BANK = 600;

/** Credito su cui si può puntare: i punti veri, ma mai meno del banco. */
export function bankFor(points: number): number {
  return Math.max(AZZARDO_MIN_BANK, Math.floor(Number(points) || 0));
}

/** Puntata massima consentita: mai più del credito, mai oltre 600. */
export function maxBetFor(points: number): number {
  return Math.max(0, Math.min(600, Math.floor(points)));
}

export interface AzzardoChipsInput {
  chips: number[];
  answerIndex: number;
  level: AzzardoLevel;
  manche: number;
  available: number;
}

/** Come si trasforma una distribuzione di fiches in punti: serve a TV e telefono. */
export interface AzzardoChipsBreakdown {
  /** Fiches per opzione, come sono state giocate. */
  chips: number[];
  /** Fiches collocate sul tavolo (non quelle lasciate sul banco). */
  totalChips: number;
  /** Fiches lasciate sul banco: sono perse a fine manche. */
  unplacedChips: number;
  /** Punti delle fiches collocate: fiches × valore. */
  stake: number;
  correctChips: number;
  /** Fiches sbagliate, comprese quelle lasciate sul banco. */
  wrongChips: number;
  /** Quante risposte hanno almeno una fiche. */
  coveredAnswers: number;
  /** Moltiplicatore sulle vincite: 1, 0,9, 0,7 o 2/3. */
  coverageMultiplier: number;
  odds: number;
  /** Punti tolti perché la giusta non è la puntata più alta. */
  primaryPenalty: number;
  /** Perdita della manche in percentuale (100, 80, 60, 40). */
  lossPercent: number;
  /** Punti incassati dalle fiches sull'opzione giusta. */
  win: number;
  /** Punti bruciati dalle fiches sbagliate: al massimo 500, 450 con una fiche giusta, 400 con due o più. */
  loss: number;
  /** Variazione netta della classifica. */
  points: number;
}

/**
 * Conversione fiches → punti, spiegata voce per voce.
 *
 * Le fiches sull'opzione giusta pagano `fiche × 50 × quota` (quota del
 * livello: ×2 facile, ×3 media, ×4 difficile), moltiplicata per la copertura
 * (1 risposta ×1,0, 2 ×0,9, 3 ×0,7, 4 ×2/3); le fiches sulle opzioni
 * sbagliate perdono `fiche × 50 × percentuale di manche` (100%, 80%, 60%,
 * 40%) senza moltiplicatore. Anche le fiches lasciate sul banco sono perse:
 * entrano nella perdita come le sbagliate. Se la giusta non è la puntata più
 * alta, la vincita scende di 100 per ogni fiche di scarto dalla seconda. La
 * perdita non porta mai la classifica sotto zero: si ferma a 500 con la giusta
 * vuota, a 450 con una fiche sulla giusta e a 400 con due o più. La vincita è
 * tagliata a +500; la perdita a 500, 450 o 400, mai oltre.
 */
export function chipsBreakdown(input: AzzardoChipsInput): AzzardoChipsBreakdown {
  const chips = (Array.isArray(input.chips) ? input.chips : [])
    .map((value) => Math.max(0, Math.floor(Number(value) || 0)));
  const totalChips = chips.reduce((sum, value) => sum + value, 0);
  const covered = coveredAnswers(chips);
  const coverageMultiplier = coverageMultiplierFor(covered);
  const odds = oddsForLevel(input.level);
  const lossPercent = Math.round(lossMultiplierFor(input.manche) * 100);

  if (totalChips <= 0) {
    return {
      chips, totalChips: 0, unplacedChips: 0, stake: 0, correctChips: 0, wrongChips: 0,
      coveredAnswers: 0, coverageMultiplier: 1, odds, primaryPenalty: 0, lossPercent,
      win: 0, loss: 0, points: 0,
    };
  }

  const correctChips = Math.max(0, Math.floor(chips[input.answerIndex] ?? 0));
  const unplacedChips = Math.max(0, AZZARDO_CHIPS - totalChips);
  // Le fiches non puntate non sono sul tavolo, ma sono comunque perse: la
  // perdita si calcola su tutte le fiches della manche, non solo su quelle
  // collocate. Il massimo copre un input legacy con più fiches del previsto.
  const exposedChips = Math.max(AZZARDO_CHIPS, totalChips);
  const wrongChips = exposedChips - correctChips;
  const stake = totalChips * AZZARDO_CHIP_VALUE;
  // Se la giusta non è la puntata più alta, la primaria è sbagliata: la
  // vincita scende di 100 per ogni fiche di scarto dalla seconda. La penalità
  // si applica dopo il tetto, così resta visibile e non viene nascosta dal cap.
  const secondChips = chips.reduce(
    (max, value, index) => index === input.answerIndex ? max : Math.max(max, value),
    0,
  );
  const primaryPenalty = Math.max(0, secondChips - correctChips) * AZZARDO_PRIMARY_MISS_PENALTY;
  // Tetto di vincita della manche: si applica dopo la copertura, così anche
  // dodici fiches su una sola risposta non superano i 500 punti.
  const win = Math.max(0, Math.min(
    AZZARDO_MAX_WIN_PER_MANCHE,
    Math.round(correctChips * AZZARDO_CHIP_VALUE * odds * coverageMultiplier),
  ) - primaryPenalty);
  const wrongStake = wrongChips * AZZARDO_CHIP_VALUE;
  // La giusta vuota resta a 500; una fiche sulla giusta porta il tetto a 450,
  // due o più a 400. Così il malus non resta appiattito su 450.
  const lossCap = maxLossFor(correctChips);
  const loss = Math.min(
    lossCap,
    Math.round(wrongStake * lossMultiplierFor(input.manche)),
    Math.max(0, Math.floor(input.available)),
  );

  return {
    chips, totalChips, unplacedChips, stake, correctChips, wrongChips,
    coveredAnswers: covered, coverageMultiplier, odds, primaryPenalty, lossPercent,
    win, loss, points: win - loss,
  };
}

/** Etichetta del livello, usata da TV, telefono e pannello admin. */
export function levelLabel(level: AzzardoLevel): string {
  if (level === 1) return 'FACILE';
  return level === 3 ? 'DIFFICILE' : 'MEDIA';
}
