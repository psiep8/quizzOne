/**
 * Omino del telefono: 48×48, contorno scuro, quattro direzioni, quattro passi.
 *
 * <p>È disegnato a pixel qui e non preso dai fogli della TV: a 8 px/m un 48×48
 * è alto 6 m sulla mappa, abbastanza da leggere capelli, viso, giacca e scarpe
 * su un telefono. Due generi distinti (uomo, donna), colori dalla palette del
 * tema, ombra ellittica sotto i piedi. Il profilo mostra naso, orecchio e una
 * sola gamba davanti; di spalle si vede solo la capigliatura.</p>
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

export const OMINO_CELL = 48;

const CONTORNO = '#17160f';
const PELLE = '#eec39a';
const PELLE_SCURO = '#c98f68';
const PELLE_LUCE = '#f7d4b2';
const CAPELLI = '#38271d';
const CAPELLI_LUCE = '#5c4330';
const SCARPE = '#171712';
const SUOLA = '#4a4938';
const BIANCO = '#fff8e8';
const BOCCA = '#a9604a';

const BOBBLE = [0, 1, 0, 1];
const GAMBA = [0, 2, 0, -2];

/** Schiarisce o scurisce un colore esadecimale, per le ombre della stoffa. */
function tono(hex: string, fattore: number): string {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * fattore)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * fattore)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * fattore)));
  return `rgb(${r}, ${g}, ${b})`;
}

export function disegnaOmino(ctx: CanvasRenderingContext2D, o: OminoOpzioni): void {
  const frame = ((Math.round(o.frame) % 4) + 4) % 4;
  const bob = BOBBLE[frame];
  const passo = GAMBA[frame];
  const sinistra = o.direction === 'sinistra';
  const dietro = o.direction === 'su';
  const profilo = o.direction === 'destra' || sinistra;
  const origineX = Math.round(o.x) - OMINO_CELL / 2;
  const origineY = Math.round(o.y) - OMINO_CELL + 1;
  const magliaScura = tono(o.maglia, 0.72);
  const magliaLuce = tono(o.maglia, 1.18);
  const pantaloniScuri = tono(o.pantaloni, 0.72);

  const piece = (x: number, y: number, w: number, h: number, colore: string, bordo = false): void => {
    const left = origineX + (sinistra ? OMINO_CELL - x - w : x);
    if (bordo) {
      ctx.fillStyle = CONTORNO;
      ctx.fillRect(left - 1, origineY + y - 1, w + 2, h + 2);
    }
    ctx.fillStyle = colore;
    ctx.fillRect(left, origineY + y, w, h);
  };

  // Capelli lunghi dietro la schiena (donna) e dietro il corpo in generale.
  if (o.genere === 'donna') {
    piece(11, 7 + bob, 5, 18, CAPELLI, true);
    piece(32, 7 + bob, 5, 18, CAPELLI, true);
    if (!dietro && !profilo) {
      piece(11, 22 + bob, 4, 3, CAPELLI_LUCE);
      piece(33, 22 + bob, 4, 3, CAPELLI_LUCE);
    }
  }

  // Gambe e scarpe: il passo alternato alza un piede, non tutta la figura.
  if (o.genere === 'uomo' || profilo) {
    const gambaAlta = Math.max(0, passo);
    const gambaBassa = Math.max(0, -passo);
    piece(15, 35 - gambaAlta, 7, 8 - gambaAlta, o.pantaloni, true);
    piece(16, 36 - gambaAlta, 5, 6 - gambaAlta, pantaloniScuri);
    piece(26, 35 - gambaBassa, 7, 8 - gambaBassa, o.pantaloni, true);
    piece(27, 36 - gambaBassa, 5, 6 - gambaBassa, pantaloniScuri);
    piece(14, 43 - gambaAlta, 9, 4, SCARPE, true);
    piece(15, 44 - gambaAlta, 7, 1, SUOLA);
    piece(26, 43 - gambaBassa, 9, 4, SCARPE, true);
    piece(27, 44 - gambaBassa, 7, 1, SUOLA);
  } else {
    piece(15, 37 - Math.max(0, passo), 6, 6, PELLE_SCURO, true);
    piece(27, 37 - Math.max(0, -passo), 6, 6, PELLE_SCURO, true);
    piece(14, 43 - Math.max(0, passo), 9, 4, SCARPE, true);
    piece(25, 43 - Math.max(0, -passo), 9, 4, SCARPE, true);
  }

  // Gonna della donna: trapezio a tre righe, non gonna lunga.
  if (o.genere === 'donna') {
    piece(13, 30 + bob, 22, 3, o.pantaloni, true);
    piece(12, 33 + bob, 24, 3, o.pantaloni, true);
    piece(11, 36 + bob, 26, 3, o.pantaloni, true);
    piece(13, 37 + bob, 2, 1, pantaloniScuri);
    piece(22, 37 + bob, 2, 1, pantaloniScuri);
    piece(31, 37 + bob, 2, 1, pantaloniScuri);
  }

  // Braccia: una avanti, una indietro, con la mano in tinta pelle.
  if (profilo) {
    const avanti = o.direction === 'destra';
    if (!dietro) {
      piece(avanti ? 29 : 14, 22 + bob + Math.max(0, passo), 5, 11, o.maglia, true);
      piece(avanti ? 29 : 14, 32 + bob + Math.max(0, passo), 5, 4, PELLE, true);
    }
  } else if (!dietro) {
    piece(9, 22 + bob + Math.max(0, passo), 5, 11, o.maglia, true);
    piece(9, 32 + bob + Math.max(0, passo), 5, 4, PELLE, true);
    piece(34, 22 + bob + Math.max(0, -passo), 5, 11, o.maglia, true);
    piece(34, 32 + bob + Math.max(0, -passo), 5, 4, PELLE, true);
  } else {
    piece(9, 22 + bob, 5, 11, o.maglia, true);
    piece(34, 22 + bob, 5, 11, o.maglia, true);
    piece(9, 32 + bob, 5, 4, PELLE, true);
    piece(34, 32 + bob, 5, 4, PELLE, true);
  }

  // Giacca: contorno, spalle in luce, fianco in ombra, colletto e bottoni.
  piece(14, 20 + bob, 20, 13, o.maglia, true);
  piece(15, 21 + bob, 18, 2, magliaLuce);
  piece(31, 23 + bob, 4, 8, magliaScura);
  piece(22, 18 + bob, 4, 4, PELLE, true);
  piece(19, 21 + bob, 3, 4, BIANCO);
  piece(27, 21 + bob, 3, 4, BIANCO);
  piece(22, 21 + bob, 2, 3, PELLE_SCURO);
  piece(23, 27 + bob, 2, 2, magliaScura);
  piece(23, 30 + bob, 2, 2, magliaScura);

  // Cintura con fibbia, solo sull'uomo (la donna ha la gonna).
  if (o.genere === 'uomo') {
    piece(14, 32 + bob, 20, 2, '#241d15');
    piece(23, 32 + bob, 3, 2, '#d8b45a');
  }

  // Testa: contorno, mascella in ombra, orecchio e ciuffi.
  piece(14, 3 + bob, 20, 16, PELLE, true);
  piece(15, 4 + bob, 18, 1, PELLE_LUCE);
  piece(15, 17 + bob, 18, 1, PELLE_SCURO);
  piece(15, 18 + bob, 3, 1, PELLE_SCURO);
  piece(30, 18 + bob, 3, 1, PELLE_SCURO);
  piece(12, 9 + bob, 3, 5, PELLE_SCURO, true);
  piece(33, 9 + bob, 3, 5, PELLE_SCURO, true);

  if (dietro) {
    piece(14, 2 + bob, 20, 16, CAPELLI, true);
    piece(16, 3 + bob, 3, 12, CAPELLI_LUCE);
    piece(24, 3 + bob, 2, 12, CAPELLI_LUCE);
    piece(14, 18 + bob, 20, 2, CAPELLI);
  } else if (profilo) {
    // Capelli: calotta, nuca e ciuffo sulla fronte.
    piece(14, 2 + bob, 20, 6, CAPELLI, true);
    piece(14, 4 + bob, 6, 10, CAPELLI, true);
    piece(16, 3 + bob, 4, 2, CAPELLI_LUCE);
    piece(26, 2 + bob, 6, 2, CAPELLI_LUCE);
    // Faccia di profilo: naso sporgente, un occhio, bocca e orecchio.
    piece(32, 10 + bob, 4, 4, PELLE, true);
    piece(34, 12 + bob, 2, 2, PELLE_SCURO);
    piece(25, 9 + bob, 4, 3, BIANCO);
    piece(27, 10 + bob, 1, 2, CONTORNO);
    piece(24, 8 + bob, 4, 1, CAPELLI);
    piece(27, 14 + bob, 4, 1, BOCCA);
    piece(17, 9 + bob, 3, 5, PELLE_SCURO, true);
    piece(20, 10 + bob, 1, 2, PELLE_SCURO);
  } else {
    // Capelli: calotta piena, frangia a due livelli e riflesso.
    piece(14, 2 + bob, 20, 7, CAPELLI, true);
    piece(15, 6 + bob, 5, 2, CAPELLI);
    piece(26, 6 + bob, 8, 2, CAPELLI);
    piece(17, 3 + bob, 4, 1, CAPELLI_LUCE);
    piece(23, 3 + bob, 3, 1, CAPELLI_LUCE);
    piece(14, 6 + bob, 2, 6, CAPELLI);
    piece(33, 6 + bob, 2, 6, CAPELLI);
    if (o.genere === 'donna') {
      piece(13, 7 + bob, 2, 8, CAPELLI, true);
      piece(34, 7 + bob, 2, 8, CAPELLI, true);
    }

    // Sopracciglia, occhi con pupilla, naso e bocca.
    piece(18, 8 + bob, 4, 1, CAPELLI);
    piece(26, 8 + bob, 4, 1, CAPELLI);
    piece(18, 9 + bob, 4, 3, BIANCO);
    piece(26, 9 + bob, 4, 3, BIANCO);
    piece(19, 10 + bob, 1, 2, CONTORNO);
    piece(27, 10 + bob, 1, 2, CONTORNO);
    piece(23, 11 + bob, 2, 3, PELLE_SCURO);
    piece(23, 13 + bob, 2, 1, PELLE_LUCE);
    piece(20, 15 + bob, 5, 1, BOCCA);
    if (o.genere === 'donna') {
      piece(17, 13 + bob, 2, 1, '#d98c78');
      piece(29, 13 + bob, 2, 1, '#d98c78');
    }
  }
}

/** Ombra ellittica ai piedi: l'omino sta sulla mappa, non ci galleggia. */
export function disegnaOmbra(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  raggio = 13,
): void {
  ctx.fillStyle = 'rgba(21, 21, 15, 0.22)';
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y), raggio, Math.max(2, Math.round(raggio / 3)), 0, 0, Math.PI * 2);
  ctx.fill();
}
