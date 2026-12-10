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

/**
 * Omino HD per il telefono vero: stesso schema del pixel, ma con forme
 * vettoriali arrotondate e contorno pieno. A 42 px il viso resta leggibile.
 */
export function disegnaOminoHd(ctx: CanvasRenderingContext2D, o: OminoOpzioni): void {
  const frame = ((Math.round(o.frame) % 4) + 4) % 4;
  const bob = [0, -0.9, 0, 0.9][frame];
  const passo = [0, 2.4, 0, -2.4][frame];
  const sinistra = o.direction === 'sinistra';
  const dietro = o.direction === 'su';
  const profilo = o.direction === 'destra' || sinistra;
  const magliaScura = tono(o.maglia, 0.76);
  const magliaLuce = tono(o.maglia, 1.14);
  const pantaloniScuri = tono(o.pantaloni, 0.76);
  const OUTLINE = 2.2;

  ctx.save();
  ctx.translate(o.x, o.y);
  if (sinistra) ctx.scale(-1, 1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const forma = (fill: string, build: () => void, outline = OUTLINE): void => {
    ctx.beginPath();
    build();
    ctx.fillStyle = fill;
    ctx.fill();
    if (outline > 0) {
      ctx.strokeStyle = CONTORNO;
      ctx.lineWidth = outline;
      ctx.stroke();
    }
  };
  const capsula = (x1: number, y1: number, x2: number, y2: number, w: number, fill: string): void => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = CONTORNO;
    ctx.lineWidth = w + OUTLINE * 2;
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  const cerchio = (x: number, y: number, r: number, fill: string, outline = OUTLINE): void => {
    forma(fill, () => ctx.arc(x, y, r, 0, Math.PI * 2), outline);
  };
  const tondo = (
    x: number, y: number, w: number, h: number, r: number, fill: string, outline = OUTLINE,
  ): void => {
    forma(fill, () => ctx.roundRect(x, y, w, h, r), outline);
  };

  // Capelli lunghi dietro la schiena: restano sotto testa e giacca.
  if (o.genere === 'donna' && !dietro) {
    forma(CAPELLI, () => ctx.ellipse(0, -33, 13, 17, 0, 0, Math.PI * 2), OUTLINE);
    forma(CAPELLI, () => ctx.ellipse(-10.5, -31, 4.2, 12, -0.08, 0, Math.PI * 2), OUTLINE);
    forma(CAPELLI, () => ctx.ellipse(10.5, -31, 4.2, 12, 0.08, 0, Math.PI * 2), OUTLINE);
  }

  // Gambe: la donna con la gonna lascia la pelle, l'uomo ha i pantaloni.
  const hipL = -4.6;
  const hipR = 4.6;
  const footL = -4.6 + passo;
  const footR = 4.6 - passo;
  const gambeScoperte = o.genere === 'donna' && !profilo;
  if (profilo) {
    capsula(-2.5 + passo * 0.4, -15, 2.5 + passo, -2, 5.2, o.pantaloni);
    capsula(-3.5 - passo * 0.4, -15, -6.5 - passo, -2, 4.4, pantaloniScuri);
    tondo(-9.5 - passo, -3.4, 6.8, 3.4, 1.2, SCARPE, OUTLINE);
    tondo(0.8 + passo, -3.4, 6.8, 3.4, 1.2, SCARPE, OUTLINE);
  } else {
    capsula(hipL, -16, footL, -2, gambeScoperte ? 4.4 : 5.3, gambeScoperte ? PELLE : o.pantaloni);
    capsula(hipR, -16, footR, -2, gambeScoperte ? 4.4 : 5.3, gambeScoperte ? PELLE : o.pantaloni);
    capsula(hipL + 0.8, -15, footL + 0.8, -3, 1.3, gambeScoperte ? PELLE_SCURO : pantaloniScuri);
    capsula(hipR - 0.8, -15, footR - 0.8, -3, 1.3, gambeScoperte ? PELLE_SCURO : pantaloniScuri);
    tondo(footL - 3.4, -3.4, 6.8, 3.4, 1.2, SCARPE, OUTLINE);
    tondo(footR - 3.4, -3.4, 6.8, 3.4, 1.2, SCARPE, OUTLINE);
    forma(SUOLA, () => {
      ctx.moveTo(footL - 2.8, -0.9);
      ctx.lineTo(footL + 2.8, -0.9);
      ctx.moveTo(footR - 2.8, -0.9);
      ctx.lineTo(footR + 2.8, -0.9);
    }, 0);
  }

  ctx.save();
  ctx.translate(0, bob);

  // Busto: giacca a trapezio, colletto, bottoni, cintura o gonna.
  tondo(-3.2, -31, 6.4, 5.2, 2, PELLE_SCURO, OUTLINE);
  forma(o.maglia, () => {
    ctx.moveTo(-9.5, -30);
    ctx.lineTo(9.5, -30);
    ctx.lineTo(12, -17);
    ctx.lineTo(-12, -17);
    ctx.closePath();
  }, OUTLINE);
  forma(magliaScura, () => {
    ctx.moveTo(7, -29.5);
    ctx.lineTo(9.5, -29.5);
    ctx.lineTo(12, -17);
    ctx.lineTo(7, -17);
    ctx.closePath();
  }, 0);
  forma(magliaLuce, () => {
    ctx.moveTo(-9, -29);
    ctx.lineTo(-7, -29);
    ctx.lineTo(-7, -21);
    ctx.lineTo(-10.5, -21);
    ctx.closePath();
  }, 0);
  forma(BIANCO, () => {
    ctx.moveTo(-6, -30);
    ctx.lineTo(0, -24.5);
    ctx.lineTo(-2.5, -30);
    ctx.closePath();
  }, 0);
  forma(BIANCO, () => {
    ctx.moveTo(6, -30);
    ctx.lineTo(0, -24.5);
    ctx.lineTo(2.5, -30);
    ctx.closePath();
  }, 0);
  cerchio(0, -23, 1.15, magliaScura, 0);
  cerchio(0, -19.7, 1.15, magliaScura, 0);

  if (o.genere === 'uomo' && !profilo) {
    forma('#241d15', () => {
      ctx.rect(-11.2, -18.2, 22.4, 2.8);
    }, 0);
    forma('#d8b45a', () => {
      ctx.rect(-1.6, -18.6, 3.2, 3.6);
    }, 0);
  }
  if (o.genere === 'donna') {
    forma(o.pantaloni, () => {
      ctx.moveTo(-10, -18);
      ctx.lineTo(10, -18);
      ctx.lineTo(14, -10.8);
      ctx.quadraticCurveTo(0, -9.5, -14, -10.8);
      ctx.closePath();
    }, OUTLINE);
    forma(pantaloniScuri, () => {
      ctx.moveTo(6, -17);
      ctx.lineTo(9.5, -17);
      ctx.lineTo(13.5, -11);
      ctx.lineTo(8, -11);
      ctx.closePath();
    }, 0);
  }

  // Braccia: una avanti, una indietro, mani in tinta pelle.
  const braccio = passo * 0.65;
  if (profilo) {
    capsula(5, -28, 7 + braccio, -16, 4.2, o.maglia);
    cerchio(7.4 + braccio, -15, 2.2, PELLE);
  } else if (!dietro) {
    capsula(-9.5, -28, -12 - braccio, -16, 4.2, o.maglia);
    capsula(9.5, -28, 12 + braccio, -16, 4.2, o.maglia);
    cerchio(-12.2 - braccio, -15, 2.2, PELLE);
    cerchio(12.2 + braccio, -15, 2.2, PELLE);
  } else {
    capsula(-9.5, -28, -11, -16, 4.2, o.maglia);
    capsula(9.5, -28, 11, -16, 4.2, o.maglia);
    cerchio(-11.2, -15, 2.2, PELLE);
    cerchio(11.2, -15, 2.2, PELLE);
  }

  // Testa e capelli.
  const testaY = -39;
  const occhiX = profilo ? 4.8 : 3.8;
  cerchio(-9.8, testaY, 2.3, PELLE_SCURO);
  if (!profilo) cerchio(9.8, testaY, 2.3, PELLE_SCURO);
  forma(PELLE, () => ctx.ellipse(profilo ? 1.5 : 0, testaY, 9.4, 8.6, 0, 0, Math.PI * 2), OUTLINE);

  if (dietro) {
    forma(CAPELLI, () => ctx.ellipse(0, testaY, 9.8, 9, 0, 0, Math.PI * 2), OUTLINE);
    forma(CAPELLI_LUCE, () => {
      ctx.moveTo(-6, testaY - 6);
      ctx.quadraticCurveTo(0, testaY - 8.5, 6, testaY - 6);
      ctx.quadraticCurveTo(0, testaY - 5, -6, testaY - 6);
      ctx.closePath();
    }, 0);
  } else {
    forma(CAPELLI, () => {
      ctx.moveTo(-10, testaY - 1.5);
      ctx.quadraticCurveTo(-11, testaY - 11, 0, testaY - 11);
      ctx.quadraticCurveTo(11, testaY - 11, 10, testaY - 1.5);
      ctx.lineTo(6.5, testaY - 4);
      ctx.quadraticCurveTo(0, testaY - 6.5, -6.5, testaY - 4);
      ctx.closePath();
    }, OUTLINE);
    forma(CAPELLI_LUCE, () => {
      ctx.moveTo(-5, testaY - 8);
      ctx.quadraticCurveTo(0, testaY - 10, 4.5, testaY - 8);
      ctx.quadraticCurveTo(0, testaY - 7, -5, testaY - 8);
      ctx.closePath();
    }, 0);
    if (o.genere === 'donna' && profilo) {
      forma(CAPELLI, () => {
        ctx.moveTo(-8, testaY - 2);
        ctx.quadraticCurveTo(-12, testaY + 7, -10, testaY + 12);
        ctx.lineTo(-7, testaY + 10);
        ctx.quadraticCurveTo(-7, testaY + 3, -5, testaY - 2);
        ctx.closePath();
      }, OUTLINE);
    }

    // Faccia.
    if (profilo) {
      forma(BIANCO, () => ctx.ellipse(occhiX, testaY - 0.5, 2.1, 2.5, 0, 0, Math.PI * 2), 0);
      cerchio(occhiX + 0.8, testaY - 0.4, 1.05, CONTORNO, 0);
      forma(CAPELLI, () => {
        ctx.moveTo(occhiX - 2.5, testaY - 4);
        ctx.quadraticCurveTo(occhiX, testaY - 5, occhiX + 2.8, testaY - 4);
        ctx.quadraticCurveTo(occhiX, testaY - 3.4, occhiX - 2.5, testaY - 4);
        ctx.closePath();
      }, 0);
      forma(PELLE, () => {
        ctx.moveTo(9.5, testaY - 3);
        ctx.quadraticCurveTo(12.5, testaY - 0.5, 10.5, testaY + 1.5);
        ctx.lineTo(8.5, testaY + 1.5);
        ctx.closePath();
      }, OUTLINE);
      forma(PELLE_SCURO, () => {
        ctx.moveTo(8.8, testaY + 4.5);
        ctx.lineTo(11, testaY + 3.5);
        ctx.lineTo(9, testaY + 3);
        ctx.closePath();
      }, 0);
      forma(BOCCA, () => {
        ctx.moveTo(6.5, testaY + 5);
        ctx.lineTo(9, testaY + 5.2);
      }, 0);
      cerchio(-1.5, testaY, 1.8, PELLE_SCURO, 0);
    } else {
      forma(BIANCO, () => ctx.ellipse(-3.8, testaY - 0.3, 2.2, 2.6, 0, 0, Math.PI * 2), 0);
      forma(BIANCO, () => ctx.ellipse(3.8, testaY - 0.3, 2.2, 2.6, 0, 0, Math.PI * 2), 0);
      cerchio(-3.5, testaY - 0.2, 1.05, CONTORNO, 0);
      cerchio(4.1, testaY - 0.2, 1.05, CONTORNO, 0);
      forma(CAPELLI, () => {
        ctx.moveTo(-5.8, testaY - 4.4);
        ctx.quadraticCurveTo(-3.5, testaY - 5.2, -1.8, testaY - 4.4);
        ctx.moveTo(1.8, testaY - 4.4);
        ctx.quadraticCurveTo(3.5, testaY - 5.2, 5.8, testaY - 4.4);
      }, 0);
      forma(PELLE_SCURO, () => {
        ctx.moveTo(-1.1, testaY + 2.2);
        ctx.quadraticCurveTo(0, testaY + 3.2, 1.1, testaY + 2.2);
        ctx.quadraticCurveTo(0, testaY + 1.8, -1.1, testaY + 2.2);
        ctx.closePath();
      }, 0);
      forma(BOCCA, () => {
        ctx.moveTo(-2.2, testaY + 5.1);
        ctx.quadraticCurveTo(0, testaY + 6.1, 2.2, testaY + 5.1);
      }, 0);
      if (o.genere === 'donna') {
        forma('#d98c78', () => ctx.arc(-6.2, testaY + 2.5, 1.4, 0, Math.PI * 2), 0);
        forma('#d98c78', () => ctx.arc(6.2, testaY + 2.5, 1.4, 0, Math.PI * 2), 0);
      }
    }
  }

  ctx.restore();
  ctx.restore();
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
