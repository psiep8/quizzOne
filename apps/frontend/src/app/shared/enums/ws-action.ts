/**
 * Azioni del canale di stato (`/topic/game/{id}/status`).
 *
 * Sono le stringhe che TV, admin e telefoni si scambiano: tenerle qui evita i
 * refusi e rende cercabile "chi manda cosa".
 */
export const WsAction = {
  // Telefono -> server
  JOIN_GAME: 'JOIN_GAME',
  SCREAM: 'SCREAM',
  ARENA_ANSWER: 'ARENA_ANSWER',
  ANSWER: 'ANSWER',
  TIME_BUZZER_START: 'TIME_BUZZER_START',
  TIME_BUZZER_ANSWER: 'TIME_BUZZER_ANSWER',
  SPEED_RUSH_PROGRESS: 'SPEED_RUSH_PROGRESS',
  TENNIS_BATTLE_ANSWER: 'TENNIS_BATTLE_ANSWER',
  PLAYER_AVATAR: 'PLAYER_AVATAR',
  /** La squadra sceglie il colore della serata: la TV lo adotta. */
  SELECT_THEME: 'SELECT_THEME',
  // Caccia al tesoro
  /** Entra nella lobby della caccia con il personaggio scelto. */
  CACCIA_JOIN: 'CACCIA_JOIN',
  /** Posizione locale ~10/s: il server la valida e corregge. */
  CACCIA_POS: 'CACCIA_POS',
  // Prova dei pulsanti
  /** La sequenza passa da ButtonTestService (REST): sul canale resta il ping. */
  BUTTON_TEST_PING: 'BUTTON_TEST_PING',
  // Bonus giocati dai telefoni
  CASINO_ACTION: 'CASINO_ACTION',
  KARAOKE_ACTION: 'KARAOKE_ACTION',
  CAVALLO_ACTION: 'CAVALLO_ACTION',
  BIGLIE_ACTION: 'BIGLIE_ACTION',
  ULTIMA_SPIAGGIA_ACTION: 'ULTIMA_SPIAGGIA_ACTION',
  AZZARDO_ACTION: 'AZZARDO_ACTION',
  SETTE_MEZZO_ACTION: 'SETTE_MEZZO_ACTION',
  // TV -> telefoni
  /** B12: `PLAY` all'AVVIA, `BACK` alla FINE — i telefoni cambiano pagina da soli. */
  CACCIA_NAV: 'CACCIA_NAV',
  /** Un bonus sta partendo: i telefoni vibrano con l'ingresso. */
  BONUS_STARTED: 'BONUS_STARTED',
  /** Il round nuovo è scelto: i telefoni lasciano subito il gioco precedente. */
  ROUND_INTRO: 'ROUND_INTRO',
  /** La TV apre una fase del Quiz musicale: brano, scelta o reveal. */
  MUSIC_PHASE: 'MUSIC_PHASE',
  /** NF-06: esito del reveal di Indovina chi con la soluzione a manche chiusa. */
  IMAGE_BLUR_REVEAL: 'IMAGE_BLUR_REVEAL',
  SHOW_QUESTION: 'SHOW_QUESTION',
  START_VOTING: 'START_VOTING',
  PLAYER_PRENOTATO: 'PLAYER_PRENOTATO',
  ROUND_ENDED: 'ROUND_ENDED',
  /** La TV apre il riepilogo del round: i telefoni mostrano i propri punti. */
  ROUND_RECAP: 'ROUND_RECAP',
  /** Il riepilogo è finito: i telefoni tornano all'attesa. */
  ROUND_RECAP_END: 'ROUND_RECAP_END',
  /** La TV mostra la classifica: i telefoni mostrano il proprio totale. */
  LEADERBOARD_SHOWN: 'LEADERBOARD_SHOWN',
  /** La classifica è chiusa: i telefoni tornano all'attesa. */
  LEADERBOARD_CLOSED: 'LEADERBOARD_CLOSED',
  BLOCKED_ERROR: 'BLOCKED_ERROR',
  BONUS_ENDED: 'BONUS_ENDED',
  ARENA_ELIMINATED: 'ARENA_ELIMINATED',
  ARENA_ENDED: 'ARENA_ENDED',
  /** La regia espelle una squadra: il telefono torna al setup. */
  PLAYER_REMOVED: 'PLAYER_REMOVED',
  /** Pausa globale: ferma timer, input e animazioni anche sui telefoni. */
  GAME_PAUSED: 'GAME_PAUSED',
  GAME_RESUMED: 'GAME_RESUMED',
  // Stato dei singoli giochi
  QUIZ_STATE: 'QUIZ_STATE',
  /** Il server arbitra la risposta del telefono e manda esito e punti. */
  QUIZ_ANSWER: 'QUIZ_ANSWER',
  TIME_BUZZER_STATE: 'TIME_BUZZER_STATE',
  ULTIMA_SPIAGGIA_STATE: 'ULTIMA_SPIAGGIA_STATE',
  AZZARDO_STATE: 'AZZARDO_STATE',
  AZZARDO_MESSAGE: 'AZZARDO_MESSAGE',
  SETTE_MEZZO_STATE: 'SETTE_MEZZO_STATE',
  TENNIS_BATTLE_STATE: 'TENNIS_BATTLE_STATE',
  CASINO_STATE: 'CASINO_STATE',
  KARAOKE_STATE: 'KARAOKE_STATE',
  CAVALLO_STATE: 'CAVALLO_STATE',
  BIGLIE_STATE: 'BIGLIE_STATE',
  /** La TV comunica se l'audio è sbloccato o bloccato dal browser. */
  AUDIO_STATE: 'AUDIO_STATE',
  // Comandi del pannello admin
  ADMIN_REQUEST_STATE: 'ADMIN_REQUEST_STATE',
  ADMIN_STATE: 'ADMIN_STATE',
  ADMIN_CONFIRM_CORRECT: 'ADMIN_CONFIRM_CORRECT',
  ADMIN_CONFIRM_WRONG: 'ADMIN_CONFIRM_WRONG',
  ADMIN_NEXT_ROUND: 'ADMIN_NEXT_ROUND',
  ADMIN_START_ROUND: 'ADMIN_START_ROUND',
  /** Rigioca il round corrente dall'inizio, azzerandone i punti. */
  ADMIN_REPLAY_ROUND: 'ADMIN_REPLAY_ROUND',
  /** Torna al round precedente e lo rigioca, azzerandone i punti. */
  ADMIN_PREVIOUS_ROUND: 'ADMIN_PREVIOUS_ROUND',
  ADMIN_NEXT_MANCHE: 'ADMIN_NEXT_MANCHE',
  ADMIN_SHOW_LEADERBOARD: 'ADMIN_SHOW_LEADERBOARD',
  /** Chiude la classifica a schermo senza aprire un nuovo round. */
  ADMIN_CLOSE_LEADERBOARD: 'ADMIN_CLOSE_LEADERBOARD',
  /** Reset completo richiesto dalla regia: la TV azzera e si ricarica. */
  ADMIN_RESET_GAME: 'ADMIN_RESET_GAME',
  ADMIN_TOGGLE_PAUSE: 'ADMIN_TOGGLE_PAUSE',
  ADMIN_SHOW_DEMO: 'ADMIN_SHOW_DEMO',
  ADMIN_HIDE_DEMO: 'ADMIN_HIDE_DEMO',
  /** Rivede l'intro della serata, anche se è già stata mostrata. */
  ADMIN_SHOW_INTRO: 'ADMIN_SHOW_INTRO',
  ADMIN_START_BONUS: 'ADMIN_START_BONUS',
  ADMIN_STOP_BONUS: 'ADMIN_STOP_BONUS',
  /** Q-01: riapre il bonus corrente dopo un blocco, senza toccare i punti. */
  ADMIN_RESTART_BONUS: 'ADMIN_RESTART_BONUS',
  /** Karaoke: il presentatore promuove o boccia le frasi cantate. */
  ADMIN_KARAOKE_RESULT: 'ADMIN_KARAOKE_RESULT',
  /** Q-05: chiude la pausa d'atto e mostra la flash di ripresa. */
  ADMIN_RESUME_ACT: 'ADMIN_RESUME_ACT',
  /** Q-05: timer della pausa d'atto, 0 = nessun conto alla rovescia. */
  ADMIN_ACT_PAUSE_SECONDS: 'ADMIN_ACT_PAUSE_SECONDS',
  CHRISTMAS_TOGGLE: 'CHRISTMAS_TOGGLE',
} as const;

export type WsAction = (typeof WsAction)[keyof typeof WsAction];
