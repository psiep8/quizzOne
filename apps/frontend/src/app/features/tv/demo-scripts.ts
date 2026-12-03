import { BONUS_LABELS, BONUS_TYPES, BonusType } from '../../shared/enums/bonus-type';
import { GameModeType } from '../../shared/enums/game-mode-type';
import {
  BIGLIE_FIRST,
  BIGLIE_LAST,
  BONUS_CASINO_FIVE_POINTS,
  BONUS_CASINO_NUMBER_POINTS,
  BONUS_KARAOKE_BUZZ_SECONDS,
  BONUS_KARAOKE_MANCHE_POINTS,
  BONUS_KARAOKE_SECONDS,
  BOMBA_PEAK,
  IMAGE_BLUR_MANCHE_CATEGORIES,
  IMAGE_BLUR_MANCHE_POINTS,
  CASINO_SPINS,
  MUSIC_FIRST_LISTEN_POINTS,
  MUSIC_GAME_MAX,
  MUSIC_SECOND_LISTEN_PENALTY,
  MUSIC_SECOND_LISTEN_POINTS,
  ScoringRule,
  SPEED_RUSH_FIRST,
  SPEED_RUSH_LAST,
  TENNIS_WIN,
  TIMELINE_POSITION_POINTS_BY_SIZE,
  signedPoints,
  TIME_BUZZER_FIRST,
  TIME_BUZZER_LAST,
  TIME_BUZZER_PERFECT,
  TIME_BUZZER_PERFECT_MS,
  scoringRuleFor,
} from '../../shared/models/scoring-rules';
import {
  ACT_DECKS,
  BONUS_AFTER_ACT,
  ROUNDS_PER_ACT,
  TOTAL_ROUNDS,
  occurrencesOf,
  scheduledModes,
} from '../../shared/schedule';

/**
 * Copioni delle demo TV.
 *
 * Non sono video preregistrati: sono cinque scene animate (obiettivo, telefono,
 * come si vince, come si perde, esempio) che il presentatore commenta dal vivo.
 * I punteggi delle scene e la tabella finale arrivano da `SCORING_RULES`; la
 * copertura di giochi e bonus viene dalla scaletta condivisa. Il test
 * `demo-scripts.spec.ts` fallisce se manca una demo o se un numero non
 * corrisponde più alle regole.
 */
export interface DemoScoreRow {
  label: string;
  value: string;
  tone: 'good' | 'bad' | 'neutral';
}

export interface DemoScene {
  kicker: string;
  title: string;
  lines: string[];
}

export interface DemoScript {
  key: string;
  title: string;
  icon: string;
  kind: 'INTRO' | 'GAME' | 'BONUS';
  /** La regola in una frase: sta sopra l'esempio animato, in TV. */
  ruleLine: string;
  scenes: DemoScene[];
  scoring: DemoScoreRow[];
  note: string;
  /**
   * Cosa dice e cosa fa il presentatore. Compare solo con `?regia=1`: il
   * pubblico in sala non deve leggere il copione.
   */
  presenter: string;
}

interface DemoCopy {
  title: string;
  icon: string;
  objective: string[];
  phone: string[];
  win: string[];
  lose: string[];
  example: string;
}

function ruleFor(key: string): ScoringRule {
  const rule = scoringRuleFor(key);
  if (!rule) throw new Error(`Demo: regola mancante per ${key}`);
  return rule;
}

/** La tabella della demo non è mai scritta a mano: è la regola ufficiale. */
function scoringRows(rule: ScoringRule): DemoScoreRow[] {
  return [
    { label: 'Corretto', value: rule.correct, tone: 'good' },
    { label: 'Sbagliato', value: rule.wrong, tone: 'bad' },
    { label: 'Non risposta', value: rule.missed, tone: 'neutral' },
  ];
}

function scenesFor(copy: DemoCopy, rule: ScoringRule): DemoScene[] {
  return [
    {
      kicker: 'OBIETTIVO',
      title: copy.title,
      lines: copy.objective,
    },
    {
      kicker: 'SUL TELEFONO',
      title: 'COSA FA IL TAVOLO',
      lines: copy.phone,
    },
    {
      kicker: 'COME SI VINCE',
      title: 'PUNTI CHE CONTANO',
      lines: [rule.correct, ...copy.win],
    },
    {
      kicker: 'COME SI PERDE',
      title: 'ERRORI E MALUS',
      lines: [rule.wrong, rule.missed, ...copy.lose],
    },
    {
      kicker: 'ESEMPIO',
      title: 'NUMERI VERI',
      lines: [copy.example],
    },
  ];
}

const GAME_COPY: Record<GameModeType, DemoCopy> = {
  QUIZ: {
    title: 'QUIZ',
    icon: '🧠',
    objective: [
      'Quattro domande a scelta multipla, una per manche da 15 secondi.',
      'La TV mostra la domanda e il countdown: contano la risposta esatta e il tempo.',
    ],
    phone: [
      'Tocca A, B, C o D: un solo invio per manche.',
      'Il telefono si blocca dopo la scelta.',
      'La soluzione arriva in TV al reveal.',
    ],
    win: [
      'Risposta esatta: il valore pieno della domanda, ridotto dal tempo.',
      'Il massimo complessivo delle quattro manches è 1000.',
    ],
    lose: [
      'Risposta sbagliata: toglie la quota della domanda, ridotta dal tempo.',
      'Il round va da −1000 a +1000; chi non risponde resta a 0.',
    ],
    example: 'Quattro risposte esatte a tempo zero valgono 1000 in totale; a metà tempo valgono circa la metà. Quattro errori subito valgono −1000.',
  },
  IMAGE_BLUR: {
    title: 'INDOVINA CHI',
    icon: '🕵️',
    objective: [
      'Quattro manche da 45 secondi, una per ambito: ' + IMAGE_BLUR_MANCHE_CATEGORIES.join(', ') + '.',
      'In ogni manche la foto parte sfocata e si schiarisce; un indizio ogni 15 secondi.',
      'Prenota quando riconosci il personaggio: la risposta si dice a voce.',
    ],
    phone: [
      'Tocca PRENOTATI; il telefono si blocca per quella manche.',
      'Dì il nome al presentatore: la regia conferma giusto o sbagliato.',
      'Alla manche successiva il telefono si riarma da solo.',
    ],
    win: [
      `Ogni manche vale +${IMAGE_BLUR_MANCHE_POINTS[0]}, sempre in proporzione al tempo rimasto.`,
      `Le quattro manche si sommano: il massimo del round è +${IMAGE_BLUR_MANCHE_POINTS.reduce((a, b) => a + b, 0)}.`,
    ],
    lose: [
      'Risposta sbagliata: la stessa quota della manche, in negativo.',
      'Se nessuno prenota, la manche resta a 0 e si passa alla successiva.',
    ],
    example: `Prenoti a metà tempo nella prima manche: la risposta vale circa +${Math.round(IMAGE_BLUR_MANCHE_POINTS[0] / 2)}.`,
  },
  MUSIC: {
    title: 'INDOVINA LA CANZONE',
    icon: '🎵',
    objective: [
      'Quattro round da cinque manche: ogni round ha un tema e cinque brani diversi.',
      'Primo ascolto: 4 secondi. Poi la finestra di prenotazione ad audio fermo. Secondo ascolto: 12 secondi, ripartendo da zero.',
      'Nessun filtro e nessun effetto: la difficoltà è quanta musica hai ascoltato, non come suona.',
    ],
    phone: [
      'Tocca PRENOTA E RISPONDI nella finestra di 5 secondi.',
      'Dì titolo o artista al presentatore.',
      'Dopo la risposta la TV svela titolo, artista, anno e copertina e suona il brano pulito per 8 secondi.',
    ],
    win: [`Primo ascolto +${MUSIC_FIRST_LISTEN_POINTS}, secondo +${MUSIC_SECOND_LISTEN_POINTS}.`],
    lose: [`Sbagliare al secondo ascolto costa ${Math.abs(MUSIC_SECOND_LISTEN_PENALTY)}, al primo non toglie punti.`, 'Chi non prenota resta a 0.'],
    example: `Riconosci il brano al primo ascolto: +${MUSIC_FIRST_LISTEN_POINTS}. Al secondo: +${MUSIC_SECOND_LISTEN_POINTS}. Il round vale 1000, la partita ${MUSIC_GAME_MAX}.`,
  },
  WHEEL_OF_FORTUNE: {
    title: 'RUOTA DELLA FORTUNA',
    icon: '🎡',
    objective: [
      'Due manche da 35 secondi, un proverbio ciascuna: le lettere si aprono durante la manche.',
      'Prenota e pronuncia la soluzione.',
    ],
    phone: [
      'Tocca PRENOTA E RISPONDI.',
      'Dì la frase al presentatore.',
      'La regia conferma la soluzione.',
    ],
    win: ['Risposta corretta: fino a +500 per manche, in base al tempo rimasto; il round vale fino a +1000.'],
    lose: ['Risposta sbagliata: fino a −500 per manche; il round va da −1000 a +1000.', 'Chi non prenota resta a 0.'],
    example: 'Prenoti a metà di una manche da 35 secondi: la risposta vale circa ±250; le due manche sommano il round.',
  },
  TIMELINE: {
    title: 'TIMELINE',
    icon: '🕰️',
    objective: [
      'Ordina le stesse carte in TV dal passato al presente.',
      'L’ordine iniziale è già una risposta: si trascina per correggerlo.',
    ],
    phone: [
      'Trascina le carte per cambiare l’ordine.',
      'L’invio è automatico; puoi correggere fino allo scadere.',
    ],
    win: [
      `4 eventi: 4 posti ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[4][4])}, 3 ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[4][3])}.`,
      `6 eventi: 6 posti ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[6][6])}, 5 ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[6][5])}.`,
      `8 eventi: 8 posti ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[8][8])}, 7 ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[8][7])}.`,
    ],
    lose: [
      `4 eventi: 2 posti 0, 1 ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[4][1])}, 0 ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[4][0])}.`,
      `6 eventi: 2 posti ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[6][2])}, 1 ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[6][1])}, 0 ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[6][0])}.`,
      `8 eventi: 4 posti 0, 3 ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[8][3])}, 2 ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[8][2])}, 1 o 0 ${signedPoints(TIMELINE_POSITION_POINTS_BY_SIZE[8][1])}.`,
      'Chi non invia resta all’ordine iniziale.',
    ],
    example: 'Quattro eventi all’atto 2, sei al 4, otto al 5: conta la posizione esatta, non l’ordine approssimativo.',
  },
  TIME_BUZZER: {
    title: 'TIME BUZZER',
    icon: '⏱️',
    objective: [
      'Ferma il cronometro il più vicino possibile al bersaglio segreto (5–20 s).',
      'Tre manche da 20 secondi, tutte le squadre in gioco.',
    ],
    phone: [
      'Il cronometro parte da solo al segnale: tocca STOP.',
      'Non c’è un cronometro sul telefono: vai a sensazione.',
      'Chi non preme è ultimo della manche.',
    ],
    win: [
      `Il piazzamento paga +${TIME_BUZZER_FIRST} al primo e ${TIME_BUZZER_LAST} all’ultimo, 0 a metà se N è dispari.`,
      `Chi centra il bersaglio entro ${TIME_BUZZER_PERFECT_MS} ms prende +${TIME_BUZZER_PERFECT} al posto dei ${TIME_BUZZER_FIRST}.`,
    ],
    lose: [
      'Non ci sono tagli: nessuno esce.',
      'I punti si sommano fra le tre manche e fra i round.',
    ],
    example: `Con 4 squadre: +${TIME_BUZZER_FIRST}, +150, −100, ${TIME_BUZZER_LAST}. Tutti giocano anche la manche dopo.`,
  },
  BOMBA: {
    title: 'BOMBA',
    icon: '💣',
    objective: [
      'Un tabellone con caselle vere e bombe nascoste.',
      'Un turno alla volta: la TV indica quale tavolo sceglie.',
    ],
    phone: [
      'Prima del primo turno hai 30 secondi per leggere l’argomento: le caselle si aprono al via.',
      'Tocca una casella solo quando è il tuo turno.',
      'Casella vera: 0 punti e il turno passa.',
      `Bomba: fuori dal round con un malus da ${BOMBA_PEAK} che scende a ogni bomba presa dopo, proporzionale alle bombe rimaste.`,
      'Il malus si scala dal totale anche sotto zero: chi ha pochi punti finisce in negativo.',
      'Le caselle restano coperte per tutta l’ondata: la bomba esplode subito, il resto degli esiti arriva alla fine.',
    ],
    win: [
      'Non ci sono punti da guadagnare: si salvano le caselle vere.',
      'Le bombe mai scelte si disarmano a fine round.',
    ],
    lose: [
      `Malus −round10(500 × bombe rimaste / bombe iniziali): con 4 bombe ${BOMBA_PEAK}, −380, −250, −130.`,
      'Chi non sceglie in tempo è fuori come se avesse preso una bomba.',
    ],
    example: 'Con 6 tavoli il tabellone ha 15 caselle (2n + n/2) e due bombe: circa due ogni cinque tavoli.',
  },
  SPEED_RUSH: {
    title: 'SPEED RUSH',
    icon: '⚡',
    objective: [
      '90 secondi di prove lampo: matematica, colori, bandiere, parole e traduzioni.',
      'Ogni risposta giusta fa avanzare la corsia; la TV mostra solo le piste.',
    ],
    phone: [
      'Tocca la risposta giusta il prima possibile.',
      'Un errore fa arretrare la corsia.',
      'Le prove non si ripetono e salgono di difficoltà con l’avanzamento.',
      'Le domande arrivano solo sul telefono.',
    ],
    win: [`Piazzamento puro: +${SPEED_RUSH_FIRST} al primo, poi a scalare fino a 0 a metà.`],
    lose: [
      `Gli ultimi pagano fino a ${SPEED_RUSH_LAST}; chi non arriva è ultimo a pari merito.`,
      'Le risposte sbagliate non danno punti e rallentano.',
    ],
    example: `Con 8 squadre: +${SPEED_RUSH_FIRST}, +600, +400, +200, −100, −200, −300, ${SPEED_RUSH_LAST}.`,
  },
  TENNIS_BATTLE: {
    title: 'TENNIS BATTLE',
    icon: '🎾',
    objective: [
      'Duello a coppie su un campo con le linee vere: la pallina passa da una squadra all’altra.',
      'Chi riceve risponde alla domanda per rimandarla.',
    ],
    phone: [
      'Rispondi quando la TV ti passa la palla.',
      'Risposta giusta: rimandi; sbagliata o scaduta: punto per l’avversario.',
      'Il punteggio è da tennis: 15, 30, 40.',
      'Sul 40 pari niente vantaggi: un solo punto decide il game, il killer point.',
      'La partita è al meglio di tre game: chi ne vince due chiude il round.',
      'Più veloce è la tua risposta, più rapido è il colpo che torna.',
    ],
    win: [`Chi vince la partita prende +${TENNIS_WIN}.`],
    lose: [
      'Chi perde prende 0.',
      'Ogni risposta sbagliata o non data è un punto subito.',
    ],
    example: 'Sul 40-40 basta un punto: il killer point decide il game. Le domande sulla TV non compaiono.',
  },
  ARENA: {
    title: 'ARENA BATTLE ROYALE',
    icon: '🏟️',
    objective: [
      'Tutti nello stesso cerchio: si chiude con il tempo.',
      'Domande rapide per restare dentro.',
    ],
    phone: [
      'Rispondi il prima possibile: vero/falso o quattro opzioni.',
      'Giusta +10, sbagliata −10.',
      'Fuori dal cerchio sei eliminato.',
    ],
    win: ['Primo posto +1000.', 'Chi resta nella metà alta prende +500.'],
    lose: ['La metà bassa perde −300.', 'Le risposte sbagliate tolgono 10 punti ciascuna.'],
    example: 'Con 4 tavoli: primo +1000, secondo +500, terzo e quarto −300; ogni risposta rapida vale ±10.',
  },
  ULTIMA_SPIAGGIA: {
    title: 'ULTIMA SPIAGGIA',
    icon: '🏝️',
    objective: [
      'Una categoria per occorrenza, cinque livelli per squadra.',
      'Ogni livello 100–500 si consuma una volta in tutta la partita.',
    ],
    phone: [
      'Scegli un livello non ancora usato.',
      'Rispondi alla domanda del tuo livello.',
      'Giusta +livello; sbagliata o scaduta −livello.',
    ],
    win: ['Ogni livello pagato intero: +100, +200, +300, +400 o +500.'],
    lose: [
      'La risposta sbagliata costa tutto il livello: −100, −200, −300, −400 o −500.',
      'Il livello resta consumato anche se sbagli.',
    ],
    example: 'Livello 500 giusto: +500; sbagliato: −500. Livello 100 sbagliato: −100.',
  },
  AZZARDO: {
    title: 'AZZARDO',
    icon: '📊',
    objective: [
      'Otto manche, due giri da quattro categorie: dodici fiches da 50 punti, tutte puntate.',
      'Ogni manche ha quattro risposte numeriche vicine: la copertura decide quanto paga quella giusta.',
      'Le fiches non puntate si perdono; la manche dopo riparte da dodici.',
    ],
    phone: [
      'Tocca + e −: la puntata parte da sola e vale l’ultima.',
      'Il contatore scende da 12 a 0: tutte le fiches vanno sul tavolo.',
      'Copertura: 1 risposta ×1,0 · 2 ×0,9 · 3 ×0,7 · 4 ×0,67.',
      'Giuste: 50 × quota × copertura; sbagliate: 50 × fiche × 100/80/60/40% in ogni giro.',
    ],
    win: ['Quota ×2 (facile), ×3 (media), ×4 (difficile).', 'Dodici fiches su una risposta giusta valgono fino a +500.', 'Se la giusta non è la puntata più alta, la vincita scende di 100 per fiche di scarto.', 'Il round si ferma a +4000.'],
    lose: ['La perdita scende 100/80/60/40% e riparte a ogni giro, senza copertura.', 'Tetto di 500 a manche; con una fiche sulla giusta scende a 450, con due o più a 400.', 'Il round si ferma a 4000. Le non puntate sono perse; chi non punta paga fino a 500 punti.'],
    example: '12 fiches = 600. Tutte su una giusta a ×3: +500. 4+4+2+2 con la giusta su una 4: 0. 4+5+2+1 con la giusta sulla 4: −100.',
  },
  BIGLIE: {
    title: 'BIGLIE',
    icon: '🎱',
    objective: [
      'Quattro round separati, due gare per round su due delle otto piste: rally, F1, neve, acqua, vetro, sabbia, spazio, magma.',
      'Ogni tavolo sceglie una biglia una volta sola per round.',
    ],
    phone: [
      'Scegli la biglia quando la TV chiama il tuo tavolo.',
      'La biglia resta la stessa per le due gare del round.',
      'Segui le piste in TV.',
    ],
    win: [
      `Primo +${BIGLIE_FIRST}, ultimo ${BIGLIE_LAST}, zero a metà se N è dispari.`,
      'I punti delle due gare si sommano fra loro e fra i quattro round.',
    ],
    lose: ['Anche gli ultimi piazzamenti entrano in classifica, in negativo.'],
    example: `Con 8 squadre: +${BIGLIE_FIRST}, +380, +250, +130, −100, −200, −300, ${BIGLIE_LAST}.`,
  },
};

const BONUS_COPY: Record<BonusType, DemoCopy> = {
  KARAOKE: {
    title: 'KARAOKE',
    icon: '🎤',
    objective: [
      `Cinque canzoni italiane, clip da ${BONUS_KARAOKE_SECONDS} secondi.`,
      'La TV mostra solo la riga in corso e quella appena passata, centrate: le righe future non compaiono.',
      'Le parole diventano nere una alla volta seguendo la voce; la musica si ferma senza preavviso a fine riga.',
    ],
    phone: [
      'Ascolta e leggi il testo in TV.',
      'Al silenzio tocca PRENOTA IL MICROFONO: vale il primo tocco.',
      'Canta le frasi successive al microfono del presentatore.',
      'La regia dice CORRETTO o SBAGLIATO: sbagliare non toglie punti e riapre le prenotazioni.',
    ],
    win: [`Punti: ${BONUS_KARAOKE_MANCHE_POINTS.map((value) => `+${value}`).join(' / ')}; massimo +${BONUS_KARAOKE_MANCHE_POINTS.reduce((a, b) => a + b, 0)}.`],
    lose: ['Sbagliato: 0 punti e altra squadra al microfono.', 'Nessun malus.'],
    example: `Prima canzone giusta: +${BONUS_KARAOKE_MANCHE_POINTS[0]}; ultima: +${BONUS_KARAOKE_MANCHE_POINTS[4]}. La regia ha ${BONUS_KARAOKE_BUZZ_SECONDS} secondi per il verdetto.`,
  },
  SETTE_E_MEZZO: {
    title: 'SETTE E MEZZO',
    icon: '🃏',
    objective: [
      'Un turno per tavolo contro il banco della TV.',
      'Il banco gioca dopo e chiama finché non vi batte, il pareggio è suo; il naturale (7 + figura) batte tutto.',
    ],
    phone: [
      'Quando la TV chiama il tuo tavolo scegli CARTA o STAI.',
      'Il Re di denari è la matta: prende da sola il valore che porta la mano a SETTE E MEZZO senza sballare.',
      'La TV apre il banco alla fine della mano.',
    ],
    win: ['Chi batte il banco riceve il premio concordato con il bar, non punti.', 'Premio e consegna li gestiscono barista e presentatore.'],
    lose: ['Sconfitte e pareggi non tolgono nulla.', 'Sballare non costa nulla in classifica.'],
    example: 'Due tavoli battono il banco: il premio lo consegnano barista e presentatore.',
  },
  CASINO_FIVE: {
    title: 'CASINO 5 MANCHE',
    icon: '🎰',
    objective: [
      'Cinque manche, una girata ciascuna: colore, dozzina, parità, alto/basso, numero secco.',
      `Punti: ${BONUS_CASINO_FIVE_POINTS.map((value) => `+${value}`).join(' / ')}.`,
    ],
    phone: ['Scegli la casella a ogni manche, entro dieci secondi.', 'La TV mostra numero, casella vincente e punti.'],
    win: [`Punti per manche: ${BONUS_CASINO_FIVE_POINTS.map((value) => `+${value}`).join(' / ')}; massimo +${BONUS_CASINO_FIVE_POINTS.reduce((a, b) => a + b, 0)}.`],
    lose: ['Casella sbagliata o zero: 0 punti.', 'Nessuna penalità.'],
    example: `Cinque caselle azzeccate: +${BONUS_CASINO_FIVE_POINTS.reduce((a, b) => a + b, 0)}.`,
  },
  CAVALLO: {
    title: 'CAVALLO DI BATTAGLIA',
    icon: '🐎',
    objective: [
      'Otto domande flash sulla categoria votata dai tavoli.',
      'Vince chi ha più risposte giuste; a pari merito chi ha finito prima.',
    ],
    phone: ['Vota la categoria.', 'Tocca la risposta giusta: ogni esatta sale nel tabellone.'],
    win: ['Il vincitore riceve il premio concordato con il bar, non punti: lo consegnano barista e presentatore.'],
    lose: ['Gli altri tavoli non ricevono nulla.', 'Risposta sbagliata o non data: nessun punto.'],
    example: 'Il tavolo con più risposte esatte vince il premio del bar.',
  },
  CASINO_NUMBER: {
    title: 'CASINO NUMERO SECCO',
    icon: '🎯',
    objective: [
      `Un numero da 0 a 36 scelto una volta, poi tre girate.`,
      'Se nessuno becca il numero, nessuno prende punti.',
    ],
    phone: ['Scegli un numero, una volta sola, entro dieci secondi: resta quello per tutte e tre le girate.', `La pallina esce ${CASINO_SPINS} volte, con un ultimo giro di suspense.`],
    win: [`Numero esatto: +${BONUS_CASINO_NUMBER_POINTS}, una volta sola.`],
    lose: ['Numero sbagliato o nessuno sul numero: 0 punti.', 'Nessuna penalità.'],
    example: `Punti sul 17 ed esce 17: +${BONUS_CASINO_NUMBER_POINTS}. Se esce di nuovo, non paga il doppio.`,
  },
};

const introScenes: DemoScene[] = [
  {
    kicker: 'COS’È',
    title: 'LA SERATA',
    lines: [
      'Un gioco da pub per squadre: una TV, una regia e un telefono per tavolo.',
      `La TV mostra tutto; i telefoni rispondono, prenotano e trascinano.`,
    ],
  },
  {
    kicker: 'COME FUNZIONA',
    title: 'ROUND, ATTI E CLASSIFICHE',
    lines: [
      `${TOTAL_ROUNDS} round divisi in ${ACT_DECKS.length} atti da ${ROUNDS_PER_ACT}.`,
      'Classifica rapida a metà atto, dettagliata a fine atto.',
      `Un bonus per atto, in un round interno scelto dal seme: ${BONUS_AFTER_ACT.map((type, index) => type ? `atto ${index + 1} ${BONUS_LABELS[type]}` : null).filter(Boolean).join(', ')}. Dopo l’atto 5 si chiude con la classifica finale.`,
    ],
  },
  {
    kicker: 'SUL TELEFONO',
    title: 'UN TAVOLO, UN TELEFONO',
    lines: [
      'Ogni squadra entra con nickname e, se vuole, una foto.',
      'Il telefono cambia schermata da solo: voto, prenotazione, trascinamento o tasti.',
      'Se si spegne o si ricarica, riprende dal token salvato.',
    ],
  },
  {
    kicker: 'PUNTI',
    title: 'COME SI VINCE',
    lines: [
      'I punti dei giochi entrano nella classifica della serata.',
      'I bonus pagano solo punti positivi; i premi di Sette e Mezzo e Cavallo li gestiscono barista e presentatore.',
      'Vince la squadra con più punti dopo la classifica finale dell’atto 5.',
    ],
  },
  {
    kicker: 'CONSIGLIO',
    title: 'PRIMA DI INIZIARE',
    lines: [
      'Non cancellare i dati del browser: senza token il nome non si può riprendere da soli.',
      'Tieni il telefono sulla stessa Wi-Fi del PC e non bloccare lo schermo.',
    ],
  },
];

const introScript: DemoScript = {
  key: 'INTRO',
  title: 'LA SERATA',
  icon: '🎬',
  kind: 'INTRO',
  ruleLine: 'Una TV, una regia, un telefono per tavolo: quaranta round in cinque atti.',
  scenes: introScenes,
  scoring: [],
  note: 'Quaranta round, cinque atti, cinque bonus sparsi nei round degli atti. Il presentatore avvia ogni round dalla regia o dalla TV.',
  presenter: 'Presenta la serata in trenta secondi, poi premi AVANTI.',
};

function makeGameScript(type: GameModeType, copy: DemoCopy): DemoScript {
  const rule = ruleFor(type);
  return {
    key: type,
    title: copy.title,
    icon: copy.icon,
    kind: 'GAME',
    ruleLine: copy.objective[0],
    scenes: scenesFor(copy, rule),
    scoring: scoringRows(rule),
    note: rule.note,
    presenter: `Leggi la regola, aspetta tre secondi, poi premi AVANTI. Punti: ${rule.correct}.`,
  };
}

function makeBonusScript(type: BonusType, copy: DemoCopy): DemoScript {
  const key = `BONUS_${type}`;
  const rule = ruleFor(key);
  return {
    key,
    title: copy.title,
    icon: copy.icon,
    kind: 'BONUS',
    ruleLine: copy.objective[0],
    scenes: scenesFor(copy, rule),
    scoring: scoringRows(rule),
    note: rule.note,
    // L'ingresso a sorpresa non si annuncia: il presentatore sa solo che arriva.
    presenter: `Annuncia il bonus senza descrivere l'entrata, poi premi AVANTI. Punti: ${rule.correct}.`,
  };
}

/**
 * N-53 — la demo del Quiz, l'unica attiva.
 *
 * Tre schede che si leggono da lontano (testo grande, poche righe) e che
 * scorrono da sole ogni sei secondi. Le altre modalità non aprono più una
 * demo: il pulsante resta solo qui, per non spiegare la serata con quaranta
 * copioni diversi.
 */
const quizScript: DemoScript = {
  key: 'QUIZ',
  title: 'QUIZ',
  icon: '🧠',
  kind: 'GAME',
  ruleLine: 'Quattro domande a scelta multipla: conta la risposta esatta e il tempo rimasto.',
  scenes: [
    {
      kicker: 'OBIETTIVO',
      title: 'QUIZ',
      lines: [
        'Quattro domande, una per manche da 15 secondi.',
        'La TV legge domanda e risposte; il telefono risponde.',
      ],
    },
    {
      kicker: 'COME SI GIOCA',
      title: 'IL TELEFONO',
      lines: [
        'Tocca A, B, C o D: un solo invio per manche.',
        'Dopo la scelta il telefono si blocca.',
        'Al reveal la TV mostra la soluzione.',
      ],
    },
    {
      kicker: 'PUNTI',
      title: 'COME SI VINCE',
      lines: [
        'Risposta esatta: il valore pieno, ridotto dal tempo.',
        'Risposta sbagliata: la stessa quota, in negativo.',
        'Il round va da −1000 a +1000; il massimo è 1000.',
      ],
    },
  ],
  scoring: scoringRows(ruleFor('QUIZ')),
  note: ruleFor('QUIZ').note,
  presenter:
    'Tre schede, sei secondi l’una: leggi il titolo ad alta voce e lascia che il testo parli. Poi AVANTI o RIPETI.',
};

const scripts: Record<string, DemoScript> = {
  INTRO: introScript,
};

for (const type of scheduledModes()) {
  scripts[type] = makeGameScript(type, GAME_COPY[type]);
}

for (const type of BONUS_TYPES) {
  const key = `BONUS_${type}`;
  scripts[key] = makeBonusScript(type, BONUS_COPY[type]);
}

// N-53: il Quiz ha il suo copione a tre schede; gli altri restano per riferimento.
scripts['QUIZ'] = quizScript;

export const DEMO_SCRIPTS: Readonly<Record<string, DemoScript>> = scripts;

/** Ordine consigliato: introduzione, giochi della scaletta, bonus degli atti. */
export const DEMO_ORDER: readonly string[] = [
  'INTRO',
  ...scheduledModes(),
  ...BONUS_TYPES.map((type) => `BONUS_${type}`),
];

export function demoScriptFor(key: string | null | undefined): DemoScript | null {
  if (!key) return null;
  return DEMO_SCRIPTS[key] ?? null;
}

/** Quante volte una modalità compare nella serata (per la scheda demo). */
export function demoOccurrences(type: string): number {
  return (scheduledModes() as string[]).includes(type)
    ? occurrencesOf(type as GameModeType)
    : 0;
}
