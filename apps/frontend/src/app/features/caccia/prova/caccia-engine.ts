/**
 * Regole del movimento della caccia: joystick, fisica a passo fisso, camera.
 *
 * <p>Qui non c'è DOM: la fisica gira a 120 Hz con un accumulatore, il
 * rendering interpola, la camera insegue con smorzamento critico indipendente
 * dal frame rate e si arrotonda al pixel logico. `caccia-engine.spec.ts` prova
 * le stesse funzioni che usano telefono e TV, senza browser.</p>
 */

export type Direction = 'giu' | 'su' | 'sinistra' | 'destra';

/** Vista TV: 30×14 m, che a 8 px/m fa 240×112 px logici. */
export const VIEW_METERS = { width: 30, height: 14 };
/**
 * Pixel logici per metro del telefono: 90 m su 480 px, cioè 5,33 px/m.
 * FF-11: vista più ampia, così si legge il contesto attorno all'omino.
 */
export const PHONE_PPM = 480 / 90;
/** Pixel logici per metro della TV: la mappa resta 4× la vista da 30 m. */
export const TV_PPM = 8;
export const VIEW_PIXELS = {
  width: VIEW_METERS.width * TV_PPM,
  height: VIEW_METERS.height * TV_PPM,
};
/**
 * Telefono in orizzontale: 90×42 m di contesto visibile su 480×224 px logici.
 * In verticale il canvas del telefono è largo 240 px (45 m) e l'altezza segue
 * lo schermo: la vista in metri si ricava dal canvas, senza stirare la mappa.
 */
export const PHONE_VIEW_METERS = { width: 90, height: 42 };
export const PHONE_VIEW_PIXELS = {
  width: PHONE_VIEW_METERS.width * PHONE_PPM,
  height: PHONE_VIEW_METERS.height * PHONE_PPM,
};
export const PHYSICS_HZ = 120;
// FF-12: la regia valida a 6 m/s (`quizzone.caccia.max-speed-mps`). Con il
// client a 10 ogni corsa veniva corretta e il personaggio tornava indietro.
export const MAX_SPEED_MPS = 6;
export const ACCEL_MS = 90;
export const DEAD_ZONE = 0.12;
/** Isteresi di direzione: cambio asse solo se l'altro supera questo rapporto. */
export const TURN_RATIO = 1.35;
export const BODY_RADIUS_M = 0.35;
export const CAMERA_K = 9;
export const MAX_FRAME_DT = 0.05;

export interface StickInput {
  x: number;
  y: number;
  magnitude: number;
}

/**
 * Vettore del joystick con zona morta e intensità analogica.
 *
 * <p>Sotto la zona morta vale zero; sopra, la lunghezza si riscala su 0..1,
 * così il pollice lento cammina piano e il pollice a fondo corsa corre.</p>
 */
export function stickInput(x: number, y: number): StickInput {
  const length = Math.hypot(x, y);
  if (!(length > DEAD_ZONE)) return { x: 0, y: 0, magnitude: 0 };
  const magnitude = Math.min(1, (length - DEAD_ZONE) / (1 - DEAD_ZONE));
  return { x: (x / length) * magnitude, y: (y / length) * magnitude, magnitude };
}

/** Direzione dell'asse dominante, senza isteresi. */
export function axisDirection(x: number, y: number): Direction {
  return Math.abs(x) >= Math.abs(y) ? (x >= 0 ? 'destra' : 'sinistra') : y >= 0 ? 'giu' : 'su';
}

/**
 * Direzione con isteresi: agli angoli lo sprite non sfarfalla.
 *
 * <p>Se la direzione corrente è su un asse, si cambia solo quando l'altro asse
 * supera il primo di `TURN_RATIO`. Un'inversione di segno è invece volontaria
 * e si applica subito.</p>
 */
export function pickDirection(
  x: number,
  y: number,
  current: Direction | null,
): Direction | null {
  const horizontal = Math.abs(x);
  const vertical = Math.abs(y);
  if (horizontal === 0 && vertical === 0) return current;
  if (current === null) return axisDirection(x, y);
  const currentIsHorizontal = current === 'destra' || current === 'sinistra';
  const mine = currentIsHorizontal ? horizontal : vertical;
  const other = currentIsHorizontal ? vertical : horizontal;
  const opposite = currentIsHorizontal
    ? current === 'destra'
      ? x < 0
      : x > 0
    : current === 'giu'
      ? y < 0
      : y > 0;
  if (opposite) return axisDirection(x, y);
  if (other > mine * TURN_RATIO) return axisDirection(x, y);
  return current;
}

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  direction: Direction;
}

export type Walkable = (x: number, y: number) => boolean;

export function newBody(x: number, y: number, direction: Direction = 'giu'): Body {
  return { x, y, vx: 0, vy: 0, direction };
}

export function clampFrameDt(dt: number): number {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  return Math.min(dt, MAX_FRAME_DT);
}

export function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(target, current + maxDelta);
  if (current > target) return Math.max(target, current - maxDelta);
  return target;
}

/** Corpo interamente calpestabile: quattro angoli più il centro. */
export function boxIsWalkable(
  walk: Walkable,
  x: number,
  y: number,
  radius: number = BODY_RADIUS_M,
): boolean {
  return (
    walk(x - radius, y - radius) &&
    walk(x + radius, y - radius) &&
    walk(x - radius, y + radius) &&
    walk(x + radius, y + radius) &&
    walk(x, y)
  );
}

/**
 * Un passo di fisica: accelerazione breve, scivolata sugli assi separati.
 *
 * <p>Prima l'asse X, poi l'asse Y: contro un muro il personaggio scivola
 * invece di fermarsi di colpo. `dt` è limitato a 50 ms, così una scheda in
 * background non teletrasporta nessuno.</p>
 */
export function stepBody(
  body: Body,
  input: { x: number; y: number },
  dt: number,
  walk: Walkable,
  radius: number = BODY_RADIUS_M,
): Body {
  const step = clampFrameDt(dt);
  let targetX = input.x * MAX_SPEED_MPS;
  let targetY = input.y * MAX_SPEED_MPS;
  // In diagonale il vettore non deve superare la velocità massima.
  const targetSpeed = Math.hypot(targetX, targetY);
  if (targetSpeed > MAX_SPEED_MPS) {
    const scale = MAX_SPEED_MPS / targetSpeed;
    targetX *= scale;
    targetY *= scale;
  }
  const maxDelta = (MAX_SPEED_MPS / (ACCEL_MS / 1000)) * step;
  body.vx = approach(body.vx, targetX, maxDelta);
  body.vy = approach(body.vy, targetY, maxDelta);

  const nextX = body.x + body.vx * step;
  if (boxIsWalkable(walk, nextX, body.y, radius)) body.x = nextX;
  else body.vx = 0;

  const nextY = body.y + body.vy * step;
  if (boxIsWalkable(walk, body.x, nextY, radius)) body.y = nextY;
  else body.vy = 0;

  const direction = pickDirection(body.vx, body.vy, body.direction);
  if (direction !== null) body.direction = direction;
  return body;
}

export function bodySpeed(body: Body): number {
  return Math.hypot(body.vx, body.vy);
}

export interface Camera {
  x: number;
  y: number;
}

export function newCamera(x: number = VIEW_METERS.width / 2, y: number = VIEW_METERS.height / 2): Camera {
  return { x, y };
}

/** Punto che la camera tiene al centro: il corpo, senza guardare avanti. */
export function cameraTarget(
  body: Body,
  out: { x: number; y: number } = { x: 0, y: 0 },
): { x: number; y: number } {
  out.x = body.x;
  out.y = body.y;
  return out;
}

/** Smorzamento critico indipendente dal frame rate: `1 - exp(-k · dt)`. */
export function stepCamera(camera: Camera, target: { x: number; y: number }, dt: number): Camera {
  const k = 1 - Math.exp(-CAMERA_K * clampFrameDt(dt));
  camera.x += (target.x - camera.x) * k;
  camera.y += (target.y - camera.y) * k;
  return camera;
}

/** La camera non scopre mai il fuori mappa. */
export function clampCamera(
  camera: Camera,
  view: { width: number; height: number } = VIEW_METERS,
  world: { width: number; height: number } = VIEW_METERS,
): Camera {
  const halfW = view.width / 2;
  const halfH = view.height / 2;
  camera.x = Math.min(Math.max(camera.x, halfW), Math.max(halfW, world.width - halfW));
  camera.y = Math.min(Math.max(camera.y, halfH), Math.max(halfH, world.height - halfH));
  return camera;
}

/** Camera arrotondata al pixel logico: niente tremolio da sub-pixel. */
export function snapCamera(camera: Camera, ppm: number = PHONE_PPM): Camera {
  camera.x = Math.round(camera.x * ppm) / ppm;
  camera.y = Math.round(camera.y * ppm) / ppm;
  return camera;
}

/** Distanza in pixel fra camera morbida e punto ideale, per la tabella. */
export function cameraDeviationPx(
  camera: Camera,
  target: { x: number; y: number },
  ppm: number = PHONE_PPM,
): number {
  return Math.hypot(camera.x - target.x, camera.y - target.y) * ppm;
}

/** Quanto è avanti il passo di camminata (0 = fermo, 1..4 = passi). */
export function walkPhase(phase: number, speed: number, dt: number): number {
  return (phase + speed * 1.4 * clampFrameDt(dt)) % 4;
}

export function walkColumn(phase: number, speed: number): number {
  if (speed < 0.15) return 0;
  return 1 + (Math.floor(phase) % 4);
}

export interface FrameReport {
  frames: number;
  avg_ms: number;
  max_ms: number;
  p95_ms: number;
  over20: number;
  over25: number;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Misure dei frame: media, massimo, 95° percentile e frame lenti. */
export class FrameStats {
  private readonly samples: number[] = [];

  add(ms: number): void {
    if (Number.isFinite(ms) && ms >= 0) this.samples.push(ms);
  }

  get size(): number {
    return this.samples.length;
  }

  clear(): void {
    this.samples.length = 0;
  }

  report(): FrameReport {
    const count = this.samples.length;
    if (count === 0) {
      return { frames: 0, avg_ms: 0, max_ms: 0, p95_ms: 0, over20: 0, over25: 0 };
    }
    const sorted = [...this.samples].sort((a, b) => a - b);
    const total = this.samples.reduce((sum, value) => sum + value, 0);
    return {
      frames: count,
      avg_ms: round2(total / count),
      max_ms: round2(sorted[count - 1]),
      p95_ms: round2(sorted[Math.min(count - 1, Math.floor(count * 0.95))]),
      over20: this.samples.filter((value) => value > 20).length,
      over25: this.samples.filter((value) => value > 25).length,
    };
  }
}
