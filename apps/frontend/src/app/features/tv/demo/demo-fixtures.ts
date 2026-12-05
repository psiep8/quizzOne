/**
 * Dati finti e fissi delle demo.
 *
 * Non arrivano mai dal server: sono sempre gli stessi, così una demo non può
 * mostrare la soluzione di una domanda del round in corso. Il formato è quello
 * dei payload veri, così le scene riusano i componenti del gioco.
 */

import type { CacciaPublicState } from '../../../core/services/caccia-api.service';

export interface DemoLetter {
  ch: string;
  /** Fase in cui la lettera si apre (0 = già visibile). */
  at: number;
}

export const DEMO_FIXTURES = {
  QUIZ: {
    question: 'Quale città ha il Colosseo?',
    options: ['Roma', 'Napoli', 'Milano', 'Torino'],
    answer: 0,
    manche: 2,
    totalManches: 4,
    seconds: 15,
    timer: 9,
  },

  IMAGE_BLUR: {
    clues: ['Pittrice messicana', 'Un sopracciglio solo', 'Casa Azul a Città del Messico'],
    answer: 'Frida Kahlo',
    category: 'ARTE E STORIA',
  },

  MUSIC: {
    title: '1234',
    artist: 'Feist',
    year: 2007,
    campaign: 'Apple — iPod nano (2007)',
    wave: [3, 6, 4, 8, 5, 7, 2, 6, 4, 5],
  },

  /** Payload del componente vero `app-song`: la scena è quella della TV. */
  SONG: {
    kicker: 'INDOVINA LA CANZONE',
    question: 'Titolo o artista?',
    label: 'Round 2 · manca 3 di 5 · 1° ascolto',
    round: 2,
    manche: 3,
    mancheTotal: 5,
    listen: 1,
    points: 200,
    theme: 'PUBBLICITÀ',
    phase: 'LISTEN',
    phaseSeconds: 4,
    revealed: false,
    songTitle: '1234',
    artist: 'Feist',
    campaign: 'Apple — iPod nano (2007)',
    work: null,
    workKind: null,
  },

  WHEEL_OF_FORTUNE: {
    answer: 'CHI DORME NON PIGLIA PESCI',
    letters: 'CHI DORME NON PIGLIA PESCI'.split('').map((ch, index): DemoLetter => ({
      ch: ch === ' ' ? ' ' : ch,
      at: Math.floor(index / 4),
    })),
    manche: 1,
    totalManches: 2,
  },

  TIMELINE: {
    size: 4,
    events: [
      { year: 1969, label: 'L’uomo sulla Luna' },
      { year: 1989, label: 'Cade il Muro' },
      { year: 2007, label: 'Nasce l’iPhone' },
      { year: 2020, label: 'Il mondo si ferma' },
    ],
    shuffled: [2, 0, 3, 1],
  },

  TIME_BUZZER: {
    target: 12.4,
    stopped: 12.1,
    manche: 2,
    totalManches: 3,
  },

  BOMBA: {
    prompt: 'Quale di questi è un fiume italiano?',
    turn: 'TAVOLO 3',
    timer: 9,
    cells: [
      { id: 1, label: 'PO', used: true, pickedBy: 'TAVOLO 2', bomb: false },
      { id: 2, label: 'TAMIGI', used: false },
      { id: 3, label: 'ADIGE', used: false },
      { id: 4, label: 'SEINE', used: false },
      { id: 5, label: 'TEVERE', used: true, pickedBy: 'TAVOLO 5', bomb: true },
      { id: 6, label: 'DANUBIO', used: false },
      { id: 7, label: 'ARNO', used: false },
      { id: 8, label: 'EBRO', used: false },
      { id: 9, label: 'TICINO', used: false },
      { id: 10, label: 'RODANO', used: false },
      { id: 11, label: 'OFANTO', used: false },
      { id: 12, label: 'VOLGA', used: false },
      { id: 13, label: 'PIAVE', used: false },
      { id: 14, label: 'RENO', used: false },
      { id: 15, label: 'TAGLIAMENTO', used: false },
    ],
  },

  SPEED_RUSH: {
    lanes: [
      { name: 'TAVOLO 1', at: 82 },
      { name: 'TAVOLO 6', at: 74 },
      { name: 'TAVOLO 3', at: 61 },
      { name: 'TAVOLO 8', at: 48 },
      { name: 'TAVOLO 5', at: 35 },
    ],
    question: 'QUANTO FA 7 × 8?',
    options: ['54', '56'],
  },

  TENNIS_BATTLE: {
    left: { name: 'TAVOLO 1', points: '30' },
    right: { name: 'TAVOLO 4', points: '40' },
    game: 'GAME 2',
    questions: ['Capitale del Portogallo?', 'Anno della Luna?'],
  },

  ARENA: {
    left: 9,
    players: ['TAVOLO 1', 'TAVOLO 2', 'TAVOLO 3', 'TAVOLO 5', 'TAVOLO 7', 'TAVOLO 8'],
    question: 'Il Nilo è il fiume più lungo d’Africa?',
    options: ['VERO', 'FALSO'],
  },

  ULTIMA_SPIAGGIA: {
    levels: [100, 200, 300, 400, 500],
    used: [100, 300],
    category: 'STORIA',
  },

  AZZARDO: {
    category: 'ANNI DEI PRESIDENTI',
    numbers: ['1994', '1998', '2002', '2006'],
    chips: [4, 5, 2, 1],
    coverage: ['×0,67', '×0,67', '×0,67', '×0,67'],
    round: 5,
    totalRounds: 8,
  },

  BIGLIE: {
    lanes: ['RALLY', 'F1', 'NEVE'],
    marbles: [
      { name: 'TAVOLO 1', at: 72 },
      { name: 'TAVOLO 4', at: 64 },
      { name: 'TAVOLO 6', at: 51 },
    ],
  },

  KARAOKE: {
    lines: ['E se domani non ci fosse il sole', 'io ti vorrei lo stesso accanto a me'],
    words: 8,
    manche: 2,
    totalManches: 5,
  },

  SETTE_E_MEZZO: {
    cards: ['5 COPPE', 'RE DI DENARI', '2 SPADE'],
    total: '7 E MEZZO',
    bank: 'BANCO 6',
    turn: 'TAVOLO 2',
  },

  /**
   * Stato finto della Caccia: è il payload pubblico del server, quindi la TV
   * disegna la mappa vera (avatar, X, classifica, cronaca) senza partita.
   */
  CACCIA_STATE: {
    type: 'CACCIA' as const,
    action: 'STATE',
    gameId: 9001,
    phase: 'PLAY' as const,
    secondsLeft: 243,
    durationSeconds: 300,
    theme: 'editorial-acid',
    map: {
      slug: 'palata',
      name: 'PALATA',
      width_m: 2100,
      height_m: 1181,
      attribution: '© OpenStreetMap contributors',
    },
    players: [
      { name: 'TAVOLO 1', character: 'uomo', x: 800, y: 470, direction: 'S', points: 600, treasures: 2, joined: true },
      { name: 'TAVOLO 2', character: 'donna', x: 1150, y: 560, direction: 'E', points: 500, treasures: 1, joined: true },
      { name: 'TAVOLO 3', character: 'donna', x: 1260, y: 780, direction: 'N', points: 300, treasures: 1, joined: true },
      { name: 'TAVOLO 4', character: 'uomo', x: 980, y: 700, direction: 'O', points: 200, treasures: 1, joined: true },
      { name: 'TAVOLO 5', character: 'uomo', x: 820, y: 860, direction: 'S', points: 100, treasures: 0, joined: true },
      { name: 'TAVOLO 6', character: 'donna', x: 1010, y: 330, direction: 'E', points: 0, treasures: 0, joined: true },
    ],
    found: [
      { id: 11, name: 'TAVOLO 1', x: 760, y: 430, value: 200, foundAt: 1_760_000_000_000 },
      { id: 12, name: 'TAVOLO 3', x: 1210, y: 740, value: 500, foundAt: 1_760_000_060_000 },
    ],
    remaining: 10,
    assignPoints: true,
    capPoints: 1500,
    introSeconds: 60,
  },

  CACCIA: {
    players: 6,
    prizes: 12,
    coins: [
      { kind: 'scontato', x: 18, y: 26 },
      { kind: 'impegnativo', x: 44, y: 62 },
      { kind: 'raro', x: 72, y: 34 },
      { kind: 'scontato', x: 62, y: 74 },
      { kind: 'impegnativo', x: 30, y: 48 },
      { kind: 'scontato', x: 84, y: 58 },
    ],
    avatar: { x: 38, y: 52 },
    seconds: 300,
  },

  CAVALLO: {
    category: 'CINEMA ITALIANO',
    questions: 8,
    teams: [
      { name: 'TAVOLO 1', correct: 6 },
      { name: 'TAVOLO 4', correct: 5 },
      { name: 'TAVOLO 2', correct: 4 },
    ],
  },

  CASINO: {
    numbers: ['1–18', '19–36', 'ROSSO', 'NERO', 'PARI', 'DISPARI', '1ª DOZZINA'],
    manches: 7,
    configManches: 4,
    numberManches: 3,
    number: 17,
    spins: [17, 4, 32],
  },
} as const;

export type DemoFixtureKey = keyof typeof DEMO_FIXTURES;

/**
 * Lo stato della Caccia come lo manda il server, ma scrivibile: la regia della
 * TV lo applica con `applica()` e ne riordina gli array.
 */
export const DEMO_CACCIA_STATE: CacciaPublicState = {
  ...DEMO_FIXTURES.CACCIA_STATE,
  map: { ...DEMO_FIXTURES.CACCIA_STATE.map },
  players: DEMO_FIXTURES.CACCIA_STATE.players.map((player) => ({ ...player })),
  found: DEMO_FIXTURES.CACCIA_STATE.found.map((row) => ({ ...row })),
};
