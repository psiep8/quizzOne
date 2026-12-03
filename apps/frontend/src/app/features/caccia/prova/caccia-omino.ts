/**
 * Omino del telefono: 32×32, contorno scuro, quattro direzioni, quattro passi.
 *
 * <p>È disegnato a pixel qui e non preso dai fogli della TV: a 8 px/m un 32×32
 * è alto 4 m sulla mappa, la misura giusta per un personaggio di pixel art che
 * deve leggersi su un telefono. Due generi distinti (capelli, gonna o
 * pantaloni), colori dalla palette del tema, ombra ellittica sotto i piedi.</p>
 */

import type { Direction } from './caccia-engine';

export type OminoGenere = 'uomo' | 'donna';

export interface OminoOpzioni {
  /** Piedi dell'omino, in pixel logici del canvas. */
  x: number;
  y: number;
  direction: Direction;
  /** 0-4: quale colonna della camminata. */
  frame: number;
  genere: OminoGenere;
  maglia: string;
  pantaloni: string;
}

export const OMINO_CELL = 32;
const PELLE = '#e8b58c';
const CAPELLI = '#3c2a1f';
const SCARPE = '#15150f';

const BOBBLE = [0, 1, 0, 1];
const GAMBA = [0, 2, 0, -2];

export function disegnaOmino(ctx: CanvasRenderingContext2D, o: OminoOpzioni): void {
  const frame = ((Math.round(o.frame) % 4) + 4) % 4;
  const bob = BOBBLE[frame];
  const passo = GAMBA[frame];
  const sinistra = o.direction === 'sinistra';
  const dietro = o.direction === 'su';
  const profilo = o.direction === 'destra' || sinistra;
  const origineX = Math.round(o.x) - OMINO_CELL / 2;
  const origineY = Math.round(o.y) - OMINO_CELL + 1;

  const piece = (x: number, y: number, w: number, h: number, colore: string): void => {
    const left = origineX + (sinistra ? OMINO_CELL - x - w : x);
    ctx.fillStyle = SCARPE;
    ctx.fillRect(left - 1, origineY + y - 1, w + 2, h + 2);
    ctx.fillStyle = colore;
    ctx.fillRect(left, origineY + y, w, h);
  };

  // Gambe e scarpe: il passo alternato dà il rimbalzo, senza bob decorativo.
  const gambaAlta = 22 + bob;
  piece(10, gambaAlta + passo, 4, 8, o.genere === 'uomo' ? o.pantaloni : PELLE);
  piece(18, gambaAlta - passo, 4, 8, o.genere === 'uomo' ? o.pantaloni : PELLE);
  piece(10, 30 + passo, 4, 2, SCARPE);
  piece(18, 30 - passo, 4, 2, SCARPE);

  if (o.genere === 'donna') {
    // Gonna: trapezio, non gonna lunga.
    piece(9, 19 + bob, 14, 5, o.pantaloni);
    piece(10, 24 + bob, 12, 2, o.pantaloni);
  }

  const torso = o.genere === 'uomo' ? 19 : 17;
  piece(9, 12 + bob, 14, torso - 12 + bob > 0 ? torso - 12 : 5, o.maglia);

  // Braccia: una avanti, una indietro, seguendo il passo.
  if (!profilo) {
    piece(6, 13 + bob + passo, 3, 7, o.maglia);
    piece(23, 13 + bob - passo, 3, 7, o.maglia);
    piece(6, 20 + bob + passo, 3, 3, PELLE);
    piece(23, 20 + bob - passo, 3, 3, PELLE);
  } else {
    piece(12, 13 + bob + passo, 4, 7, o.maglia);
    piece(12, 20 + bob + passo, 4, 3, PELLE);
  }

  // Testa con contorno, capelli e occhi solo quando si vede la faccia.
  piece(10, 3 + bob, 12, 10, PELLE);
  if (dietro) {
    piece(9, 2 + bob, 14, 10, CAPELLI);
  } else {
    piece(9, 2 + bob, 14, 5, CAPELLI);
    if (profilo) {
      piece(18, 5 + bob, 5, 4, CAPELLI);
      const occhio = sinistra ? 11 : 18;
      piece(occhio, 8 + bob, 2, 2, CAPELLI);
      piece(sinistra ? 14 : 12, 11 + bob, 3, 1, '#b3765a');
    } else {
      piece(10, 5 + bob, 3, 3, CAPELLI);
      piece(19, 5 + bob, 3, 3, CAPELLI);
      piece(12, 8 + bob, 2, 2, CAPELLI);
      piece(19, 8 + bob, 2, 2, CAPELLI);
      piece(15, 11 + bob, 3, 1, '#b3765a');
    }
    if (o.genere === 'donna') {
      piece(8, 4 + bob, 2, 9, CAPELLI);
      piece(22, 4 + bob, 2, 9, CAPELLI);
    }
  }

  // Targhetta del nome a pixel, sopra la testa.
  ctx.fillStyle = SCARPE;
  ctx.fillRect(origineX + 9, origineY - 4, 14, 1);
}

/** Ombra ellittica ai piedi: l'omino sta sulla mappa, non ci galleggia. */
export function disegnaOmbra(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raggio = 9,
): void {
  ctx.fillStyle = 'rgba(21, 21, 15, 0.22)';
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y), raggio, Math.max(2, Math.round(raggio / 3)), 0, 0, Math.PI * 2);
  ctx.fill();
}
