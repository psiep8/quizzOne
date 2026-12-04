/**
 * Sprite dei personaggi della caccia.
 *
 * <p>I fogli sono generati da `scripts/caccia/personaggi.py`: 5 colonne
 * (fermo + quattro passi) per 4 righe (giù, su, sinistra, destra), celle
 * 24×32 px. Il tema decide maglia, gonna/pantaloni, pelle e capelli, così
 * uomo e donna non sono due cerchi uguali. Se il foglio non è ancora
 * arrivato si disegna una sagoma distinta, mai lo stesso cerchio per tutti.</p>
 */

import type { Direction } from '../prova/caccia-engine';
import { CACCIA_BASE } from '../prova/caccia-map';

export type CacciaGenere = 'uomo' | 'donna';

export const CACCIA_TEMA_DEFAULT = 'editorial-acid';
export const PERSONAGGIO_CELL = { width: 24, height: 32 };
/** Piedi del personaggio dentro la cella: àncora a terra, non al centro. */
export const PERSONAGGIO_PIEDE = 30;

const RIGHE: Record<Direction, number> = { giu: 0, su: 1, sinistra: 2, destra: 3 };
const fogli = new Map<string, HTMLImageElement>();
const fogliRotti = new Set<string>();

export function generePersonaggio(raw: unknown): CacciaGenere {
  return raw === 'donna' ? 'donna' : 'uomo';
}

export function direzionePersonaggio(raw: unknown): Direction {
  return raw === 'su' || raw === 'sinistra' || raw === 'destra' ? raw : 'giu';
}

export function temaPersonaggio(raw: unknown): string {
  return typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : CACCIA_TEMA_DEFAULT;
}

export function personaggioUrl(
  mapSlug: string,
  tema: string,
  genere: CacciaGenere,
  base: string = CACCIA_BASE,
): string {
  return `${base}/${mapSlug}/personaggi/${temaPersonaggio(tema)}-${genere}.png`;
}

function foglio(mapSlug: string, tema: string, genere: CacciaGenere): HTMLImageElement | null {
  const url = personaggioUrl(mapSlug, tema, genere);
  if (fogliRotti.has(url)) return null;
  const cached = fogli.get(url);
  if (cached !== undefined) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  const image = new Image();
  image.decoding = 'async';
  image.addEventListener('error', () => fogliRotti.add(url));
  image.src = url;
  fogli.set(url, image);
  return null;
}

/**
 * Vero quando il foglio del personaggio è già decodificato: solo allora il
 * segnaposto composto si può mettere in cache, invece di congelare la sagoma
 * di ripiego del primo frame.
 */
export function personaggioPronto(
  mapSlug: string,
  tema: string,
  character: unknown,
  base: string = CACCIA_BASE,
): boolean {
  const url = personaggioUrl(mapSlug, temaPersonaggio(tema), generePersonaggio(character), base);
  const cached = fogli.get(url);
  return cached !== undefined && cached.complete && cached.naturalWidth > 0;
}

/** Hanno la stessa forma, ma gonna e capelli lunghi distinguono la donna. */
function sagoma(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  genere: CacciaGenere,
  scala: number,
): void {
  const w = 18 * scala;
  const h = 30 * scala;
  const left = x - w / 2;
  const top = y - h;
  ctx.fillStyle = '#fff8e8';
  ctx.strokeStyle = '#15150f';
  ctx.lineWidth = Math.max(1.5, 2 * scala);
  ctx.beginPath();
  ctx.arc(x, top + 4 * scala, 4 * scala, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff4d2e';
  ctx.beginPath();
  if (genere === 'donna') {
    ctx.moveTo(left, top + 10 * scala);
    ctx.lineTo(left + w, top + 10 * scala);
    ctx.lineTo(x + 7 * scala, y - 2 * scala);
    ctx.lineTo(x - 7 * scala, y - 2 * scala);
    ctx.closePath();
  } else {
    ctx.rect(left, top + 10 * scala, w, h - 12 * scala);
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#15150f';
  ctx.fillRect(x - 5 * scala, y - 2 * scala, 3 * scala, 2 * scala);
  ctx.fillRect(x + 2 * scala, y - 2 * scala, 3 * scala, 2 * scala);
}

export interface DisegnaPersonaggio {
  x: number;
  y: number;
  mapSlug: string;
  tema?: string;
  character?: unknown;
  direction?: unknown;
  /** Moltiplicatore della cella 24×32; 1 = dimensione nativa. */
  scala?: number;
  /** Colonna del passo (0 fermo, 1..4 camminata). */
  passo?: number;
}

/**
 * Disegna il personaggio con i piedi in (x, y), sopra la mappa.
 * Il canvas può essere scalato dal CSS: lo sprite resta pixel art.
 */
export function disegnaPersonaggio(
  ctx: CanvasRenderingContext2D,
  opzioni: DisegnaPersonaggio,
): void {
  const scala = opzioni.scala ?? 1;
  const genere = generePersonaggio(opzioni.character);
  const tema = temaPersonaggio(opzioni.tema);
  const sheet = foglio(opzioni.mapSlug, tema, genere);
  if (sheet === null) {
    sagoma(ctx, opzioni.x, opzioni.y, genere, scala);
    return;
  }
  const colonna = Math.max(0, Math.min(4, Math.round(opzioni.passo ?? 0)));
  const riga = RIGHE[direzionePersonaggio(opzioni.direction)];
  const larghezza = PERSONAGGIO_CELL.width * scala;
  const altezza = PERSONAGGIO_CELL.height * scala;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sheet,
    colonna * PERSONAGGIO_CELL.width,
    riga * PERSONAGGIO_CELL.height,
    PERSONAGGIO_CELL.width,
    PERSONAGGIO_CELL.height,
    Math.round(opzioni.x - larghezza / 2),
    Math.round(opzioni.y - PERSONAGGIO_PIEDE * scala),
    larghezza,
    altezza,
  );
  ctx.restore();
}
