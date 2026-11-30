/**
 * Strade della caccia: sentieri raddrizzati e corridoio calpestabile.
 *
 * La griglia del telefono è fatta di celle: una via in diagonale, cella per
 * cella, diventa una scaletta e il nastro disegnato ondula. Qui si ricavano
 * dalle celle `R` i sentieri (cella per cella) e si semplificano con
 * Douglas-Peucker, ma solo finché il tratto dritto resta addosso alla via.
 * Il corridoio calpestabile non cambia: è sempre il cerchio di mezzo lato
 * cella (`ROAD_HALF`) attorno al centro di una cella strada.
 */

/** Metà larghezza del nastro: è anche il corridoio calpestabile della strada. */
export const ROAD_HALF = 0.65;
/** Di quanto può scostarsi un tratto raddrizzato, in celle. */
export const ROAD_TOLERANCE = 1.2;
/** Quanto deve stare vicina una cella strada a un punto del tratto. */
const ROAD_REACH = 1;

export type RoadPoint = readonly [number, number];
export type RoadSegment = readonly RoadPoint[];

const STEPS: readonly RoadPoint[] = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];

function cellAt(grid: readonly string[], x: number, y: number): string {
  return grid[y]?.[x] ?? '.';
}

function roadAt(grid: readonly string[], x: number, y: number): boolean {
  return cellAt(grid, x, y) === 'R';
}

/** Quante celle strada ci sono attorno: le estremità ne hanno una sola. */
function roadNeighbourCount(grid: readonly string[], x: number, y: number): number {
  let count = 0;
  for (const [dx, dy] of STEPS) {
    if (roadAt(grid, x + dx, y + dy)) {
      count += 1;
    }
  }
  return count;
}

/** C'è una cella strada a meno di una cella da lì? */
export function roadNear(grid: readonly string[], x: number, y: number): boolean {
  for (let oy = -ROAD_REACH; oy <= ROAD_REACH; oy += 1) {
    for (let ox = -ROAD_REACH; ox <= ROAD_REACH; ox += 1) {
      if (roadAt(grid, x + ox, y + oy)) {
        return true;
      }
    }
  }
  return false;
}

/** Il tratto dritto fra due celle passa solo addosso alla via? */
export function chordOnRoad(grid: readonly string[], from: RoadPoint, to: RoadPoint): boolean {
  const span = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const samples = Math.max(2, Math.ceil(span * 3));
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const x = Math.round(from[0] + (to[0] - from[0]) * t);
    const y = Math.round(from[1] + (to[1] - from[1]) * t);
    if (!roadNear(grid, x, y)) {
      return false;
    }
  }
  return true;
}

/** Douglas-Peucker: butta via i punti che stanno quasi sulla stessa linea. */
export function simplifyRoad(
  grid: readonly string[],
  points: readonly RoadPoint[],
  tolerance: number = ROAD_TOLERANCE,
): RoadPoint[] {
  if (points.length < 3) {
    return [...points];
  }
  const keep = new Set<number>([0, points.length - 1]);
  const pending: Array<readonly [number, number]> = [[0, points.length - 1]];
  while (pending.length > 0) {
    const [start, end] = pending.pop() as readonly [number, number];
    if (end - start < 2) {
      continue;
    }
    const [ax, ay] = points[start];
    const [bx, by] = points[end];
    const spanX = bx - ax;
    const spanY = by - ay;
    const span = Math.hypot(spanX, spanY);
    let worst = 0;
    let index = start;
    for (let i = start + 1; i < end; i += 1) {
      const [px, py] = points[i];
      const distance =
        span === 0
          ? Math.hypot(px - ax, py - ay)
          : Math.abs(spanX * (ay - py) - (ax - px) * spanY) / span;
      if (distance > worst) {
        worst = distance;
        index = i;
      }
    }
    // Si raddrizza solo se il tratto resta sopra le celle strada: altrimenti
    // il nastro taglierebbe l'erba (o una casa) invece di seguire la via.
    if (worst <= tolerance && chordOnRoad(grid, points[start], points[end])) {
      continue;
    }
    if (index <= start) {
      // Nessun punto sporge e il tratto dritto non si può fare: si spezza a metà.
      index = start + Math.floor((end - start) / 2);
    }
    keep.add(index);
    pending.push([start, index], [index, end]);
  }
  return [...keep].sort((a, b) => a - b).map((index) => points[index]);
}

/** I sentieri delle strade cella per cella, già raddrizzati. */
export function buildRoadSegments(
  grid: readonly string[],
  tolerance: number = ROAD_TOLERANCE,
): RoadSegment[] {
  const rows = grid.length;
  const columns = grid[0]?.length ?? 0;
  const near = (x: number, y: number): RoadPoint[] =>
    STEPS.map(([dx, dy]) => [x + dx, y + dy] as const).filter(([nx, ny]) =>
      roadAt(grid, nx, ny),
    );
  const seen = new Set<number>();
  const key = (x: number, y: number): number => y * columns + x;
  const starts: RoadPoint[] = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      if (roadAt(grid, x, y)) {
        starts.push([x, y]);
      }
    }
  }
  // Prima le estremità (una sola cella vicina): i sentieri escono dritti.
  starts.sort(
    (a, b) => roadNeighbourCount(grid, a[0], a[1]) - roadNeighbourCount(grid, b[0], b[1]),
  );
  const segments: RoadSegment[] = [];
  for (const start of starts) {
    if (seen.has(key(start[0], start[1]))) {
      continue;
    }
    const line: RoadPoint[] = [start];
    seen.add(key(start[0], start[1]));
    let x = start[0];
    let y = start[1];
    let dir: RoadPoint | null = null;
    for (;;) {
      const options = near(x, y).filter(([nx, ny]) => !seen.has(key(nx, ny)));
      if (options.length === 0) {
        break;
      }
      const heading: RoadPoint | null = dir;
      const straight = heading
        ? options.find(([nx, ny]) => nx - x === heading[0] && ny - y === heading[1])
        : undefined;
      const next: RoadPoint = straight ?? options[0];
      const nx = next[0];
      const ny = next[1];
      dir = [nx - x, ny - y];
      seen.add(key(nx, ny));
      line.push([nx, ny]);
      x = nx;
      y = ny;
    }
    if (line.length > 1) {
      segments.push(simplifyRoad(grid, line, tolerance));
    }
  }
  return segments;
}

/**
 * Dove si può stare: dentro il nastro delle strade (la stessa larghezza che si
 * vede) oppure sul prato e sul campo. Così non ci si ferma su un bordo che
 * sembrava strada, e non si cammina sui tetti.
 */
export function canStandOn(grid: readonly string[], x: number, y: number): boolean {
  // Tetti, acqua e alberi non si calpestano nemmeno sul filo del nastro.
  const here = cellAt(grid, Math.floor(x + 0.5), Math.floor(y + 0.5));
  if (here === 'B' || here === 'W' || here === 'T') {
    return false;
  }
  const centreX = Math.round(x);
  const centreY = Math.round(y);
  for (let oy = -1; oy <= 1; oy += 1) {
    for (let ox = -1; ox <= 1; ox += 1) {
      if (!roadAt(grid, centreX + ox, centreY + oy)) {
        continue;
      }
      const dx = x - (centreX + ox);
      const dy = y - (centreY + oy);
      if (dx * dx + dy * dy <= ROAD_HALF * ROAD_HALF) {
        return true;
      }
    }
  }
  return here === 'G' || here === 'P';
}
