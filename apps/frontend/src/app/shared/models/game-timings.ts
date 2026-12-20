/**
 * Tempi ufficiali dei round, in un solo posto.
 *
 * Li usano i modi di gioco (timer e manche), le demo animate e il manuale sul
 * telefono. `timings-consistency.spec.ts` fallisce se un testo di demo o
 * manuale cita un numero diverso da quello scritto qui.
 */
export const GAME_TIMINGS = {
  QUIZ: {
    manches: 4,
    mancheSeconds: 15,
    // NF-01: lettura di domanda e risposte prima del timer in ogni manche.
    // clamp(readingMinMs, readingBaseMs + readingPerCharMs × caratteri, readingMaxMs)
    readingMinMs: 2500,
    readingMaxMs: 5000,
    readingBaseMs: 1500,
    readingPerCharMs: 60,
  },
  ARENA: {
    // Vero/Falso continuo: 130 s di round, il cerchio si stringe dopo 20 s.
    seconds: 130,
    shrinkAfterSeconds: 20,
  },
  MUSIC: {
    // Un round = cinque manche (cinque brani), tutte sullo stesso tema.
    // Ogni manca si ascolta per trenta secondi di fila: il brano parte molto
    // storpiato, si apre fino a venti e torna pulito entro trenta, mentre la
    // prenotazione resta aperta. NF-02: il reveal è di sedici secondi di brano
    // pulito per cantare; poi sfuma in 1,8 s (curva lineare in dB), 1,5 s di
    // respiro col letto d'atto, e il brano dopo entra in 0,3 s.
    manches: 5,
    listenSeconds: [30],
    revealSeconds: 16,
    fadeOutSeconds: 1.8,
    breathSeconds: 1.5,
    fadeInSeconds: 0.3,
  },
    IMAGE_BLUR: {
    // NF-06: quattro manche, una per ambito: 45 s per rispondere e 8 s di
    // reveal con foto nitida e nome, sempre (anche senza vincitore).
    manches: 4,
    seconds: 45,
    revealSeconds: 8,
    // F-18: un nuovo indizio ogni quindici secondi.
    clueEverySeconds: 15,
  },
  WHEEL_OF_FORTUNE: {
    // FF-06: 3 s di presentazione, due manche da 60 s e 6 s di frase svelata
    // dopo ognuna: il round passa a 125 s (prima 85 s, +40 s a serata).
    manches: 2,
    mancheSeconds: 60,
    seconds: 125,
  },
  TIMELINE: {
    seconds: 45,
    // FF-07: dopo il reveal la linea del tempo resta da sola per sei secondi,
    // il tempo di leggerla, poi entrano i punti per squadra.
    orderSeconds: 6,
  },
  TIME_BUZZER: {
    manches: 3,
    mancheSeconds: 20,
    minTargetSeconds: 5,
    maxTargetSeconds: 20,
  },
  SPEED_RUSH: {
    // NF-03: senza arrivi la corsa chiude dopo 150 s; al primo arrivo parte
    // un conto alla rovescia di 20 s. Se arrivano tutti si chiude subito.
    safetySeconds: 150,
    countdownSeconds: 20,
  },
  TENNIS_BATTLE: {
    // NF-04: a ogni game (bella e killer point compresi) gli scambi ripartono
    // da zero: facili fino a 1, medie fino a 4, difficili da 5 in poi.
    mediumAfterShots: 2,
    hardAfterShots: 5,
  },
} as const;

/**
 * NF-01: lettura della manche prima che parta il timer, in millisecondi.
 *
 * <p>Conta i caratteri della domanda e delle risposte: 1,5 s più 0,06 s per
 * carattere, con un minimo di 2,5 s e un massimo di 5 s. La usano la TV per
 * la lettura e il server per rifiutare i voti prima dello sblocco.</p>
 */
export function quizReadingMs(
  question: string | null | undefined,
  options: ReadonlyArray<string> | null | undefined,
): number {
  const chars = String(question ?? '').length
    + (Array.isArray(options) ? options.reduce((total, option) => total + String(option ?? '').length, 0) : 0);
  const raw = GAME_TIMINGS.QUIZ.readingBaseMs + GAME_TIMINGS.QUIZ.readingPerCharMs * chars;
  return Math.round(Math.max(GAME_TIMINGS.QUIZ.readingMinMs, Math.min(GAME_TIMINGS.QUIZ.readingMaxMs, raw)));
}

/** Tolleranza di rete e reveal concessa dal server oltre la durata dichiarata. */
export const ROUND_TOLERANCE_SECONDS = 30;

/**
 * Durata reale di ogni round e di ogni manche, in secondi.
 *
 * PP-01: è la sola fonte dei tempi. Il server non ha più una tabella propria:
 * legge `apps/backend/src/main/resources/game-timings.json`, generato da qui
 * con `npm run tempi:genera`. `round-durations.spec.ts` fallisce se le due copie
 * divergono o se un gioco cambia durata senza aggiornare questa tabella.
 *
 * - `roundSeconds`: durata dell'intero round (per la Bomba: con 8 squadre).
 * - `mancheSeconds`: durata della manche aperta, base della scadenza rinnovata.
 * - Bomba: lettura + un turno per squadra; `maxTeams` copre la sala più grande.
 */
export const GAME_DEADLINES = {
  // NF-01: 4 manche da 15 s, lettura al massimo (5 s), attesa (3 s) e reveal (3 s).
  QUIZ: {
    roundSeconds: 104,
    mancheSeconds: 15,
    readingMinMs: 2500,
    readingMaxMs: 5000,
    readingBaseMs: 1500,
    readingPerCharMs: 60,
  },
  // NF-02: 5 manche × (30 ascolto + 16 reveal + 1,8 fade) + 4 respiri da 1,5 s.
  MUSIC: { roundSeconds: 245, mancheSeconds: 30 },
  // NF-06: 4 manche × (45 s + 8 s di reveal).
  IMAGE_BLUR: { roundSeconds: 212, mancheSeconds: 45 },
  WHEEL_OF_FORTUNE: { roundSeconds: 125, mancheSeconds: 60 },
  TIMELINE: { roundSeconds: 45, mancheSeconds: 45 },
  TIME_BUZZER: { roundSeconds: 105, mancheSeconds: 20 },
  BOMBA: {
    roundSeconds: 190,
    readingSeconds: 30,
    turnSeconds: 20,
    maxTeams: 20,
    mancheSeconds: 20,
  },
  // NF-03: 150 s di rete di sicurezza + 20 s di conto alla rovescia.
  SPEED_RUSH: { roundSeconds: 170, mancheSeconds: 170 },
  TENNIS_BATTLE: { roundSeconds: 300, mancheSeconds: 300 },
  BIGLIE: { roundSeconds: 175, mancheSeconds: 70 },
  ARENA: { roundSeconds: 130, mancheSeconds: 130 },
  AZZARDO: { roundSeconds: 357, mancheSeconds: 30 },
  ULTIMA_SPIAGGIA: { roundSeconds: 42, mancheSeconds: 42 },
} as const;
