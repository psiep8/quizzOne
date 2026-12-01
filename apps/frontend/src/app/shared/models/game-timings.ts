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
  MUSIC: {
    // Un round = cinque manche (cinque brani), tutte sullo stesso tema.
    // La difficoltà viene da quanta musica si ascolta, non dagli effetti:
    // 4 s al primo ascolto, 12 s cumulativi al secondo, poi il reveal pulito.
    manches: 5,
    listenSeconds: [4, 12],
    buzzSeconds: 5,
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
    // N-26: due manche da 35 s, un proverbio per manche; il round resta 75 s
    // contando il respiro fra i due proverbi.
    manches: 2,
    mancheSeconds: 35,
    seconds: 75,
  },
  TIMELINE: {
    seconds: 45,
  },
  TIME_BUZZER: {
    manches: 3,
    mancheSeconds: 20,
    minTargetSeconds: 5,
    maxTargetSeconds: 20,
  },
} as const;
