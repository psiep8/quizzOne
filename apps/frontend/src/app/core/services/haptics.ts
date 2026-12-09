/**
 * Aptica del telefono, con i limiti veri dei browser (dicembre 2026).
 *
 * - Android (Chrome, Samsung Internet): `navigator.vibrate` funziona, ma solo
 *   dopo un tocco vero e con la pagina in primo piano. Le impostazioni di
 *   sistema possono spegnere la vibrazione.
 * - iPhone/iPad (Safari e ogni browser iOS): `navigator.vibrate` non esiste e
 *   WebKit ha dichiarato di non volerlo implementare. L'unico segnale che una
 *   pagina web può far sentire è il tick di un vero `<input type="checkbox"
 *   switch>` toccato dal dito (iOS 17.4+; da iOS 26.5 solo con un tocco reale,
 *   non da script).
 *
 * Per questo l'interruttore non si crea da JavaScript: sta nel template, sopra
 * la zona da toccare. Qui restano il rilevamento e la chiamata Android.
 */

/** Vero su iPhone/iPad (anche iPadOS che si presenta come Mac). */
export function iosConInterruttore(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const apple = /iPhone|iPad|iPod/i.test(ua)
    || (/Macintosh|MacIntel/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
  return apple && typeof window !== 'undefined' && 'ontouchstart' in window;
}

/**
 * Due pattern distinti per l'esito del Quiz. Il giusto è un colpo breve e
 * leggero; lo sbagliato è due colpi più lunghi e si sente anche in tasca.
 */
export function patternEsito(giusto: boolean): number[] {
  return giusto ? [45] : [150, 80, 150];
}

/** Vero se il browser accetta `navigator.vibrate` (Android, non iPhone). */
export function vibrazioneDisponibile(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/**
 * Vibra adesso. Restituisce `true` solo se il browser ha accettato il modello:
 * non prova che il motore ci sia (Chrome desktop risponde `true` senza motore).
 */
export function vibra(pattern: number | number[]): boolean {
  if (!vibrazioneDisponibile()) return false;
  // In un iframe il browser può negarla: si prova lo stesso, senza dare per
  // scontato che sia bloccata. La pagina vera non è in un iframe.
  try {
    return navigator.vibrate(pattern);
  } catch {
    return false;
  }
}
