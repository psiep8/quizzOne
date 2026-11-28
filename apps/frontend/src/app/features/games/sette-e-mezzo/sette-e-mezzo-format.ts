import { SETTE_E_MEZZO_TARGET } from './sette-e-mezzo-rules';

/**
 * Formattazione unica dei totali del Sette e Mezzo [M-01].
 *
 * <p>Il totale si legge sempre a parole: «MEZZO», «CINQUE E MEZZO», «SETTE E
 * MEZZO», «SBALLATO · OTTO E MEZZO». Nessun `.5`, nessuna virgola, nessun
 * simbolo `½`: TV, telefono, regia, riepilogo, manuale e demo passano da qui.
 * La cifra con la virgola si leggeva come un punteggio qualsiasi e sul telefono
 * arrivava perfino grezza (`handTotal` stampato senza formato).</p>
 *
 * <p>È puro e senza dipendenze: `sette-e-mezzo-format.spec.ts` lo prova su tutti
 * i totali possibili e un controllo statico rifiuta i template che stampano un
 * totale senza passare da qui.</p>
 */

const SMALL = [
  'ZERO', 'UNO', 'DUE', 'TRE', 'QUATTRO', 'CINQUE', 'SEI', 'SETTE', 'OTTO', 'NOVE',
  'DIECI', 'UNDICI', 'DODICI', 'TREDICI', 'QUATTORDICI', 'QUINDICI', 'SEDICI',
  'DICIASSETTE', 'DICIOTTO', 'DICIANNOVE',
];

const TENS = ['', '', 'VENTI', 'TRENTA', 'QUARANTA', 'CINQUANTA', 'SESSANTA', 'SETTANTA', 'OTTANTA', 'NOVANTA'];

const HUNDREDS = ['', 'CENTO', 'DUECENTO', 'TRECENTO', 'QUATTROCENTO', 'CINQUECENTO', 'SEICENTO', 'SETTECENTO', 'OTTOCENTO', 'NOVECENTO'];

/** Intero da 0 a 999 a parole; fuori scala restituisce la stringa vuota. */
function integerWords(value: number): string {
  if (!Number.isFinite(value) || value < 0 || value >= 1000) return '';
  const whole = Math.floor(value + 1e-9);
  if (whole < 20) return SMALL[whole];

  const hundreds = Math.floor(whole / 100);
  const rest = whole % 100;
  const head = HUNDREDS[hundreds];
  if (rest === 0) return head;

  const tens = Math.floor(rest / 10);
  const unit = rest % 10;
  if (tens === 0) return `${head}${SMALL[unit]}`;
  if (unit === 0) return `${head}${TENS[tens]}`;

  // «VENTUNO», «VENTOTTO»: la decina perde la vocale davanti a uno e otto.
  const stem = unit === 1 || unit === 8 ? TENS[tens].slice(0, -1) : TENS[tens];
  return `${head}${stem}${SMALL[unit]}`;
}

/** Totale a parole, mezzo incluso: 0,5 → MEZZO, 7,5 → SETTE E MEZZO. */
export function setteEMezzoWords(total: number): string {
  const value = Math.round(total * 10) / 10;
  const whole = Math.floor(value + 1e-9);
  const half = value - whole > 0.25;
  const words = integerWords(whole);

  if (!words) return '';
  if (!half) return words;
  if (whole === 0) return 'MEZZO';
  return `${words} E MEZZO`;
}

/** Sballato: il totale resta nello stesso formato, dopo il timbro. */
function isOverTarget(total: number): boolean {
  return total > SETTE_E_MEZZO_TARGET + 1e-9;
}

/**
 * Testo unico del totale. `—` quando il valore non è un numero; sopra il
 * traguardo il testo è `SBALLATO · <totale a parole>`.
 */
export function formatSetteEMezzo(total: unknown): string {
  // Solo un numero è un totale: `null` non è zero.
  if (typeof total !== 'number' || !Number.isFinite(total)) return '—';
  const value = total;

  const words = setteEMezzoWords(value);
  if (!words) return isOverTarget(value) ? 'SBALLATO' : '—';
  return isOverTarget(value) ? `SBALLATO · ${words}` : words;
}
