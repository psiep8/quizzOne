import type { GameModeType } from './game-mode-type';
import { WHEEL_MANCHE_POINTS } from './wheel-scoring';

/**
 * Punteggi ufficiali della serata: fonte unica per manuale, demo, README, PDF e
 * pannello admin. I numeri stanno qui come costanti e i motori di gioco le
 * importano: un test controlla che la tabella e i motori non divergano.
 */
/** Pausa fra la scadenza del tempo e il reveal: la sala respira. */
export const REVEAL_DELAY_MS = 3000;

export interface ScoringRule {
  correct: string;
  wrong: string;
  missed: string;
  note: string;
}

/** Numero con il segno tipografico: −500, +300, 0. */
export function signedPoints(value: number): string {
  if (value === 0) return '0';
  return `${value < 0 ? '−' : '+'}${Math.abs(value)}`;
}

/** Quiz: quattro manche, dal massimo pieno al malus pieno. */
export const QUIZ_ROUND_MAX = 1000;
export const QUIZ_ROUND_MIN = -1000;

/**
 * Musica: un round sono cinque manche (cinque brani sullo stesso tema).
 * Ogni brano vale 200 punti in qualunque punto dei trenta secondi di ascolto.
 * Una risposta sbagliata a voce costa 50 punti: la regia giudica il brano,
 * il titolo o l'autore; chi sbaglia chiude la manca per quella squadra.
 */
export const MUSIC_FIRST_LISTEN_POINTS = 200;
export const MUSIC_WRONG_PENALTY = -50;
/** Cinque manche: il round va da −250 a +1000, la partita da −1000 a +4000. */
export const MUSIC_ROUND_MAX = 1000;
export const MUSIC_ROUND_MIN = MUSIC_WRONG_PENALTY * 5;
export const MUSIC_GAME_MAX = 4000;
export const MUSIC_GAME_MIN = MUSIC_ROUND_MIN * 4;
/** Punti del brano: 200 se è giusto, −50 se è sbagliato. */
export function musicPointsFor(_listen: number, isCorrect: boolean): number {
  return isCorrect ? MUSIC_FIRST_LISTEN_POINTS : MUSIC_WRONG_PENALTY;
}

/**
 * Indovina chi: quattro manche, una per ambito della banca Celebrità.
 * Ogni manche vale ±500 in proporzione al tempo rimasto; il round va da
 * −2000 a +2000.
 */
export const IMAGE_BLUR_MANCHE_POINTS = [500, 500, 500, 500] as const;
export const IMAGE_BLUR_MANCHE_CATEGORIES = [
  'Arte, Letteratura, Storia, Scienza',
  'Musica',
  'Cinema, TV, Spettacolo, Attualità',
  'Sport, Motori',
] as const;

/** Timeline: una tabella per ogni formato della serata. */
export const TIMELINE_POSITION_POINTS_BY_SIZE = {
  4: [-200, -100, 0, 100, 200],
  6: [-200, -100, -50, 0, 100, 200, 300],
  8: [-200, -200, -100, -50, 0, 100, 200, 300, 400],
} as const;

/** Formato storico a otto posti: resta il riferimento per manuale e vecchi test. */
export const TIMELINE_POSITION_POINTS = TIMELINE_POSITION_POINTS_BY_SIZE[8];

/** Tabella dei punti per il numero di carte del round. */
export function timelinePositionPoints(size: number): readonly number[] {
  return TIMELINE_POSITION_POINTS_BY_SIZE[size as keyof typeof TIMELINE_POSITION_POINTS_BY_SIZE]
    ?? TIMELINE_POSITION_POINTS_BY_SIZE[8];
}

/** Punti per posti giusti su un mazzo di `size` carte. */
export function timelinePointsFor(correctPairs: number, size: number): number {
  const table = timelinePositionPoints(size);
  return table[Math.max(0, Math.min(table.length - 1, Math.round(correctPairs)))];
}

/** Tabella leggibile: `0 → −200 · 1 → −100 · …`. */
export function timelinePointsText(size: number): string {
  return timelinePositionPoints(size)
    .map((points, index) => `${index} → ${signedPoints(points)}`)
    .join(' · ');
}

export const TIME_BUZZER_FIRST = 300;
export const TIME_BUZZER_LAST = -200;
export const TIME_BUZZER_PERFECT = 600;
/** "Tempo perfetto": errore entro 50 ms. */
export const TIME_BUZZER_PERFECT_MS = 50;

export const BOMBA_PEAK = -500;
export const BOMBA_ROUND_STEP = 10;

export const SPEED_RUSH_FIRST = 800;
export const SPEED_RUSH_LAST = -400;

export const TENNIS_WIN = 300;
export const TENNIS_LOSS = -200;

export const BIGLIE_FIRST = 500;
export const BIGLIE_LAST = -400;

export const CASINO_SPINS = 3;
export const CASINO_FIVE_MANCHES = 5;
export const BONUS_CASINO_COLOR_POINTS = 100;
export const BONUS_CASINO_DOZEN_POINTS = 200;
export const BONUS_CASINO_PARITY_POINTS = 100;
export const BONUS_CASINO_HIGH_LOW_POINTS = 100;
export const BONUS_CASINO_NUMBER_POINTS = 1000;
export const BONUS_CASINO_FIVE_POINTS = [
  BONUS_CASINO_COLOR_POINTS,
  BONUS_CASINO_DOZEN_POINTS,
  BONUS_CASINO_PARITY_POINTS,
  BONUS_CASINO_HIGH_LOW_POINTS,
  BONUS_CASINO_NUMBER_POINTS,
] as const;

/**
 * §4 / D-3 — il Casino dell'atto 5 ha sette manche: le quattro di
 * configurazione (colore, dozzina, parità, alto/basso) più tre «numero secco».
 * Il numero si sceglie una volta sola, prima delle tre girate, e paga 1000 una
 * volta sola anche se esce più di una volta (BONUS_CASINO_NUMBER_POINTS).
 */
export const CASINO_MANCHES = 7;
export const CASINO_NUMBER_MANCHES = 3;
/** Punti delle quattro manche di configurazione, nell'ordine in cui si giocano. */
export const CASINO_CONFIG_MANCHES_POINTS = [
  BONUS_CASINO_COLOR_POINTS,
  BONUS_CASINO_DOZEN_POINTS,
  BONUS_CASINO_PARITY_POINTS,
  BONUS_CASINO_HIGH_LOW_POINTS,
] as const;

/** Punti di una manche di configurazione (1-based); 0 alle manche del numero. */
export function casinoManchePoints(manche: number, hit: boolean): number {
  if (!hit || manche < 1 || manche > CASINO_CONFIG_MANCHES_POINTS.length) return 0;
  return CASINO_CONFIG_MANCHES_POINTS[manche - 1];
}

/**
 * Punteggio del Casino a sette manche: le quattro di configurazione più il
 * numero beccato, che paga una volta sola. Massimo 1500 (100 + 200 + 100 +
 * 100 + 1000), zero se non si azzecca nulla.
 */
export function casinoSevenManchesPoints(
  configManches: readonly boolean[],
  numberHit: boolean,
): number {
  let total = 0;
  for (let index = 0; index < CASINO_CONFIG_MANCHES_POINTS.length; index += 1) {
    if (configManches[index] === true) total += CASINO_CONFIG_MANCHES_POINTS[index];
  }
  if (numberHit) total += BONUS_CASINO_NUMBER_POINTS;
  return total;
}

/**
 * §4 / D-2 — Caccia al tesoro: **solo bonus, nessun malus**. Ogni tesoro
 * raccolto vale 100 (posto scontato), 200 (un po' più impegnativo) o 500
 * (molto raro); i punti sono cumulabili e mai negativi. In mappa ci sono due
 * premi per partecipante, e i premi non raccolti alla scadenza si perdono.
 */
export const CACCIA_TREASURE_POINTS = { scontato: 100, impegnativo: 200, raro: 500 } as const;
export type CacciaTreasure = keyof typeof CACCIA_TREASURE_POINTS;
export const CACCIA_PRIZES_PER_PLAYER = 2;

/** Valore di un tesoro raccolto; un tipo sconosciuto vale 0, mai meno. */
export function cacciaTreasurePoints(kind: CacciaTreasure): number {
  return CACCIA_TREASURE_POINTS[kind] ?? 0;
}

/** Punti di squadra: la somma dei tesori raccolti, senza malus. */
export function cacciaTeamPoints(collected: readonly CacciaTreasure[]): number {
  return collected.reduce((total, kind) => total + cacciaTreasurePoints(kind), 0);
}

/** Quanti premi disegnare sulla mappa: due per partecipante. */
export function cacciaPrizesFor(players: number): number {
  return Math.max(0, Math.floor(players)) * CACCIA_PRIZES_PER_PLAYER;
}
export const BONUS_KARAOKE_MANCHE_POINTS = [100, 150, 200, 250, 300] as const;
export const BONUS_KARAOKE_SECONDS = 30;
export const BONUS_KARAOKE_BUZZ_SECONDS = 30;
/** Finestra di scelta dei bonus, in secondi. */
export const BONUS_CHOICE_SECONDS = 10;

export const SCORING_RULES: Record<GameModeType, ScoringRule> = {
  QUIZ: {
    correct: 'fino a +1000 in 4 manches',
    wrong: `−quota × tempo rimasto (fino a −1000 nel round)`,
    missed: '0 (nessun malus)',
    note: `Il round vale 1000 punti in tutto, divisi fra le quattro manches dal peso della difficoltà (facile 1, media 2, difficile 3): l'ultima manche prende il resto, così la somma resta esattamente 1000. Ogni manche dura 15 secondi e la quota scala col tempo: rispondere subito vale il tetto, all'ultimo secondo zero. La sbagliata toglie la stessa quota scalata, quindi il round va da −1000 a +1000; chi non risponde prende 0. Il voto lo registra il server (QuizService).`,
  },
  IMAGE_BLUR: {
    correct: IMAGE_BLUR_MANCHE_POINTS.map((points) => `+${points}`).join(' / ') + ' secondo la manche',
    wrong: IMAGE_BLUR_MANCHE_POINTS.map((points) => `−${points}`).join(' / ') + ' secondo la manche',
    missed: '0 (nessun malus)',
    note: `Quattro manche da 45 secondi, una per ambito: ${IMAGE_BLUR_MANCHE_CATEGORIES.join(' · ')}. Ogni manche vale ${IMAGE_BLUR_MANCHE_POINTS.map(signedPoints).join(' / ')} in proporzione al tempo rimasto: prima si prenota, più punti vale. Le quattro manche si sommano, da −${IMAGE_BLUR_MANCHE_POINTS.reduce((a, b) => a + b, 0)} a +${IMAGE_BLUR_MANCHE_POINTS.reduce((a, b) => a + b, 0)}.`,
  },
  MUSIC: {
    correct: `${signedPoints(MUSIC_FIRST_LISTEN_POINTS)} per brano`,
    wrong: `${signedPoints(MUSIC_WRONG_PENALTY)} (brano, titolo o autore sbagliato a voce; chiude la manca per quella squadra)`,
    missed: '0 (nessun malus)',
    note: `Quattro round da cinque manche: ogni round ha un tema e cinque brani, uno per manca. Ogni brano si ascolta per 30 secondi di fila e si può prenotare in qualsiasi momento: nei primi 8 secondi è molto storpiato, si apre fino a 20 e torna pulito entro 28-30. La risposta giusta vale ${signedPoints(MUSIC_FIRST_LISTEN_POINTS)} in qualunque punto dell'ascolto; una risposta sbagliata a voce (brano, titolo o autore) costa ${signedPoints(MUSIC_WRONG_PENALTY)} e chiude la manca per quella squadra. Il round va da ${signedPoints(MUSIC_ROUND_MIN)} a ${signedPoints(MUSIC_ROUND_MAX)}, la partita da ${signedPoints(MUSIC_GAME_MIN)} a ${signedPoints(MUSIC_GAME_MAX)}: è la più pesante della serata.`,
  },
  WHEEL_OF_FORTUNE: {
    correct: `+${WHEEL_MANCHE_POINTS} × tempo rimasto / 60 per manche`,
    wrong: `−${WHEEL_MANCHE_POINTS} × tempo rimasto / 60 per manche`,
    missed: '0 (nessun malus)',
    note: 'Due manche da 60 secondi, un proverbio ciascuna: le lettere si aprono nel tempo con estrazione guidata, vocale e lettera ripetuta entro le prime tre. Chi prenota prima rischia meno. Il round va da −1000 a +1000.',
  },
  TIMELINE: {
    correct: `${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[4][4])} con 4 posti su 4, ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[6][6])} con 6 su 6, ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[8][8])} con 8 su 8`,
    wrong: `${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[8][1])} con 1 o 0 posti giusti`,
    missed: '0 (nessun malus)',
    note: `Quattro eventi all'atto 2, sei all'atto 4, otto all'atto 5. 4 posti: ${timelinePointsText(4)}. 6 posti: ${timelinePointsText(6)}. 8 posti: ${timelinePointsText(8)}.`,
  },
  TIME_BUZZER: {
    correct: `${signedPoints(TIME_BUZZER_FIRST)} al primo di manche, ${signedPoints(TIME_BUZZER_PERFECT)} col tempo perfetto`,
    wrong: `${signedPoints(TIME_BUZZER_LAST)} all'ultimo di manche`,
    missed: `${signedPoints(TIME_BUZZER_LAST)}: chi non preme è ultimo della manche`,
    note: `Due round da tre manche, senza tagli e con tutte le squadre in gioco: punti per distanza dal bersaglio (${signedPoints(TIME_BUZZER_FIRST)} al primo, ${signedPoints(TIME_BUZZER_LAST)} all'ultimo) e ${signedPoints(TIME_BUZZER_PERFECT)} a chi centra il tempo con errore ≤ ${TIME_BUZZER_PERFECT_MS} ms. I punti si sommano fra le manche.`,
  },
  BOMBA: {
    correct: '0: l’affermazione vera ti tiene in vita',
    wrong: `−round10(500 × bombe rimaste / bombe iniziali): ${signedPoints(BOMBA_PEAK)} alla prima con 4 bombe`,
    missed: 'fuori dal round: malus come una bomba',
    note: `Solo malus, nessun bonus: chi prende una bomba esce dal round e il malus si scala dal totale anche sotto zero. Il malus è −round10(500 × bombe rimaste / bombe iniziali), con «rimaste» che conta anche la bomba appena presa: 4 bombe → ${signedPoints(BOMBA_PEAK)}, −380, −250, −130. Chi si salva prende 0; chi non sceglie in tempo è fuori come se avesse preso una bomba. Se sul tabellone restano solo bombe il round non si chiude: il prossimo tavolo ne sceglie una, che si disinnesca senza malus, e il round finisce lì. Il malus spetta solo a chi sceglie una bomba avendo ancora una casella sicura.`,
  },
  SPEED_RUSH: {
    correct: `${signedPoints(SPEED_RUSH_FIRST)} al primo`,
    wrong: '0: la corsia arretra',
    missed: `${signedPoints(SPEED_RUSH_LAST)}: chi non arriva si classifica per progresso`,
    note: `Piazzamento puro: ${signedPoints(SPEED_RUSH_FIRST)} al primo, ${signedPoints(SPEED_RUSH_LAST)} all'ultimo, zero a metà se N è dispari. Gli arrivati sono ordinati per tempo d'arrivo; i non arrivati per progresso decrescente, a pari progresso conta chi lo ha raggiunto prima. Pari progresso e stesso istante: posto condiviso e punti medi dei posti occupati. Il punteggio lo calcola il server.`,
  },
  TENNIS_BATTLE: {
    correct: `${signedPoints(TENNIS_WIN)} a chi vince la partita`,
    wrong: `${signedPoints(TENNIS_LOSS)} a chi la perde`,
    missed: '0: chi riposa',
    note: 'Tre round da quattro campi. Chi vince la partita prende 300, chi la perde −200: niente punti per il set e nessun premio di rincalzo. Chi riposa resta a zero.',
  },
  AZZARDO: {
    correct: '+50 × quota × copertura per fiche giusta (1 risposta ×1,0 · 2 ×0,9 · 3 ×0,7 · 4 ×0,67), al massimo +500 a manche',
    wrong: '−50 × fiche sbagliate × 100/80/60/40%, al massimo −500 a manche se la giusta resta vuota, −450 con una fiche, −400 con due o più',
    missed: 'fino a −500: chi non completa le 12 fiches non gioca la manche',
    note: 'Otto manche numeriche, due giri da quattro categorie (celebrità, canzoni, paesi, storia), con dodici fiches da 50 punti per manche, tutte da puntare. La puntata vale solo con tutte e 12 le fiches: il contatore grande mostra N/12 e non c’è tasto CONFERMA; a 12/12 c’è una pausa di 1,5 secondi con barra e ANNULLA, poi l’invio è automatico, mentre togliere una fiche annulla l’invio. Con meno di 12 fiches a scadenza la squadra non gioca la manche (played: false) e paga la penalità di chi non punta, fino a 500 punti. Le fiches giuste pagano 50 × quota (×2 facile, ×3 media, ×4 difficile) × copertura (1 risposta ×1,0 · 2 ×0,9 · 3 ×0,7 · 4 ×0,67); se la giusta non è la puntata più alta, la vincita scende di 100 per ogni fiche di scarto dalla seconda. Le sbagliate perdono 50 × fiche × 100/80/60/40%, senza moltiplicatore, con la scala che riparte a ogni giro. La perdita si ferma a 500 con la giusta vuota, a 450 con una fiche e a 400 con due o più. Tetti: +500 e −500 a manche (ma −450 con una fiche e −400 con due o più), +4000 e −4000 per round.',
  },
  ULTIMA_SPIAGGIA: {
    correct: '+100 / +200 / +300 / +400 / +500',
    wrong: '−100 / −200 / −300 / −400 / −500',
    missed: '−livello impegnato (anche senza risposta)',
    note: 'Ultima spiaggia: una categoria per occorrenza, ogni livello 100-500 si consuma una volta per squadra in tutta la partita; la sbagliata costa tutto il livello, come la giusta lo paga. Chi non sceglie il livello prende il più basso rimasto e gioca comunque la domanda: se sbaglia o non risponde, paga quel livello.',
  },
  BIGLIE: {
    correct: `${signedPoints(BIGLIE_FIRST)} al primo di gara, poi a scalare`,
    wrong: `${signedPoints(BIGLIE_LAST)} all'ultimo di gara`,
    missed: '0 (nessuna penalità)',
    note: `Quattro round, due gare per round, tutti corrono: ${signedPoints(BIGLIE_FIRST)} al primo, ${signedPoints(BIGLIE_LAST)} all'ultimo, 0 a metà se N è dispari. I punti si sommano fra le due gare e fra i round.`,
  },
  ARENA: {
    correct: '+10 a risposta',
    wrong: '−10 a risposta',
    missed: '0 (nessun malus)',
    note: 'Vero/Falso continuo per 130 secondi: ogni risposta giusta vale +10, ogni risposta sbagliata −10. Il piazzamento finale non assegna punti; dopo 20 secondi il cerchio si stringe e chi resta fuori è eliminato. Verso il centro il passo avanti è sempre più corto e un errore allontana di più.',
  },
};

/** I bonus non sono modalità della scaletta: hanno regole proprie. */
export const BONUS_SCORING: Record<string, ScoringRule> = {
  BONUS_KARAOKE: {
    correct: `+${BONUS_KARAOKE_MANCHE_POINTS[0]} alla prima manche, poi +${BONUS_KARAOKE_MANCHE_POINTS.slice(1).join(' / +')}`,
    wrong: '0',
    missed: '0: il microfono resta libero',
    note: `Cinque manche da una clip di ${BONUS_KARAOKE_SECONDS} secondi: la musica si ferma a fine riga, senza preavviso. Il primo tavolo che prenota prende il microfono fisico e canta le frasi successive; la regia dice CORRETTO o SBAGLIATO. Sbagliare non toglie punti e riapre le prenotazioni. Massimo +${BONUS_KARAOKE_MANCHE_POINTS.reduce((a, b) => a + b, 0)}.`,
  },
  BONUS_CASINO_FIVE: {
    correct: `+${BONUS_CASINO_FIVE_POINTS[0]} colore, +${BONUS_CASINO_FIVE_POINTS[1]} dozzina, +${BONUS_CASINO_FIVE_POINTS[2]} parità, +${BONUS_CASINO_FIVE_POINTS[3]} alto/basso, +${BONUS_CASINO_FIVE_POINTS[4]} numero (massimo +${BONUS_CASINO_FIVE_POINTS.reduce((a, b) => a + b, 0)})`,
    wrong: '0',
    missed: '0: chi non sceglie resta a zero',
    note: `Cinque manche, una girata per manche: colore (${BONUS_CASINO_FIVE_POINTS[0]}), dozzina (${BONUS_CASINO_FIVE_POINTS[1]}), parità (${BONUS_CASINO_FIVE_POINTS[2]}), alto/basso (${BONUS_CASINO_FIVE_POINTS[3]}), numero secco (${BONUS_CASINO_FIVE_POINTS[4]}). Sullo zero il banco incassa.`,
  },
  BONUS_SETTE_E_MEZZO: {
    correct: '+500 a chi batte il banco, +1000 col sette e mezzo naturale',
    wrong: '0: la sconfitta non toglie nulla',
    missed: '0; il pareggio è del banco',
    note: 'Una sola mano, un turno per squadra: il banco chiama carte finché non vi batte e vince i pareggi. Il premio del bar lo consegnano barista e presentatore; la vittoria vale 500 punti, il naturale 1000.',
  },
  BONUS_CASINO_PARITY: {
    correct: `+${BONUS_CASINO_PARITY_POINTS} sulla parità giusta`,
    wrong: '0',
    missed: '0',
    note: 'Una girata: pari o dispari. Lo zero è del banco.',
  },
  BONUS_CASINO_HIGH_LOW: {
    correct: `+${BONUS_CASINO_HIGH_LOW_POINTS} su alto o basso`,
    wrong: '0',
    missed: '0',
    note: 'Una girata: basso 1-18, alto 19-36. Lo zero è del banco.',
  },
  BONUS_CAVALLO: {
    correct: 'premio del bar al vincitore, nessun punto',
    wrong: '0',
    missed: '0',
    note: 'Otto domande flash, ognuna sulla categoria scelta dalla sua squadra: vince chi ha più risposte giuste; a pari punti chi chiude prima le otto domande, se nessuna le chiude la prima in elenco; con zero risposte giuste il premio non viene assegnato. Il premio lo gestiscono barista e presentatore; l’app non assegna punti.',
  },
  BONUS_CASINO_NUMBER: {
    correct: `${signedPoints(BONUS_CASINO_NUMBER_POINTS)} al numero beccato, una volta sola (massimo ${signedPoints(BONUS_CASINO_NUMBER_POINTS)})`,
    wrong: '0',
    missed: '0',
    note: `Un numero da 0 a 36 scelto una volta in ${BONUS_CHOICE_SECONDS} secondi e tenuto per tutte e tre le girate. Chi ha scelto il numero che esce prende ${BONUS_CASINO_NUMBER_POINTS} punti una volta sola: se esce di nuovo in una girata successiva non paga il doppio.`,
  },
  BONUS_CASINO: {
    correct: `+${BONUS_CASINO_COLOR_POINTS} colore, +${BONUS_CASINO_DOZEN_POINTS} dozzina, +${BONUS_CASINO_PARITY_POINTS} parità, +${BONUS_CASINO_HIGH_LOW_POINTS} alto/basso, +${BONUS_CASINO_NUMBER_POINTS} numero (massimo +${casinoSevenManchesPoints([true, true, true, true], true)})`,
    wrong: '0',
    missed: '0: chi non sceglie resta a zero',
    note: `D-3: sette manche, le quattro di configurazione più tre «numero secco». Il numero da 0 a 36 si sceglie una volta in ${BONUS_CHOICE_SECONDS} secondi, prima delle tre girate, e paga ${BONUS_CASINO_NUMBER_POINTS} una volta sola. Massimo +${casinoSevenManchesPoints([true, true, true, true], true)}.`,
  },
  BONUS_CACCIA: {
    correct: `+${CACCIA_TREASURE_POINTS.scontato} / +${CACCIA_TREASURE_POINTS.impegnativo} / +${CACCIA_TREASURE_POINTS.raro} per tesoro raccolto`,
    wrong: '0: la Caccia non toglie punti',
    missed: '0: il tesoro non raccolto si perde, non si paga',
    note: `D-2: solo bonus, nessun malus. I punti sono cumulabili e mai negativi; in mappa ci sono ${CACCIA_PRIZES_PER_PLAYER} premi per partecipante e i premi non raccolti alla scadenza si perdono.`,
  },
};

export function scoringRuleFor(type: string | null | undefined): ScoringRule | null {
  if (!type) return null;
  return (SCORING_RULES as Record<string, ScoringRule>)[type]
    ?? BONUS_SCORING[type]
    ?? null;
}
