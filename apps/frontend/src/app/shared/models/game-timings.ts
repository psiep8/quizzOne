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
    // prenotazione resta aperta. Il reveal è di otto secondi di brano pulito.
    manches: 5,
    listenSeconds: [30],
    revealSeconds: 8,
  },
    IMAGE_BLUR: {
    // Quattro manche, una per ambito: 45 s per rispondere e 15 s di reveal.
    manches: 4,
    seconds: 45,
    revealSeconds: 15,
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
} as const;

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
  QUIZ: { roundSeconds: 96, mancheSeconds: 15 },
  MUSIC: { roundSeconds: 190, mancheSeconds: 30 },
  IMAGE_BLUR: { roundSeconds: 240, mancheSeconds: 45 },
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
  SPEED_RUSH: { roundSeconds: 90, mancheSeconds: 90 },
  TENNIS_BATTLE: { roundSeconds: 300, mancheSeconds: 300 },
  BIGLIE: { roundSeconds: 175, mancheSeconds: 70 },
  ARENA: { roundSeconds: 130, mancheSeconds: 130 },
  AZZARDO: { roundSeconds: 357, mancheSeconds: 30 },
  ULTIMA_SPIAGGIA: { roundSeconds: 42, mancheSeconds: 42 },
} as const;
