/**
 * N-15 — coriandoli di carta dal 5° e dal 4° posto.
 *
 * Carta e inchiostro, non fuochi: ritagli piatti dai token del tema, nessun
 * bagliore, nessuna tela. Le posizioni sono fisse (seme costante) così il test
 * conta esattamente gli stessi ritagli a ogni giro.
 */

export interface PaperScrap {
  index: number;
  /** Proprietà CSS pronte per l'attributo `style`: posizione, forma e caduta. */
  style: string;
}

const COLORS = ['--acid', '--tomato', '--mustard', '--cobalt', '--mint'];

/** Moltiplicatore lineare congruente: deterministico, mai `Math.random()`. */
function nextSeed(seed: number): number {
  return (seed * 1103515245 + 12345) % 2147483648;
}

export function buildPaperConfetti(count = 28, seed = 15): PaperScrap[] {
  const scraps: PaperScrap[] = [];
  let state = seed;
  const roll = (): number => {
    state = nextSeed(state);
    return state / 2147483648;
  };

  for (let index = 0; index < count; index += 1) {
    const x = 4 + roll() * 92;
    const y = 6 + roll() * 66;
    const width = 5 + Math.round(roll() * 4);
    const height = width + 2 + Math.round(roll() * 5);
    const rotate = Math.round(-60 + roll() * 120);
    const drift = Math.round(-40 + roll() * 80);
    const duration = 2000 + Math.round(roll() * 700);
    const delay = Math.round(roll() * 500);
    const color = COLORS[Math.floor(roll() * COLORS.length)];

    scraps.push({
      index,
      style: [
        `--x:${x.toFixed(1)}%`,
        `--y:${y.toFixed(1)}%`,
        `--w:${width}px`,
        `--h:${height}px`,
        `--r:${rotate}deg`,
        `--dx:${drift}px`,
        `--dur:${duration}ms`,
        `--delay:${delay}ms`,
        `--c:var(${color})`,
      ].join(';'),
    });
  }

  return scraps;
}
