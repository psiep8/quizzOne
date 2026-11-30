import {
  ROAD_HALF,
  buildRoadSegments,
  canStandOn,
  chordOnRoad,
  roadNear,
  simplifyRoad,
} from './treasure-roads';

/** Una via che scende in diagonale: una scaletta di gradini lunghi tre celle. */
const STAIRCASE = [
  '..............',
  '..............',
  'RRRR..........',
  '...RRRR.......',
  '......RRRR....',
  '.........RRRR.',
  '..............',
  '..............',
];

/** Una via dritta con il paese attorno. */
const STREET = [
  'BBBBBBBBBBBB',
  'BGGGGGGGGGGB',
  'BRRRRRRRRRRB',
  'BGGGGGGGGGGB',
  'BBBBBBBBBBBB',
];

/** Una via a gomito. */
const CORNER = ['RR.....', 'R......', 'R......', 'R......'];

/** Stessa via, ma il terreno attorno non si può calpestare. */
const ROAD_ONLY = [
  'BBBBBBBBBBBB',
  'B..........B',
  'BRRRRRRRRRRB',
  'B..........B',
  'BBBBBBBBBBBB',
];

function cellAt(grid: readonly string[], x: number, y: number): string {
  return grid[y]?.[x] ?? '.';
}

describe('strade del telefono', () => {
  it('raddrizza i gradini di una via obliqua', () => {
    const segments = buildRoadSegments(STAIRCASE);
    const points = segments.flat();
    // La via copre 16 celle: un sentiero raddrizzato ha molti meno vertici.
    expect(points.length).toBeGreaterThan(1);
    expect(points.length).toBeLessThan(16);
    const strides = segments.flatMap((segment) =>
      segment.slice(1).map(([x, y], index) => {
        const [px, py] = segment[index];
        return Math.hypot(x - px, y - py);
      }),
    );
    // Almeno un tratto unisce due punti lontani più di due celle in linea.
    expect(Math.max(...strides)).toBeGreaterThan(2);
  });

  it('non fa uscire nessun tratto dalle celle strada', () => {
    for (const grid of [STAIRCASE, STREET, CORNER]) {
      for (const segment of buildRoadSegments(grid)) {
        for (let index = 1; index < segment.length; index += 1) {
          const [ax, ay] = segment[index - 1];
          const [bx, by] = segment[index];
          const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) * 4));
          for (let step = 0; step <= steps; step += 1) {
            const t = step / steps;
            const x = Math.round(ax + (bx - ax) * t);
            const y = Math.round(ay + (by - ay) * t);
            expect(roadNear(grid, x, y), `tratto su ${cellAt(grid, x, y)} in ${x},${y}`).toBe(true);
          }
        }
      }
    }
  });

  it('raddrizza un gomito restando a meno di una cella dalla via', () => {
    const corner: Array<readonly [number, number]> = [
      [1, 0],
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
    ];
    expect(chordOnRoad(CORNER, [1, 0], [0, 3])).toBe(true);
    expect(simplifyRoad(CORNER, corner)).toEqual([
      [1, 0],
      [0, 3],
    ]);
  });

  it('rifiuta un tratto dritto che taglia il campo', () => {
    // Due macchie di strada lontane: il tratto in mezzo passerebbe sull'erba.
    const far = ['R.......', '........', '........', '........', 'R.......'];
    const line: Array<readonly [number, number]> = [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
    ];
    expect(chordOnRoad(far, [0, 0], [0, 4])).toBe(false);
    expect(simplifyRoad(far, line)).toEqual(line);
    // Sulla via dritta invece il tratto lungo si può fare.
    expect(chordOnRoad(STREET, [1, 2], [10, 2])).toBe(true);
  });

  it('semplifica un tratto già dritto lasciando solo gli estremi', () => {
    const line: Array<readonly [number, number]> = [
      [1, 2],
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
    ];
    expect(simplifyRoad(STREET, line)).toEqual([
      [1, 2],
      [5, 2],
    ]);
  });

  it('lascia il corridoio calpestabile com era', () => {
    // Centro di una cella strada: si sta in piedi.
    expect(canStandOn(ROAD_ONLY, 4, 2)).toBe(true);
    // Mezzo lato cella di traverso: ancora strada, è il nastro che si vede.
    expect(canStandOn(ROAD_ONLY, 4, 2 + ROAD_HALF - 0.05)).toBe(true);
    expect(canStandOn(ROAD_ONLY, 4, 2 - ROAD_HALF + 0.05)).toBe(true);
    // Oltre il nastro si esce dalla strada.
    expect(canStandOn(ROAD_ONLY, 4, 2 + ROAD_HALF + 0.05)).toBe(false);
    expect(canStandOn(ROAD_ONLY, 4, 2 - ROAD_HALF - 0.05)).toBe(false);
    // Prato e campo si calpestano, tetti e alberi no.
    expect(canStandOn(STREET, 2, 1)).toBe(true);
    expect(canStandOn(['PGG', 'GGG', 'GGG'], 0, 0)).toBe(true);
    expect(canStandOn(['WGG', 'GGG', 'GGG'], 0, 0)).toBe(false);
    expect(canStandOn(['BGG', 'GGG', 'GGG'], 0, 0)).toBe(false);
    expect(canStandOn(['TGG', 'GGG', 'GGG'], 0, 0)).toBe(false);
  });
});
