/**
 * NF-02 — curva del fade-out di Musica.
 *
 * <p>La curva è lineare in decibel: da 0 dB a −60 dB in `fadeOutSeconds`.
 * Il componente la passa al `GainNode` già esistente (`setValueCurveAtTime`),
 * così non serve un secondo audio né un secondo gain. L'ultimo punto è zero
 * esatto: dopo il fade il canale è davvero muto e il respiro non contiene
 * code residue. I punti sono pochi (257) perché Web Audio interpola fra un
 * punto e l'altro e il costo di creazione resta sotto il frame.</p>
 */

/** Fondo della curva in dB: a −60 dB il brano è inudibile e l'ultimo punto va a zero. */
export const FADE_OUT_FLOOR_DB = -60;
/** Punti della curva, abbastanza fitti da restare lineari in dB. */
export const FADE_OUT_POINTS = 257;

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

/** Progresso 0–1 del fade: ritorna il guadagno alla fine della curva (zero a 1). */
export function fadeOutGainAt(progress: number): number {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  if (p >= 1) return 0;
  return dbToGain(FADE_OUT_FLOOR_DB * p);
}

/**
 * Curva per `AudioParam.setValueCurveAtTime`: parte dal progresso `start` e
 * arriva a zero in fondo. Ogni punto (tranne l'ultimo) sta sulla retta in dB.
 */
export function curvaFadeOutDb(start = 0): Float32Array {
  const da = Math.max(0, Math.min(1, Number.isFinite(start) ? start : 0));
  const curve = new Float32Array(FADE_OUT_POINTS);
  const passi = FADE_OUT_POINTS - 2;
  for (let i = 0; i < FADE_OUT_POINTS - 1; i += 1) {
    const progresso = da + (1 - da) * (passi > 0 ? i / passi : 1);
    curve[i] = dbToGain(FADE_OUT_FLOOR_DB * progresso);
  }
  curve[FADE_OUT_POINTS - 1] = 0;
  return curve;
}
