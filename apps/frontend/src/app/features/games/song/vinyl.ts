/**
 * Il giradischi della Musica (T-2): geometria del disco e del braccio.
 *
 * Sta qui, e non nel componente, perché sono numeri che si provano senza
 * browser: 33 giri al minuto sono un tempo reale (un giro ogni 1,82 s), il
 * braccio si muove in proporzione al tempo del brano e la decelerazione dura
 * 0,6 s. La TV legge questi valori e scrive un solo `transform` per livello.
 */

/** 33 giri: un giro ogni 1,818181… secondi. */
export const SECONDS_PER_TURN = 60 / 33;
/** Gradi al secondo del disco in riproduzione. */
export const DISC_DEGREES_PER_SECOND = 360 / SECONDS_PER_TURN;
/** Il disco non si ferma a taglio: rallenta e si ferma in 0,6 s. */
export const DISC_STOP_SECONDS = 0.6;

/** Braccio a riposo: appoggiato fuori dal disco. */
export const TONEARM_REST_DEG = 18;
/** Testina sul bordo esterno del disco: inizio brano. */
export const TONEARM_START_DEG = 12;
/** Testina verso il centro, a fine brano: ~60% del raggio percorso. */
export const TONEARM_END_DEG = 3;

/** Angolo del disco dopo `degrees` di rotazione, sempre dentro 0–360. */
export function discAngleAfter(angle: number, degrees: number): number {
  if (!Number.isFinite(angle) || !Number.isFinite(degrees)) return 0;
  const next = (angle + degrees) % 360;
  return next < 0 ? next + 360 : next;
}

/**
 * Disco che rallenta: velocità che scende linearmente da `v0` a zero in `stop`
 * secondi. L'angolo percorso è l'integrale, così il fermo è continuo e non
 * scatta all'indietro.
 */
export function discStopAngle(
  startAngle: number,
  elapsedSeconds: number,
  degreesPerSecond: number,
  stopSeconds = DISC_STOP_SECONDS,
): number {
  const t = Math.max(0, Math.min(stopSeconds, Number(elapsedSeconds) || 0));
  const v = Number(degreesPerSecond) || 0;
  const travelled = v * (t - (t * t) / (2 * Math.max(0.001, stopSeconds)));
  return discAngleAfter(startAngle, travelled);
}

/**
 * Angolo del braccio: a riposo quando non suona, altrimenti dal bordo esterno
 * verso il centro in proporzione al tempo ascoltato (`progress` 0–1).
 */
export function tonearmAngle(progress: number, playing: boolean): number {
  if (!playing) return TONEARM_REST_DEG;
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  return TONEARM_START_DEG + (TONEARM_END_DEG - TONEARM_START_DEG) * p;
}
