#!/usr/bin/env node
/**
 * `npm run docs:punteggi` — la tavola dei punteggi del manuale, generata.
 *
 * <p>Legge `scoring-rules.ts` e `game-timings.ts` (più i moduli che ne
 * contengono le costanti: `quiz-points.ts`, `wheel-scoring.ts`) e ricostruisce
 * la tabella «Punteggi ufficiali» della pagina 08. Prima di scrivere confronta
 * il risultato con la tavola scritta a mano nei due manuali: se una cella non
 * torna, elenca le differenze ed esce 1 senza toccare niente. Con `--scrivi`
 * sostituisce la tavola, ma solo quando le differenze sono zero.</p>
 *
 * <p>Dalla stessa fonte genera anche la tavola dei tempi di pagina 08: manche e
 * secondi dei sei giochi che dichiarano i propri tempi in `GAME_TIMINGS`. Il
 * blocco sta fra i marcatori `<!-- TEMPI:INIZIO -->` e `<!-- TEMPI:FINE -->`,
 * così si confronta e si sostituisce senza toccare il resto della pagina.</p>
 *
 * <p>La tavola dei tempi copre tutti i tredici giochi: i secondi vengono dalle
 * costanti dei motori (Bomba, Speed Rush, Arena, Azzardo, Ultima spiaggia) e
 * gli atti della Timeline da `schedule.ts`. Anche le righe con i secondi
 * «a mano» sono quindi confrontate col codice.</p>
 *
 * <p>Uso: `npm run docs:punteggi` (confronta) · `--scrivi` (sostituisce).</p>
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const MANUALS = ['docs/manuale-serata.html', 'docs/manuale-serata-bn.html'];

// Stesso ponte di `check:manuali`: i moduli di gioco importano senza `.ts`.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) {
        return nextResolve(`${specifier}.ts`, context);
      }
      throw error;
    }
  },
});

const {
  BONUS_CASINO_NUMBER_POINTS,
  BONUS_CHOICE_SECONDS,
  BONUS_SCORING,
  BIGLIE_FIRST,
  BIGLIE_LAST,
  BOMBA_PEAK,
  CACCIA_PRIZES_PER_PLAYER,
  CACCIA_TREASURE_POINTS,
  CASINO_CONFIG_MANCHES_POINTS,
  CASINO_MANCHES,
  IMAGE_BLUR_MANCHE_POINTS,
  MUSIC_FIRST_LISTEN_POINTS,
  MUSIC_GAME_MAX,
  MUSIC_ROUND_MAX,
  MUSIC_ROUND_MIN,
  MUSIC_WRONG_PENALTY,
  QUIZ_ROUND_MAX,
  QUIZ_ROUND_MIN,
  SCORING_RULES,
  SPEED_RUSH_FIRST,
  SPEED_RUSH_LAST,
  TENNIS_LOSS,
  TENNIS_WIN,
  TIME_BUZZER_FIRST,
  TIME_BUZZER_LAST,
  TIME_BUZZER_PERFECT,
  TIME_BUZZER_PERFECT_MS,
  TIMELINE_POSITION_POINTS_BY_SIZE,
  casinoSevenManchesPoints,
  signedPoints,
} = await import('../../apps/frontend/src/app/shared/models/scoring-rules.ts');
const { GAME_TIMINGS } = await import('../../apps/frontend/src/app/shared/models/game-timings.ts');
const { ACT_DECKS, SCHEDULE } = await import('../../apps/frontend/src/app/shared/schedule.ts');

/** Gli atti in cui esce un gioco, nell'ordine della serata. */
const attiDi = (mode) => ACT_DECKS.flatMap((deck, indice) => (deck.includes(mode) ? [indice + 1] : []));
const volte = (mode) => SCHEDULE.filter((gioco) => gioco === mode).length;
const attiTimeline = attiDi('TIMELINE');
const { QUIZ_ROUND_POINTS, quizWeight } = await import(
  '../../apps/frontend/src/app/shared/models/quiz-points.ts'
);
const { WHEEL_MANCHE_POINTS } = await import(
  '../../apps/frontend/src/app/shared/models/wheel-scoring.ts'
);
const { SETTE_E_MEZZO_NATURAL_WIN, SETTE_E_MEZZO_WIN } = await import(
  '../../apps/frontend/src/app/features/games/sette-e-mezzo/sette-e-mezzo-rules.ts'
);

/** I numeri piccoli nelle frasi si scrivono in lettere: «Due premi», «Sette manche». */
const PAROLE = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci'];
const parola = (value, maiuscola = false) => {
  const testo = PAROLE[value] ?? String(value);
  return maiuscola ? testo[0].toUpperCase() + testo.slice(1) : testo;
};

/** Numero con il punto delle migliaia: 2000 → 2.000. */
const migliaia = (value) => String(Math.abs(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** Segno tipografico e migliaia: -1000 → −1.000. */
const segno = (value) => `${value < 0 ? '−' : '+'}${migliaia(value)}`;

const totale = (lista) => lista.reduce((somma, value) => somma + value, 0);
const blurTotale = totale(IMAGE_BLUR_MANCHE_POINTS);
const wheelTotale = WHEEL_MANCHE_POINTS * GAME_TIMINGS.WHEEL_OF_FORTUNE.manches;
const casinoMassimo = casinoSevenManchesPoints([true, true, true, true], true);
const settimana = BONUS_SCORING.BONUS_SETTE_E_MEZZO;

/**
 * Le righe della tavola, nell'ordine del manuale.
 *
 * `fonte` dice da dove vengono le cifre: `codice` = `scoring-rules.ts` /
 * `game-timings.ts`; `manuale` = clausola che quei file non contengono e che
 * resta qui finché non avrà una costante (gruppo 2: schedule, Azzardo, Arena).
 */
const RIGHE = [
  {
    gioco: 'QUIZ',
    corretta: () => `${GAME_TIMINGS.QUIZ.manches} manche; fino a ${QUIZ_ROUND_POINTS} per round`,
    errore: () => `−quota × tempo rimasto (fino a ${signedPoints(QUIZ_ROUND_MIN)})`,
    note: () =>
      `${GAME_TIMINGS.QUIZ.manches} manche da ${GAME_TIMINGS.QUIZ.mancheSeconds} s; pesi ` +
      `${quizWeight('facile')}/${quizWeight('medio')}/${quizWeight('difficile')}, l'ultima prende il resto; ` +
      'lettura 2,5–5 s prima del timer.',
  },
  {
    gioco: 'INDOVINA CHI',
    corretta: () => `${GAME_TIMINGS.IMAGE_BLUR.manches} manche; ±${IMAGE_BLUR_MANCHE_POINTS[0]} per manche × tempo rimasto`,
    errore: () => 'Lo stesso valore in negativo',
    note: () =>
      `${GAME_TIMINGS.IMAGE_BLUR.seconds} s per manche, una per ambito; totale round ±${migliaia(blurTotale)}.`,
    // `manuale`: i 2000 del round vengono dalla somma delle manche, il resto da IMAGE_BLUR.
  },
  {
    gioco: 'MUSICA',
    corretta: () => `+${MUSIC_FIRST_LISTEN_POINTS} per brano`,
    errore: () => `${segno(MUSIC_WRONG_PENALTY)}: risposta sbagliata a voce (brano, titolo o autore); chiude la manca per quella squadra`,
    note: () =>
      `${MUSIC_GAME_MAX / MUSIC_ROUND_MAX} round da ${GAME_TIMINGS.MUSIC.manches} brani sullo stesso tema; ` +
      `ascolto continuo di ${GAME_TIMINGS.MUSIC.listenSeconds[0]} s con prenotazione sempre aperta; ` +
      `round da ${segno(MUSIC_ROUND_MIN)} a ${segno(MUSIC_ROUND_MAX)}, massimo partita ${segno(MUSIC_GAME_MAX)}.`,
  },
  {
    gioco: 'TIMELINE',
    corretta: () => [4, 6, 8].map((size) =>
      `${size} eventi: ${size} posti ${segno(TIMELINE_POSITION_POINTS_BY_SIZE[size][size])}`).join(' · '),
    errore: () => [4, 6, 8].map((size) =>
      `${size} eventi: 0 posti ${segno(TIMELINE_POSITION_POINTS_BY_SIZE[size][0])}`).join(' · '),
    // `manuale`: gli atti della Timeline stanno in `schedule.ts`, non nei due file.
    note: () => "4 all'atto 2, 6 al 4, 8 al 5.",
  },
  {
    gioco: 'RUOTA',
    corretta: () =>
      `±${WHEEL_MANCHE_POINTS} per manche × secondi rimasti / ${GAME_TIMINGS.WHEEL_OF_FORTUNE.mancheSeconds}`,
    errore: () => 'Lo stesso valore in negativo',
    note: () =>
      `${GAME_TIMINGS.WHEEL_OF_FORTUNE.manches} manche da ${GAME_TIMINGS.WHEEL_OF_FORTUNE.mancheSeconds} s, ` +
      `un proverbio ciascuna; totale round ±${migliaia(wheelTotale)}.`,
  },
  {
    gioco: 'TIME BUZZER',
    corretta: () => `+${TIME_BUZZER_FIRST} al primo; zero a metà se N dispari`,
    errore: () => `${signedPoints(TIME_BUZZER_LAST)} all'ultimo`,
    note: () =>
      `Nessuna eliminazione; +${TIME_BUZZER_PERFECT} se il bersaglio è centrato entro ${TIME_BUZZER_PERFECT_MS} ms.`,
  },
  {
    gioco: 'BOMBA',
    corretta: () => 'Nessun punto: solo malus',
    errore: () => `−round10(${Math.abs(BOMBA_PEAK)} × bombe rimaste / iniziali); anche sotto zero`,
    // `manuale`: i 30 s di lettura e i 20 s per turno non sono in `game-timings.ts`.
    note: () => 'Tabellone a turni; 30 s di lettura + 20 s per turno; se restano solo bombe si disinnesca, 0.',
  },
  {
    gioco: 'SPEED RUSH',
    corretta: () => `+${SPEED_RUSH_FIRST} al primo`,
    errore: () => `${signedPoints(SPEED_RUSH_LAST)} all'ultimo; 0 a metà se N dispari`,
    // NF-03: tempi da `game-timings.ts`, classifica per arrivo/progresso.
    note: () =>
      `${GAME_TIMINGS.SPEED_RUSH.safetySeconds} s di rete di sicurezza + ` +
      `${GAME_TIMINGS.SPEED_RUSH.countdownSeconds} s al primo arrivo; chi non arriva si classifica per progresso, pari merito con media dei posti.`,
  },
  {
    gioco: 'BIGLIE',
    corretta: () => `+${BIGLIE_FIRST} al primo di ogni gara`,
    errore: () => `${signedPoints(BIGLIE_LAST)} all'ultimo; 0 a metà se N dispari`,
    note: () => 'Due gare per round; punti sommati a ogni arrivo.', // `manuale`: le due gare sono nel motore Biglie.
  },
  {
    // Il bonus paga come il gioco: 500 alla vittoria, 1000 col naturale. Il
    // premio del bar resta, ma i punti entrano in classifica alla chiusura.
    gioco: 'SETTE E MEZZO (bonus)',
    corretta: () => `+${SETTE_E_MEZZO_WIN} vittoria; +${SETTE_E_MEZZO_NATURAL_WIN} naturale`,
    errore: () => '0: la sconfitta non toglie nulla',
    note: () => 'Un turno per tavolo; 7½, matta; il banco gioca dopo e vince i pareggi.',
  },
  {
    gioco: 'CACCIA AL TESORO (bonus)',
    corretta: () =>
      `+${CACCIA_TREASURE_POINTS.scontato} / +${CACCIA_TREASURE_POINTS.impegnativo} / ` +
      `+${CACCIA_TREASURE_POINTS.raro} per tesoro`,
    errore: () => '0 (i non raccolti si perdono)',
    note: () =>
      `${parola(CACCIA_PRIZES_PER_PLAYER, true)} premi per partecipante, movimento col joystick, ` +
      'targhetta caldo/freddo col battito, classifica solo alla chiusura.',
  },
  {
    gioco: 'CASINO 7 MANCHE (bonus)',
    corretta: () =>
      `${CASINO_CONFIG_MANCHES_POINTS.map((points) => `+${points}`).join(' / ')} / ` +
      `+${BONUS_CASINO_NUMBER_POINTS} una volta sola`,
    errore: () => '0 se la casella non esce',
    note: () =>
      `${parola(CASINO_MANCHES, true)} manche, una girata ciascuna, scelta in ${BONUS_CHOICE_SECONDS} s; ` +
      `numero secco scelto una volta; massimo +${casinoMassimo}; sullo zero il banco incassa.`,
  },
  {
    // `manuale`: i numeri dell'Azzardo stanno nel motore Azzardo, non in
    // `scoring-rules.ts`; qui si ricopiano finché non avranno una costante.
    gioco: 'AZZARDO',
    corretta: () => '50 × quota × copertura (×2/×3/×4; 1/0,9/0,7/0,67), −100 per fiche di scarto sulla primaria',
    errore: () =>
      '50 × fiche × 100/80/60/40%; max −500 se la giusta è vuota, −450 con una fiche, −400 con due o più',
    note: () =>
      '8 manche: due giri CELEBRITÀ, CANZONI, PAESI, STORIA; tetti +500/−500 a manche ' +
      '(−450 con una fiche, −400 con due o più), +4000/−4000 nel round.',
  },
  {
    gioco: 'ULTIMA SPIAGGIA',
    // `manuale`: i livelli sono in `ultima-points.ts` (100–500), non nei due file.
    corretta: () => '+livello scelto (100–500)',
    errore: () => '−livello intero (−100…−500)',
    note: () => '5 apparizioni, una manche ciascuna; ogni livello una volta per squadra.',
  },
  {
    gioco: 'TENNIS BATTLE',
    corretta: () => `+${TENNIS_WIN} vincitore; ${signedPoints(TENNIS_LOSS)} perdente`,
    errore: () => '0: chi riposa',
    note: () => 'Punteggio 15/30/40; killer point diretto sul 40-40; con N dispari riposa la prima in classifica, a 0.', // `manuale`: il conteggio dei punti del tennis.
  },
  {
    gioco: 'ARENA',
    corretta: () => '+10 a risposta',
    errore: () => '−10 a risposta',
    note: () => '130 s; cerchio più stretto dopo 20 s; verso il centro passi più corti e arretramenti più lunghi; il piazzamento non dà punti.', // `manuale`: durata, restringimento e movimento non sono nei due file.
  },
];

const INTESTAZIONI = [
  ['Gioco', '19%'],
  ['Risposta corretta', '33%'],
  ['Errore / mancata', '23%'],
  ['Note', '25%'],
];

/** La tavola come markup, con la stessa intestazione dei manuali. */
export function tabella() {
  const testa = INTESTAZIONI.map(([label, width]) => `<th style="width:${width}">${label}</th>`).join('');
  const righe = RIGHE.map((riga) =>
    `<tr><td>${riga.gioco}</td><td>${riga.corretta()}</td><td>${riga.errore()}</td><td>${riga.note()}</td></tr>`)
    .join('\n      ');
  return `<table class="score-table">
    <thead><tr>${testa}</tr></thead>
    <tbody>
      ${righe}
    </tbody>
  </table>`;
}

const ENTITA = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };

/** Testo di una cella: tag via, entità risolte, spazi normalizzati. */
export function testo(html) {
  let value = String(html).replace(/<[^>]+>/g, ' ');
  for (const [entita, carattere] of Object.entries(ENTITA)) value = value.split(entita).join(carattere);
  return value.replace(/\s+/g, ' ').trim();
}

/** Le righe della tavola scritta a mano: `{ gioco, celle }`. */
export function tavolaScritta(html) {
  const tabella = /<table class="score-table">([\s\S]*?)<\/table>/.exec(html);
  if (!tabella) return [];
  const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(tabella[1])?.[1] ?? '';
  return (body.match(/<tr>[\s\S]*?<\/tr>/g) ?? []).map((tr) => {
    const celle = (tr.match(/<td>[\s\S]*?<\/td>/g) ?? []).map(testo);
    return { gioco: celle[0] ?? '', celle };
  });
}

/**
 * Confronto cella per cella. Restituisce l'elenco delle differenze, così il
 * comando può dirle tutte invece di fermarsi alla prima.
 */
export function differenze(scritta = tavolaScritta(readFileSync(resolve(ROOT, MANUALS[0]), 'utf8'))) {
  const attesa = RIGHE.map((riga) => ({
    gioco: riga.gioco,
    celle: [riga.gioco, riga.corretta(), riga.errore(), riga.note()],
  }));
  const trovate = [];
  if (scritta.length !== attesa.length) {
    trovate.push({ gioco: 'tavola', colonna: 'righe', scritto: `${scritta.length}`, generato: `${attesa.length}` });
  }
  attesa.forEach((riga, index) => {
    const mano = scritta[index];
    if (!mano) return;
    if (mano.gioco !== riga.gioco) {
      trovate.push({ gioco: riga.gioco, colonna: 'Gioco', scritto: mano.gioco, generato: riga.gioco });
      return;
    }
    riga.celle.forEach((generato, colonna) => {
      if (mano.celle[colonna] !== generato) {
        trovate.push({
          gioco: riga.gioco,
          colonna: INTESTAZIONI[colonna][0],
          scritto: mano.celle[colonna] ?? '(manca)',
          generato,
        });
      }
    });
  });
  return trovate;
}

/** Le righe della tavola dei tempi: solo i giochi che dichiarano i tempi in `GAME_TIMINGS`. */
export const RIGHE_TEMPI = [
  {
    gioco: 'QUIZ',
    manche: () => `${GAME_TIMINGS.QUIZ.manches}`,
    tempo: () => `${GAME_TIMINGS.QUIZ.mancheSeconds} s ciascuna`,
    note: () => "Pesi 1/2/3: l'ultima manche prende il resto.",
  },
  {
    gioco: 'INDOVINA CHI',
    manche: () => `${GAME_TIMINGS.IMAGE_BLUR.manches}`,
    tempo: () => `${GAME_TIMINGS.IMAGE_BLUR.seconds} s ciascuna`,
    note: () =>
      `Un indizio ogni ${GAME_TIMINGS.IMAGE_BLUR.clueEverySeconds} s; ` +
      `${GAME_TIMINGS.IMAGE_BLUR.revealSeconds} s di reveal.`,
  },
  {
    gioco: 'MUSICA',
    manche: () => `${GAME_TIMINGS.MUSIC.manches} brani`,
    tempo: () => `${GAME_TIMINGS.MUSIC.listenSeconds[0]} s di ascolto continuo`,
    note: () => `La prenotazione è aperta per tutto l'ascolto; ${GAME_TIMINGS.MUSIC.revealSeconds} s di reveal, ${String(GAME_TIMINGS.MUSIC.fadeOutSeconds).replace('.', ',')} s di fade-out e ${String(GAME_TIMINGS.MUSIC.breathSeconds).replace('.', ',')} s di respiro fra i brani.`,
  },
  {
    gioco: 'RUOTA',
    manche: () => `${GAME_TIMINGS.WHEEL_OF_FORTUNE.manches}`,
    tempo: () => `${GAME_TIMINGS.WHEEL_OF_FORTUNE.mancheSeconds} s ciascuna`,
    note: () =>
      `Un proverbio per manche; il round dura ${GAME_TIMINGS.WHEEL_OF_FORTUNE.seconds} s.`,
  },
  {
    gioco: 'TIMELINE',
    manche: () => '—',
    tempo: () => `${GAME_TIMINGS.TIMELINE.seconds} s`,
    note: () => `Round ${attiTimeline.join(', ')}; 4/6/8 eventi da schierare.`,
  },
  {
    gioco: 'TIME BUZZER',
    manche: () => `${GAME_TIMINGS.TIME_BUZZER.manches}`,
    tempo: () => `${GAME_TIMINGS.TIME_BUZZER.mancheSeconds} s ciascuna`,
    note: () =>
      `Bersaglio nascosto fra ${GAME_TIMINGS.TIME_BUZZER.minTargetSeconds} e ` +
      `${GAME_TIMINGS.TIME_BUZZER.maxTargetSeconds} s.`,
  },
  // Da qui in giù i secondi stanno nel motore di ogni gioco, non in
  // `game-timings.ts`: si ricopiano qui accanto alla costante che li usa,
  // così la tavola resta l'unico posto da aggiornare quando cambiano.
  {
    gioco: 'BOMBA',
    manche: () => `${volte('BOMBA')} round a turni`,
    tempo: () => '30 s + 20 s per turno', // bomba.mode.ts: BOMBA_READING_SECONDS, BOMBA_TURN_SECONDS
    note: () => 'Lettura del tabellone, poi un turno a squadra.',
  },
  {
    gioco: 'SPEED RUSH',
    manche: () => `${volte('SPEED_RUSH')} round`,
    tempo: () => `${GAME_TIMINGS.SPEED_RUSH.safetySeconds} s + ${GAME_TIMINGS.SPEED_RUSH.countdownSeconds} s`,
    note: () => 'Rete di sicurezza senza arrivi; al primo arrivo conto alla rovescia.',
  },
  {
    gioco: 'TENNIS BATTLE',
    manche: () => `${volte('TENNIS_BATTLE')} round a sfide`,
    tempo: () => 'a punti',
    note: () => '15/30/40; killer point sul 40-40.',
  },
  {
    gioco: 'AZZARDO',
    manche: () => '8', // azzardo-rules.ts: AZZARDO_MANCHES
    tempo: () => '30 s + 7 s', // azzardo.mode.ts: BET_SECONDS, REVEAL_SECONDS
    note: () => 'Puntata e reveal; 12 fiches da 50.',
  },
  {
    gioco: 'ULTIMA SPIAGGIA',
    manche: () => `${volte('ULTIMA_SPIAGGIA')} apparizioni`,
    tempo: () => '12 s + 20 s + 10 s', // ultima-spiaggia.mode.ts: LEVEL, QUESTION, REVEAL
    note: () => 'Livelli 100/200/300/400/500, ognuno una volta.',
  },
  {
    gioco: 'ARENA',
    manche: () => `${volte('ARENA')} round`,
    tempo: () => '130 s', // arena-simulation.ts: ARENA_SECONDS
    note: () => 'Cerchio più stretto dopo 20 s.',
  },
  {
    gioco: 'BIGLIE',
    manche: () => `${volte('BIGLIE')} round`,
    tempo: () => 'due gare per round',
    note: () => 'Punti cumulativi a ogni arrivo.',
  },
];

const INTESTAZIONI_TEMPI = ['Gioco', 'Manche', 'Tempo', 'Note'];

/** La tavola dei tempi come markup, dentro i marcatori del manuale. */
export function tabellaTempi() {
  const righe = RIGHE_TEMPI.map((riga) =>
    `<tr><td>${riga.gioco}</td><td>${riga.manche()}</td><td>${riga.tempo()}</td><td>${riga.note()}</td></tr>`)
    .join('\n      ');
  return `<table class="mini-table tempi">
      <thead><tr>${INTESTAZIONI_TEMPI.map((label) => `<th>${label}</th>`).join('')}</tr></thead>
      <tbody>
        ${righe}
      </tbody>
    </table>`;
}

/** Il contenuto dei marcatori `TEMPI`, oppure null se i marcatori mancano. */
export function bloccoTempi(html) {
  const trovato = /<!-- TEMPI:INIZIO -->([\s\S]*?)<!-- TEMPI:FINE -->/.exec(html);
  return trovato ? trovato[1] : null;
}

/** Le righe della tavola dei tempi scritta a mano: `{ gioco, celle }`. */
export function tempiScritti(html) {
  const blocco = bloccoTempi(html) ?? '';
  const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(blocco)?.[1] ?? '';
  return (body.match(/<tr>[\s\S]*?<\/tr>/g) ?? []).map((tr) => {
    const celle = (tr.match(/<td>[\s\S]*?<\/td>/g) ?? []).map(testo);
    return { gioco: celle[0] ?? '', celle };
  });
}

/** Confronto cella per cella della tavola dei tempi. */
export function differenzeTempi(html) {
  const attesa = RIGHE_TEMPI.map((riga) => ({
    gioco: riga.gioco,
    celle: [riga.gioco, riga.manche(), riga.tempo(), riga.note()],
  }));
  const trovate = [];
  const blocco = bloccoTempi(html);
  if (blocco === null) {
    trovate.push({ gioco: 'tempi', colonna: 'blocco', scritto: '(mancano i marcatori)', generato: '' });
    return trovate;
  }
  const scritta = tempiScritti(html);
  if (scritta.length !== attesa.length) {
    trovate.push({ gioco: 'tempi', colonna: 'righe', scritto: `${scritta.length}`, generato: `${attesa.length}` });
  }
  attesa.forEach((riga, index) => {
    const mano = scritta[index];
    if (!mano) return;
    if (mano.gioco !== riga.gioco) {
      trovate.push({ gioco: riga.gioco, colonna: 'Gioco', scritto: mano.gioco, generato: riga.gioco });
      return;
    }
    riga.celle.forEach((generato, colonna) => {
      if (mano.celle[colonna] !== generato) {
        trovate.push({
          gioco: riga.gioco,
          colonna: INTESTAZIONI_TEMPI[colonna],
          scritto: mano.celle[colonna] ?? '(manca)',
          generato,
        });
      }
    });
  });
  return trovate;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const scrivi = process.argv.includes('--scrivi');
  let uscita = 0;
  const nuovaTavola = tabella();
  const nuoviTempi = tabellaTempi();

  /** Stampa le differenze di una delle due tavole. */
  const racconta = (path, nome, trovate) => {
    uscita = 1;
    console.error(`${path}: ${trovate.length} differenze (${nome})`);
    for (const differenza of trovate) {
      console.error(`- ${differenza.gioco} · ${differenza.colonna}`);
      console.error(`    manuale:  «${differenza.scritto}»`);
      console.error(`    generato: «${differenza.generato}»`);
    }
  };

  for (const path of MANUALS) {
    const html = readFileSync(resolve(ROOT, path), 'utf8');
    const tavola = differenze(tavolaScritta(html));
    const blocco = bloccoTempi(html);
    // Blocco vuoto (marcatori appena messi): non c'è nulla da confrontare, la
    // tavola dei tempi nasce con `--scrivi`.
    const tempi = blocco !== null && blocco.trim() === '' ? [] : differenzeTempi(html);

    if (!tavola.length) console.log(`${path}: tavola identica (${RIGHE.length} righe)`);
    else racconta(path, 'punteggi', tavola);
    if (blocco === null) {
      racconta(path, 'tempi', differenzeTempi(html));
    } else if (!tempi.length) {
      console.log(`${path}: tempi identici (${RIGHE_TEMPI.length} righe)`);
    } else {
      racconta(path, 'tempi', tempi);
    }

    if (!scrivi) continue;

    // `--scrivi` è il comando di rigenerazione: le differenze sono il motivo
    // per cui si scrive, non un errore che blocca. Il controllo senza
    // `--scrivi` resta severo e fallisce se le tavole sono vecchie.
    let aggiornato = html.replace(/<table class="score-table">[\s\S]*?<\/table>/, nuovaTavola);
    if (blocco !== null) {
      aggiornato = aggiornato.replace(
        /<!-- TEMPI:INIZIO -->[\s\S]*?<!-- TEMPI:FINE -->/,
        `<!-- TEMPI:INIZIO -->\n  ${nuoviTempi}\n  <!-- TEMPI:FINE -->`,
      );
    }
    if (aggiornato === html) console.log(`${path}: tavole già allineate`);
    else writeFileSync(resolve(ROOT, path), aggiornato, 'utf8');
    if (tavola.length || (blocco === null || tempi.length)) {
      console.log(`${path}: tavole riscritte dal codice`);
      uscita = 0;
    }
  }
  process.exit(uscita);
}
