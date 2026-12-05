/**
 * T-7 — onde radiali attorno al vinile della Musica.
 *
 * <p>Una corona di barre disposte a raggiera attorno al disco: partono appena
 * fuori dal bordo (52% del lato dello stage) e si allungano verso l'esterno
 * fino al 72%. I numeri stanno qui, e non nel componente, perché sono cose che
 * si provano senza browser: angoli equispaziati, inviluppo sempre dentro 0–1,
 * stesso seme per brano → stessa forma.</p>
 *
 * <p>L'ampiezza è **sintetica** (somma di tre seni con fasi diverse per barra):
 * non si tocca il canale audio, quindi niente `AnalyserNode` sulla musica. Il
 * componente scrive `transform: scaleY()` e `opacity`, mai `height` o `d`.</p>
 */

/** Barre della corona in TV. */
export const ONDE_BARRE = 64;
/** A telefono il disco è piccolo: metà barre, stessa forma. */
export const ONDE_BARRE_TELEFONO = 32;

/** Raggio interno come frazione del lato dello stage: appena fuori dal disco. */
export const ONDE_RAGGIO_INTERNO = 0.52;
/** Raggio esterno come frazione del lato: quanto può arrivare una barra piena. */
export const ONDE_RAGGIO_ESTERNO = 0.72;

/** Barra a riposo: corta. */
export const ONDE_SCALA_RIPOSO = 0.14;
/** Barra a riposo: spenta ma leggibile. */
export const ONDE_OPACITA_RIPOSO = 0.35;
/** Aggiornamento delle barre: 30 Hz, non un frame per schermo. */
export const ONDE_HZ = 30;

export interface OndaBarra {
  /** Gradi sul cerchio: la prima barra sta in cima. */
  angolo: number;
  /** Lunghezza della barra, 0–1 dello spazio fra i due raggi. */
  scala: number;
  /** Opacità: piena in ascolto, bassa a riposo. */
  opacita: number;
}

/** Seme stabile del brano (FNV-1a a 32 bit): lo stesso brano, la stessa onda. */
export function semeOnde(key: string | null | undefined): number {
  let hash = 2166136261;
  const text = String(key ?? '');
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Angolo della barra `index`: corona equispaziata, 0° in cima. */
export function angoloBarra(index: number, barre: number = ONDE_BARRE): number {
  const totale = Math.max(1, Math.floor(barre));
  return (360 / totale) * (index % totale);
}

/**
 * Inviluppo sintetico della barra `index` al tempo `tempoSeconds`, sempre in
 * 0–1. Tre seni con fasi diverse (una dipende dal seme, una dal brano) danno
 * un movimento che non ripete lo stesso disegno a ogni giro.
 */
export function ampiezzaBarra(
  index: number,
  barre: number,
  tempoSeconds: number,
  seme: number,
  suona: boolean,
): number {
  if (!suona) return 0;
  const totale = Math.max(1, Math.floor(barre));
  const t = Number.isFinite(tempoSeconds) ? Math.max(0, tempoSeconds) : 0;
  const fase = ((Number(seme) || 0) % 997) / 997 * Math.PI * 2;
  const passo = (index / totale) * Math.PI * 2;
  const a = Math.sin(t * 2.1 + passo * 3 + fase);
  const b = Math.sin(t * 3.7 - passo * 5 + fase * 1.7);
  const c = Math.sin(t * 5.3 + passo * 2 + fase * 0.6);
  // Pesi che sommano 1: il risultato sta in −1…1 senza need di clamp arbitrari.
  const grezzo = a * 0.5 + b * 0.3 + c * 0.2;
  return Math.min(1, Math.max(0, 0.5 + 0.5 * grezzo));
}

/** Tutte le barre in un colpo: una sola chiamata per frame. */
export function ondeBarre(
  barre: number,
  tempoSeconds: number,
  seme: number,
  suona: boolean,
): OndaBarra[] {
  const totale = Math.max(1, Math.floor(barre));
  const risultato: OndaBarra[] = [];
  for (let index = 0; index < totale; index += 1) {
    const ampiezza = ampiezzaBarra(index, totale, tempoSeconds, seme, suona);
    risultato.push({
      angolo: angoloBarra(index, totale),
      scala: suona ? ONDE_SCALA_RIPOSO + (1 - ONDE_SCALA_RIPOSO) * ampiezza : ONDE_SCALA_RIPOSO,
      opacita: suona ? 0.55 + 0.45 * ampiezza : ONDE_OPACITA_RIPOSO,
    });
  }
  return risultato;
}

/**
 * Lunghezza media della corona: serve agli anelli T-2, che respirano con la
 * stessa onda invece di leggere l'audio.
 */
export function energiaOnde(barre: readonly OndaBarra[]): number {
  if (barre.length === 0) return 0;
  const somma = barre.reduce((totale, barra) => totale + barra.scala, 0);
  return somma / barre.length;
}
