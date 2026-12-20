import { BONUS_LABELS, BONUS_TYPES, BonusType } from '../enums/bonus-type';
import { GameModeType } from '../enums/game-mode-type';
import {
  BIGLIE_FIRST,
  BIGLIE_LAST,
  BONUS_KARAOKE_BUZZ_SECONDS,
  BONUS_KARAOKE_MANCHE_POINTS,
  BONUS_KARAOKE_SECONDS,
  BOMBA_PEAK,
  CASINO_SPINS,
  IMAGE_BLUR_MANCHE_CATEGORIES,
  IMAGE_BLUR_MANCHE_POINTS,
  MUSIC_FIRST_LISTEN_POINTS,
  MUSIC_GAME_MAX,
  MUSIC_ROUND_MAX,
  MUSIC_WRONG_PENALTY,
  ScoringRule,
  SPEED_RUSH_FIRST,
  SPEED_RUSH_LAST,
  TENNIS_LOSS,
  TENNIS_WIN,
  TIMELINE_POSITION_POINTS_BY_SIZE,
  signedPoints,
  TIME_BUZZER_LAST,
  TIME_BUZZER_PERFECT,
  TIME_BUZZER_PERFECT_MS,
  scoringRuleFor,
} from '../models/scoring-rules';
import {
  ACT_DECKS,
  BONUS_AFTER_ACT,
  DETAILED_LEADERBOARD_ROUNDS,
  QUICK_LEADERBOARD_ROUNDS,
  ROUNDS_PER_ACT,
  TOTAL_ROUNDS,
  occurrencesOf,
  scheduledModes,
} from '../schedule';

/**
 * Contenuti del manuale sul telefono.
 *
 * I testi dei singoli giochi sono scrittura editoriale, ma tutti i numeri
 * vengono da `SCORING_RULES` e dalla scaletta condivisa: nessun punteggio o
 * conteggio di round è copiato a mano. Il test `manual-content.spec.ts`
 * fallisce se una modalità della scaletta resta senza scheda o se un numero
 * non corrisponde più alle regole.
 */

export interface ManualEntry {
  kind: 'GAME' | 'BONUS';
  /** Chiave della regola: GameModeType oppure BONUS_* per `scoringRuleFor`. */
  key: string;
  name: string;
  icon: string;
  summary: string;
  objective: string;
  phone: string[];
  tip: string;
  scoring: ScoringRule;
}

export interface ManualGame extends ManualEntry {
  kind: 'GAME';
  occurrences: number;
}

export interface ManualBonus extends ManualEntry {
  kind: 'BONUS';
  /** Atto dopo il quale arriva il bonus (1-based), se automatico. */
  afterAct: number | null;
}

interface EntryCopy {
  name: string;
  icon: string;
  summary: string;
  objective: string;
  phone: string[];
  tip: string;
}

const GAME_COPY: Record<GameModeType, EntryCopy> = {
  QUIZ: {
    name: 'QUIZ',
    icon: '🧠',
    summary: 'Quattro manche da quindici secondi a scelta multipla: il tempo decide quanto vale la risposta.',
    objective: 'Rispondere correttamente a quattro domande con quattro opzioni; la TV mostra domanda e countdown.',
    phone: [
      'Tocca A, B, C o D: un solo invio per manche.',
      'Non c’è una prenotazione: rispondi e attendi la TV.',
      'Il telefono si blocca dopo la scelta.',
    ],
    tip: 'Rispondi subito: la risposta esatta vale meno con i secondi che passano, e la sbagliata costa la stessa quota, sempre meno con il tempo. Il round va da −1000 a +1000.',
  },
  IMAGE_BLUR: {
    name: 'INDOVINA CHI',
    icon: '🕵️',
    summary: `Quattro manche da 45 secondi, una per ambito: ${IMAGE_BLUR_MANCHE_CATEGORIES.join(', ')}.`,
    objective: 'Riconoscere il personaggio nella foto sfocata di ogni manche; prima prenoti, più punti vale la risposta.',
    phone: [
      'Tocca PRENOTATI quando riconosci il personaggio.',
      'Un indizio ogni 15 secondi: vita, film, carriera, curiosità.',
      'Dì la risposta al presentatore: la conferma arriva dalla regia.',
      'Il telefono si blocca dopo la prenotazione e si riarma alla manche successiva.',
    ],
    tip: `Quattro manche da 45 secondi: ${IMAGE_BLUR_MANCHE_POINTS.map((points) => points).join(', ')}, sempre in proporzione al tempo rimasto. In tutto il round il massimo è ${IMAGE_BLUR_MANCHE_POINTS.reduce((a, b) => a + b, 0)}. Non aspettare che la foto sia nitida: il tempo rimasto moltiplica i punti.`,
  },
  MUSIC: {
    name: 'INDOVINA LA CANZONE',
    icon: '🎵',
    summary: 'Quattro round da cinque manche: un tema, cinque brani. Ogni brano si ascolta per 30 secondi di fila; sbagliare la risposta a voce costa 50 punti.',
    objective: 'Riconoscere cinque brani dello stesso tema, uno per manca. Nei primi 8 secondi il brano è molto storpiato, si apre fino a 20 e torna pulito entro 28-30; si prenota quando lo si riconosce. Se il brano, il titolo o l’autore è sbagliato, la squadra perde 50 punti e chiude la manca.',
    phone: [
      'Ascolta il brano: dura 30 secondi di fila, senza pause.',
      'Tocca PRENOTA E RISPONDI quando riconosci la canzone: si può fare in qualsiasi momento.',
      'Dì brano, titolo o artista al presentatore: la TV svela brano, anno e copertina. Sbagliare costa 50 punti.',
    ],
    tip: `${MUSIC_FIRST_LISTEN_POINTS} punti per brano giusto, in qualunque punto dei 30 secondi. Una risposta sbagliata a voce costa ${Math.abs(MUSIC_WRONG_PENALTY)} punti e chiude la manca per quella squadra. Il round va da −250 a ${MUSIC_ROUND_MAX}, la partita da −1000 a ${MUSIC_GAME_MAX}: è la più pesante della serata.`,
  },
  WHEEL_OF_FORTUNE: {
    name: 'RUOTA DELLA FORTUNA',
    icon: '🎡',
    summary: 'Due manche da 60 secondi, un proverbio ciascuna: prenota e risolvi.',
    objective: 'Indovinare il proverbio di ogni manche mentre le lettere si aprono in TV.',
    phone: [
      'Tocca PRENOTA E RISPONDI quando pensi di averla.',
      'Dì la soluzione al presentatore.',
      'La TV continua ad aprire le lettere durante il round.',
    ],
    tip: 'Due manche, un proverbio ciascuna: prenota quando la frase è abbastanza scoperta, non all’ultimo secondo.',
  },
  TIMELINE: {
    name: 'TIMELINE',
    icon: '🕰️',
    summary: 'Quattro, sei o otto date da ordinare dal passato al presente, tutti sulla stessa scala.',
    objective: 'Ordinare le carte in TV dal più antico al più recente; l’ordine iniziale è già una risposta valida.',
    phone: [
      'Trascina le carte per correggere l’ordine.',
      'L’ordine viene inviato da solo: puoi sistemarlo fino allo scadere.',
      'La soluzione e i punti arrivano al reveal.',
    ],
    tip: `All'atto 2 ci sono 4 eventi (4 posti ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[4][4])}), all'atto 4 ci sono 6 eventi, all'atto 5 ci sono 8 eventi (8 posti ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[8][8])}). Conta la posizione esatta: con 0 posti si paga ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[8][0])}.`,
  },
  TIME_BUZZER: {
    name: 'TIME BUZZER',
    icon: '⏱️',
    summary: 'Ferma il cronometro al momento giusto: tre manche da venti secondi, tutte le squadre in gioco.',
    objective: 'Fermare il tempo il più vicino possibile al bersaglio segreto, tra 5 e 20 secondi.',
    phone: [
      'Il cronometro parte da solo al segnale: tocca STOP quando pensi sia giusto.',
      'Non c’è un cronometro sul telefono: vai a sensazione.',
      'Tutti giocano tutte e tre le manche: non si esce mai.',
      'Chi non preme è ultimo della manche e prende il malus dell’ultimo posto.',
    ],
    tip: `Il primo prende +300, l’ultimo ${TIME_BUZZER_LAST}, il posto di mezzo 0. Chi centra il bersaglio entro ${TIME_BUZZER_PERFECT_MS} ms prende +${TIME_BUZZER_PERFECT} al posto dei 300.`,
  },
  BOMBA: {
    name: 'BOMBA',
    icon: '💣',
    summary: 'Un tabellone, un turno a testa e circa due bombe ogni cinque tavoli.',
    objective: 'Scegliere caselle vere ed evitare le bombe; il tabellone è sul server e la TV lo mostra.',
    phone: [
      'Prima del primo turno hai 30 secondi per leggere l’argomento: le caselle si aprono al via.',
      'Tocca una casella solo quando la TV indica il tuo turno.',
      'Casella vera: 0 punti e il turno passa.',
      `Bomba: fuori dal round, con un malus che parte da ${BOMBA_PEAK} e scende con le bombe rimaste: si scala dal totale anche sotto zero.`,
      'Se scade il tempo senza scegliere sei fuori come se avessi preso una bomba.',
      'Durante l’ondata le caselle restano coperte: la bomba esplode subito, il resto degli esiti si scopre alla fine.',
    ],
    tip: 'Le caselle vere non danno punti: servono solo a restare in vita. La prima bomba costa più delle ultime e chi si salva prende 0.',
  },
  SPEED_RUSH: {
    name: 'SPEED RUSH',
    icon: '⚡',
    summary: 'Fino a 150 secondi di risposte lampo: al primo arrivo partono 20 secondi di conto alla rovescia.',
    objective: 'Rispondere al maggior numero di prove (matematica, colori, bandiere, parole, traduzioni) e arrivare tra i primi.',
    phone: [
      'Tocca la risposta giusta il prima possibile.',
      'Ogni errore fa arretrare la corsia.',
      'La corsia avanza di poco: servono circa 28 risposte giuste per il traguardo.',
      'Le prove non si ripetono e diventano più difficili man mano che avanzi.',
      'La TV mostra solo le corsie: le domande sono sul telefono.',
      'Senza arrivi la corsa chiude dopo 150 secondi; al primo arrivo parte un conto alla rovescia di 20 secondi.',
      'Se arrivano tutti il round chiude subito; chi non è arrivato si classifica per progresso.',
    ],
    tip: `Conta il piazzamento: ${SPEED_RUSH_FIRST} al primo, ${SPEED_RUSH_LAST} all’ultimo, zero a metà se le squadre sono dispari. A pari progresso conta chi lo ha raggiunto prima; se ancora pari, stesso posto e punti medi.`,
  },
  TENNIS_BATTLE: {
    name: 'TENNIS BATTLE',
    icon: '🎾',
    summary: 'Duello a coppie su un campo con le linee regolamentari: rispondi per rimandare la pallina. Partita al meglio di tre game (vince chi ne fa due); sul 40-40 si va dritti al killer point, senza vantaggi.',
    objective: 'Vincere la sfida di tennis rispondendo alle domande quando la pallina è dalla tua parte.',
    phone: [
      'Rispondi quando la TV ti passa la pallina.',
      'Risposta giusta: rimandi la pallina; sbagliata o scaduta: punto per l’avversario (15, 30, 40).',
      'Sul 40-40 niente vantaggi: un solo punto decide il game (killer point).',
      'La partita è al meglio di tre game: chi ne vince due chiude la sfida.',
      'Hai 12 secondi per rispondere a ogni servizio.',
      'Le domande passano da facili a difficili con i tiri; la pallina arriva dritta, in diagonale, stretta, corta o a pallonetto.',
    ],
    tip: `Rispondere in fretta accorcia il tempo dell’avversario. Chi vince la partita prende +${TENNIS_WIN}, chi la perde ${signedPoints(TENNIS_LOSS)}.`,
  },
  ARENA: {
    name: 'ARENA BATTLE ROYALE',
    icon: '🏟️',
    summary: 'Battle royale a domande rapide dentro un cerchio che si chiude: più ti avvicini al centro, più il passo è corto.',
    objective: 'Restare dentro il cerchio e rispondere correttamente per avvicinarsi al centro; vicino al centro un errore allontana di molto.',
    phone: [
      'Rispondi il prima possibile: vero/falso oppure quattro opzioni.',
      'Risposta giusta +10, risposta sbagliata −10.',
      'Più ti avvicini al centro, più il passo avanti è corto; l’errore allontana di più. Se il cerchio ti supera sei eliminato.',
    ],
    tip: 'Ogni risposta giusta vale +10, ogni risposta sbagliata −10: il piazzamento finale non assegna punti. Dopo 20 secondi il cerchio si stringe; verso il centro il passo avanti è sempre più corto e l’errore allontana di più.',
  },
  ULTIMA_SPIAGGIA: {
    name: 'ULTIMA SPIAGGIA',
    icon: '🏝️',
    summary: 'Cinque livelli da 100 a 500, una volta per squadra in tutta la serata.',
    objective: 'Scegliere un livello e rispondere alla categoria estratta; ogni livello si consuma per sempre.',
    phone: [
      'Scegli un livello non ancora usato, da 100 a 500.',
      'Rispondi alla domanda del tuo livello.',
      'Giusta +livello; sbagliata o scaduta −livello.',
    ],
    tip: 'Conserva i livelli alti per quando sei sicuro: non tornano disponibili.',
  },
  AZZARDO: {
    name: 'AZZARDO',
    icon: '📊',
    summary: 'Otto manche, due giri da quattro categorie: dodici fiches da 50, quattro risposte, conta dove le concentri.',
    objective: 'Otto manche, due giri nell’ordine CELEBRITÀ, CANZONI, PAESI, STORIA. Ogni manche è una domanda numerica con quattro valori vicini. Il tavolo ha dodici fiches da 50 punti, tutte da puntare: sceglie dove rischiare, non quante fiches tenere.',
    phone: [
      'Hai 12 fiches da 50 punti. Il contatore grande mostra quante fiches sono sul tavolo: da 0/12 a 12/12.',
      'Tocca + e − per distribuire le fiches; il tocco lungo aggiunge più fiches e si ferma a 12. Non c’è un tasto CONFERMA.',
      'A 12/12 parte una pausa di 1,5 secondi con barra e ANNULLA: se non tocchi nulla la puntata parte da sola, altrimenti togli una fiche o annulla.',
      'Tutte e dodici devono finire sul tavolo: con meno di 12 fiches a fine tempo la squadra non gioca la manche e prende la penalità di chi non punta, fino a 500 punti.',
      'Copertura: 1 risposta ×1,0 · 2 ×0,9 · 3 ×0,7 · 4 ×0,67. Moltiplica solo la vincita; le sbagliate perdono 50 × fiches × 100/80/60/40%, senza copertura.',
      'Se la risposta giusta non è la puntata più alta, la vincita scende di 100 punti per ogni fiche di scarto dalla seconda: la primaria sbagliata costa.',
      'La perdita riparte da 100% a ogni giro. La perdita massima è 500 se la giusta è vuota, 450 con una fiche e 400 con due o più: −500 resta solo quando la giusta è vuota. Tetti: +500/−500 a manche, +4000/−4000 nel round; le puntate non scendono sotto i punti posseduti.',
    ],
    tip: 'Dodici su una valgono fino a +500. 4+4+4 con la giusta su una delle tre paga +20 alla prima manche; 4+4+2+2 con la giusta su una 4 chiude a 0; 3+3+3+3 perde 150. La copertura riduce il premio, non la perdita: giocare in difesa non conviene.',
  },
  BIGLIE: {
    name: 'BIGLIE',
    icon: '🎱',
    summary: 'Quattro round separati, due gare per round: una biglia per tavolo e punti in classifica.',
    objective: `Scegliere una biglia e portarla al traguardo su due delle otto piste — rally, F1, neve, acqua, vetro, sabbia, spazio, magma — scelte dal seme; ogni gara assegna ${BIGLIE_FIRST} al primo e ${BIGLIE_LAST} all’ultimo, con zero a metà se le squadre sono dispari.`,
    phone: [
      'Quando la TV chiama il tuo tavolo scegli la biglia.',
      'La biglia resta la stessa per le due gare del round.',
      'Segui le piste in TV: i punti arrivano all’ordine d’arrivo.',
    ],
    tip: 'I punti delle due gare si sommano fra loro e fra i quattro round: vincere paga, arrivare in fondo costa.',
  },
};

const BONUS_COPY: Record<BonusType, EntryCopy> = {
  KARAOKE: {
    name: 'KARAOKE',
    icon: '🎤',
    summary: 'Cinque canzoni italiane, clip da 30 secondi e microfono conteso: la musica si ferma verso metà clip, senza preavviso.',
    objective: `Leggere il testo karaoke in TV e ascoltare la clip. Verso metà clip, a fine riga, la musica si ferma: il primo tavolo che prenota prende il microfono fisico e canta le frasi successive. La regia dice CORRETTO o SBAGLIATO; sbagliare non toglie punti e riapre le prenotazioni.`,
    phone: [
      'Ascolta e leggi il testo: la clip dura 30 secondi e si ferma verso metà, a fine riga.',
      'Al silenzio tocca PRENOTA IL MICROFONO: vale il primo tocco.',
      `Canta le frasi successive al microfono del presentatore. La regia ha ${BONUS_KARAOKE_BUZZ_SECONDS} secondi per il verdetto.`,
      'Se sbagli resti fuori da quella manche; nessun malus.',
    ],
    tip: `Punti: ${BONUS_KARAOKE_MANCHE_POINTS.map((value) => `+${value}`).join(' / ')}. Massimo +${BONUS_KARAOKE_MANCHE_POINTS.reduce((a, b) => a + b, 0)}. La clip è di ${BONUS_KARAOKE_SECONDS} secondi.`,
  },
  SETTE_E_MEZZO: {
    name: 'SETTE E MEZZO',
    icon: '🃏',
    summary: 'Un turno per tavolo contro il banco della TV: carta o stai, il più vicino a SETTE E MEZZO vince.',
    objective: 'Fermarsi il più vicino possibile a SETTE E MEZZO senza sballare. Il banco gioca dopo e chiama finché non vi batte, il pareggio è suo; il naturale (7 + figura) batte tutto salvo il naturale del banco.',
    phone: [
      'Quando la TV chiama il tuo tavolo scegli CARTA o STAI.',
      'Il Re di denari è la matta: prende da sola il valore che porta la mano a SETTE E MEZZO senza sballare.',
      'La TV apre il banco alla fine della mano.',
      'Chi batte il banco riceve il premio concordato con il bar, non punti. Sconfitte e pareggi non tolgono nulla.',
    ],
    tip: 'Fermarsi alti costringe il banco a rischiare: più il vostro totale è alto, più spesso il banco sballa. Il premio lo consegnano barista e presentatore.',
  },
  CACCIA: {
    name: 'CACCIA AL TESORO',
    icon: '🗺️',
    summary: 'Un minuto di regole e cinque di mappa: i tesori valgono 100, 200 e 500 punti.',
    objective: 'Muoversi con il telefono sulla mappa della TV e passare sopra ai tesori per raccoglierli. Sopra il personaggio, la targhetta col nome cambia colore e batte più forte quando il tesoro è vicino: ghiaccio, freddo, tiepido, caldo, qui. I premi in mappa sono il doppio dei partecipanti; quelli non raccolti si perdono.',
    phone: [
      'Entra nella lobby con il personaggio scelto.',
      'Muoviti con il joystick, unico comando nella fascia sotto: il telefono manda la posizione e la TV la corregge.',
      'Guarda la targhetta col tuo nome sopra il personaggio: più si colora e più batte, più il tesoro è vicino.',
      'Passa sopra a un tesoro per raccoglierlo: sul telefono arrivano monete e «yeaaaaa».',
    ],
    tip: 'Cinque minuti di gioco e un minuto di regole. Solo punti: la Caccia non toglie nulla, e i tesori non raccolti non tornano.',
  },
  CAVALLO: {
    name: 'CAVALLO DI BATTAGLIA',
    icon: '🐎',
    summary: 'Otto domande flash, ognuna sulla categoria scelta dalla sua squadra: il vincitore riceve il premio del bar.',
    objective: 'Scegliere la propria categoria e rispondere a otto domande rapide; vince chi ha più risposte giuste. A pari punti vince chi chiude prima le otto domande; se nessuna le chiude, la prima in elenco. Se nessuna risposta è giusta, il premio non viene assegnato.',
    phone: [
      'Scegli la categoria della tua squadra.',
      'Tocca la risposta giusta: ogni esatta sale nel tabellone.',
      'La TV mostra tabellone e vincitore del bonus.',
    ],
    tip: 'Il vincitore riceve il premio concordato con il bar, non punti: lo consegnano barista e presentatore. A pari punti vince chi chiude prima le otto domande; se nessuna le chiude, la prima in elenco. Con zero risposte giuste il premio non viene assegnato.',
  },
  CASINO: {
    name: 'CASINO · 7 MANCHE',
    icon: '🎰',
    summary: 'Sette manche: colore, dozzina, parità, alto/basso, poi il numero secco su tre girate.',
    objective: 'Scegliere la casella giusta a ogni manche. Le prime quattro pagano 100 / 200 / 100 / 100; poi si sceglie un numero, una volta sola, e la ruota gira tre volte: se esce vale 1000 punti, una volta sola.',
    phone: [
      'Scegli una casella a ogni manche, entro dieci secondi.',
      'Alla quinta manche scegli un numero: resta quello per tutte e tre le girate.',
      `La pallina esce ${CASINO_SPINS} volte, con un ultimo giro di suspense.`,
      'La TV mostra numero, casella vincente e punti.',
    ],
    tip: 'Massimo +1500 se azzecchi le quattro puntate e il numero; lo zero non paga nessuno e sbagliare non toglie punti.',
  },
};

function ruleFor(key: string): ScoringRule {
  const rule = scoringRuleFor(key);
  if (!rule) throw new Error(`Manuale: regola mancante per ${key}`);
  return rule;
}

export const MANUAL_GAMES: readonly ManualGame[] = scheduledModes().map((type) => ({
  kind: 'GAME' as const,
  key: type,
  occurrences: occurrencesOf(type),
  scoring: ruleFor(type),
  ...GAME_COPY[type],
}));

export const MANUAL_BONUSES: readonly ManualBonus[] = BONUS_TYPES.map((type) => {
  const act = BONUS_AFTER_ACT.indexOf(type);
  return {
    kind: 'BONUS' as const,
    key: `BONUS_${type}`,
    afterAct: act >= 0 ? act + 1 : null,
    scoring: ruleFor(`BONUS_${type}`),
    ...BONUS_COPY[type],
  };
});

export const MANUAL_ENTRIES: readonly ManualEntry[] = [...MANUAL_GAMES, ...MANUAL_BONUSES];

const bonusActs = BONUS_AFTER_ACT
  .map((type, index) => (type ? `atto ${index + 1} ${BONUS_LABELS[type]}` : null))
  .filter((value): value is string => !!value);

export interface ManualSection {
  title: string;
  lines: string[];
}

export const MANUAL_SECTIONS: readonly ManualSection[] = [
  {
    title: 'LA SERATA',
    lines: [
      `${TOTAL_ROUNDS} round divisi in ${ACT_DECKS.length} atti da ${ROUNDS_PER_ACT}.`,
      `Classifica rapida dopo i round ${QUICK_LEADERBOARD_ROUNDS.join(', ')}; dettagliata dopo ${DETAILED_LEADERBOARD_ROUNDS.join(', ')}.`,
      `Un bonus per atto, in un round interno scelto all’inizio della serata: ${bonusActs.join(', ')}. Dopo l’atto 5 si chiude con la classifica finale.`,
    ],
  },
  {
    title: 'TELEFONO SPENTO O PAGINA CHIUSA',
    lines: [
      'Riapri /play sullo stesso browser e sulla stessa rete: la squadra riprende dal token salvato.',
      'Non cancellare i dati del sito e non cambiare browser: senza token il nome non si può riprendere da soli.',
      'Se lo schermo si blocca o esci dal browser, al ritorno il telefono resta bloccato finché il server non dice se il round è ancora aperto.',
      'Prenotazioni e risposte chiudono alla scadenza: dopo la fine del round il telefono non manda più nulla.',
    ],
  },
  {
    title: 'PAUSA E REGIA',
    lines: [
      'La regia può mettere in pausa la serata: il telefono mostra IN PAUSA e gli input sono bloccati.',
      'Durante un round il manuale non è disponibile e si chiude da solo se il round parte mentre è aperto.',
      'Nelle classifiche e tra un round e l’altro il manuale torna disponibile.',
    ],
  },
];
