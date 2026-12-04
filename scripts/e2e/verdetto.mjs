// Regole del verdetto E2E, isolate dal runner così si possono provare senza
// far girare la suite vera. Il verdetto non si fida del solo codice d'uscita:
// il 4 dicembre uno shard ha scritto `1 failed` ed è uscito con 0.
import { readFileSync } from 'node:fs';

/** Uno shard è rosso se il processo è uscito male o se Playwright ha fallito. */
export function shardRosso(uscita, esito) {
  return uscita !== 0 || esito === 'failed';
}

/** Esito dichiarato nel log dello shard: 'failed', 'passed' o null. */
export function esitoDaLog(testo) {
  // «0 failed» non è un rosso: conta solo un conteggio positivo.
  if (/\b[1-9]\d* failed\b/.test(testo)) return 'failed';
  if (/\b\d+ passed\b/.test(testo)) return 'passed';
  return null;
}

/** Riga di riepilogo finale, o null se non c'è nulla di rosso. */
export function rigaRossi(rossi) {
  return rossi.length ? `[E2E] falliti: ${rossi.join(', ')}` : null;
}

/** Codice d'uscita del giro: 1 appena un rosso c'è. */
export function uscitaFinale(rossi) {
  return rossi.length ? 1 : 0;
}

/** Legge il log dello shard; un file assente non è un rosso. */
export function esitoDaFile(percorso) {
  try {
    return esitoDaLog(readFileSync(percorso, 'utf8'));
  } catch {
    return null;
  }
}
