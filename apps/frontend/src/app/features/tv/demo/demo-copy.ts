import { BonusType } from '../../../shared/enums/bonus-type';
import { GameModeType } from '../../../shared/enums/game-mode-type';

/**
 * Le tre battute di una demo, in parole povere.
 *
 * Sta separato da `demo-scripts.ts` perché là restano la struttura e i numeri:
 * qui c'è solo cosa si legge. Ogni riga è pensata per stare su una riga a
 * 1280×720 con il testo a 40 px: al massimo otto parole, al massimo tre righe.
 */
export interface DemoCopy {
  title: string;
  icon: string;
  /** Battuta GUARDA: cosa succede in TV. */
  watch: string[];
  /** Battuta TOCCA: cosa fa il tavolo sul telefono. */
  touch: string[];
}

export const GAME_COPY: Record<GameModeType, DemoCopy> = {
  QUIZ: {
    title: 'QUIZ',
    icon: '🧠',
    watch: ['Quattro domande, quindici secondi ciascuna.', 'La risposta giusta si illumina.'],
    touch: ['Tocca A, B, C o D.', 'Un solo invio per manche.'],
  },
  IMAGE_BLUR: {
    title: 'INDOVINA CHI',
    icon: '🕵️',
    watch: ['La foto si schiarisce da sola.', 'Un indizio ogni quindici secondi.'],
    touch: ['Tocca PRENOTATI appena riconosci.', 'Poi dì il nome a voce.'],
  },
  MUSIC: {
    title: 'INDOVINA LA CANZONE',
    icon: '🎵',
    watch: ['Il vinile gira, le onde si muovono attorno al disco.', 'Poi la TV svela titolo e artista.'],
    touch: ['Tocca PRENOTA E RISPONDI.', 'Dì titolo o artista al presentatore.'],
  },
  WHEEL_OF_FORTUNE: {
    title: 'RUOTA DELLA FORTUNA',
    icon: '🎡',
    watch: ['Il proverbio si apre una lettera alla volta.', 'Prenota e dillo ad alta voce.'],
    touch: ['Tocca PRENOTA E RISPONDI.', 'La regia conferma la frase.'],
  },
  TIMELINE: {
    title: 'TIMELINE',
    icon: '🕰️',
    watch: ['Quattro carte da mettere in ordine.', 'Dal passato al presente.'],
    touch: ['Trascina le carte con il dito.', 'L’invio è automatico.'],
  },
  TIME_BUZZER: {
    title: 'TIME BUZZER',
    icon: '⏱️',
    watch: ['Il cronometro corre senza numeri.', 'Fermalo vicino al bersaglio.'],
    touch: ['Tocca STOP al momento giusto.', 'Chi non preme è ultimo.'],
  },
  BOMBA: {
    title: 'BOMBA',
    icon: '💣',
    watch: ['Caselle vere e bombe nascoste.', 'Un tavolo alla volta sceglie.'],
    touch: ['Tocca una casella al tuo turno.', 'La bomba esplode subito.'],
  },
  SPEED_RUSH: {
    title: 'SPEED RUSH',
    icon: '⚡',
    watch: ['Novanta secondi di prove lampo.', 'Ogni risposta giusta avanza la corsia.'],
    touch: ['Tocca la risposta giusta.', 'Un errore fa arretrare.'],
  },
  TENNIS_BATTLE: {
    title: 'TENNIS BATTLE',
    icon: '🎾',
    watch: ['La pallina passa da un tavolo all’altro.', 'Chi riceve risponde per rimandarla.'],
    touch: ['Rispondi quando arriva la palla.', 'Sbagliare è un punto subito.'],
  },
  ARENA: {
    title: 'ARENA',
    icon: '🏟️',
    watch: ['Tutti nello stesso cerchio.', 'Il cerchio si chiude con il tempo.'],
    touch: ['Rispondi il prima possibile.', 'Due errori e sei fuori.'],
  },
  ULTIMA_SPIAGGIA: {
    title: 'ULTIMA SPIAGGIA',
    icon: '🏝️',
    watch: ['Cinque livelli da cento a cinquecento.', 'Ognuno si usa una volta sola.'],
    touch: ['Scegli il livello, poi rispondi.', 'Sbagliare costa tutto il livello.'],
  },
  AZZARDO: {
    title: 'AZZARDO',
    icon: '📊',
    watch: ['Dodici fiches, tutte da puntare.', 'La copertura decide quanto paga.'],
    touch: ['Tocca più e meno sui numeri.', 'Le fiches non puntate si perdono.'],
  },
  BIGLIE: {
    title: 'BIGLIE',
    icon: '🎱',
    watch: ['Otto piste diverse, una biglia sola.', 'Due gare per round.'],
    touch: ['Scegli la biglia al tuo turno.', 'Resta la stessa per due gare.'],
  },
};

export const BONUS_COPY: Record<BonusType, DemoCopy> = {
  KARAOKE: {
    title: 'KARAOKE',
    icon: '🎤',
    watch: ['Il testo scorre, la musica si ferma.', 'Il microfono è uno solo.'],
    touch: ['Tocca PRENOTA IL MICROFONO.', 'Canta le frasi successive.'],
  },
  SETTE_E_MEZZO: {
    title: 'SETTE E MEZZO',
    icon: '🃏',
    watch: ['Il banco gioca dopo e chiama.', 'Il pareggio è suo, non vostro.'],
    touch: ['Scegli CARTA o STAI.', 'Il Re di denari è la matta.'],
  },
  CACCIA: {
    title: 'CACCIA AL TESORO',
    icon: '🗺️',
    watch: ['La mappa si apre per cinque minuti.', 'Tesori da cento, duecento, cinquecento.'],
    touch: ['Muoviti con il joystick.', 'Passa sopra al tesoro per prenderlo.'],
  },
  CAVALLO: {
    title: 'CAVALLO DI BATTAGLIA',
    icon: '🐎',
    watch: ['Otto domande flash di fila.', 'Vince chi ne azzecca di più.'],
    touch: ['Vota la categoria, poi rispondi.', 'Ogni risposta esatta sale.'],
  },
  CASINO: {
    title: 'CASINO · 7 MANCHE',
    icon: '🎰',
    watch: ['Sette manche, una pallina sola.', 'Quattro puntate, poi il numero secco.'],
    touch: ['Scegli la casella in dieci secondi.', 'Il numero resta per tre girate.'],
  },
};

/** L'introduzione alla serata: cinque schermi fissi, nessun gioco. */
export const INTRO_COPY = {
  title: 'LA SERATA',
  icon: '🎬',
  beats: [
    ['Una TV, una regia, un telefono per tavolo.'],
    ['Ogni squadra entra con un nickname.'],
    ['Quaranta round divisi in cinque atti.'],
    ['Un bonus per atto, diverso ogni volta.'],
    ['Vince chi ha più punti alla fine.'],
  ],
};
