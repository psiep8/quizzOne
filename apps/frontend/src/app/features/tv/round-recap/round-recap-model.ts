/**
 * Riepilogo di fine round (N-11): modello puro.
 *
 * <p>Il round si racconta con i punti <em>fatti dentro il round</em>, non con il
 * totale in classifica: chi entra a metà o incassa un bonus fra due round non
 * deve falsare la pagina. L'ordine è per posizione del round, dal primo
 * all'ultimo posto.</p>
 *
 * <p>Tabella dei giochi (N-11 punto 1). Il riepilogo non dipende dal tipo di
 * gioco ma da cosa è successo: serve quando almeno due squadre hanno mosso
 * punti. La durata è quella del round; la ripartenza è sempre la stessa.</p>
 *
 * | gioco            | riepilogo | durata            | riparte                          |
 * |------------------|-----------|-------------------|----------------------------------|
 * | Quiz             | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Musica           | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Indovina chi     | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Ruota            | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Azzardo          | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Ultima spiaggia  | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Timeline         | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Arena            | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Biglie           | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Speed Rush       | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Time Buzzer      | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Tennis           | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Bomba            | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 * | Sette e Mezzo        | sì        | 15 s + 5 s/pagina  | dopo il riepilogo, attesa 30 s   |
 *
 * <p>Fine atto: fra riepilogo e gioco dopo c'è la classifica dettagliata e la
 * pausa d'atto, che restano le uniche eccezioni alla ripartenza automatica.</p>
 */

import { TV_TIMING } from '../tv-timing';

/**
 * Squadre in scena in un colpo solo: fino a ventiquattro il tabellone sta in
 * una pagina. Con 12, 16 o 20 squadre la sala vede tutto il round senza
 * aspettare la pagina dopo.
 */
export const RECAP_SINGLE_PAGE_MAX = 24;
/** Righe per pagina oltre le ventiquattro squadre (serata fuori misura). */
export const RECAP_PAGE_SIZE = 24;
/** Una pagina resta ferma cinque secondi, poi la dissolvenza (vedi `TV_TIMING`). */
export const RECAP_PAGE_MS = TV_TIMING.recapPageMs;
/** Sotto i quindici secondi il riepilogo non si legge. */
export const RECAP_MIN_MS = TV_TIMING.recapMinMs;

/** I giochi che possono aprire un riepilogo: tutti quelli della scaletta. */
export const RECAP_GAMES = [
  'QUIZ',
  'IMAGE_BLUR',
  'MUSIC',
  'WHEEL_OF_FORTUNE',
  'AZZARDO',
  'ULTIMA_SPIAGGIA',
  'TIMELINE',
  'ARENA',
  'BIGLIE',
  'SPEED_RUSH',
  'TIME_BUZZER',
  'TENNIS_BATTLE',
  'BOMBA',
] as const;

export interface RecapRow {
  playerName: string;
  /** Punti guadagnati (o persi) nel round appena chiuso. */
  delta: number;
  /** Totale di serata: serve solo a calcolare il delta, non va in scena. */
  total: number;
  /** Posizione nel round (1 = prima), pari merito sullo stesso delta. */
  position: number;
}

export interface RecapEntry {
  playerName: string;
  totalPoints: number;
}

/**
 * Righe del riepilogo, dal primo all'ultimo posto del round.
 *
 * <p>`startTotals` è la fotografia dei totali all'apertura del round: il delta
 * è la differenza con i totali di adesso. Chi non era in tabella parte da zero.</p>
 */
export function recapRows(
  entries: ReadonlyArray<RecapEntry>,
  startTotals: ReadonlyMap<string, number>,
): RecapRow[] {
  const rows: RecapRow[] = [];

  for (const entry of entries ?? []) {
    const playerName = String(entry?.playerName ?? '').trim();
    if (!playerName) continue;
    const total = Number(entry?.totalPoints) || 0;
    const start = Number(startTotals?.get(playerName)) || 0;
    rows.push({ playerName, total, delta: total - start, position: 0 });
  }

  // Posizione del round: pari merito sullo stesso delta, il posto dopo salta.
  const ranked = [...rows].sort((a, b) => b.delta - a.delta || a.playerName.localeCompare(b.playerName));
  let position = 0;
  let previousDelta: number | null = null;
  ranked.forEach((row, index) => {
    if (previousDelta === null || row.delta !== previousDelta) {
      position = index + 1;
      previousDelta = row.delta;
    }
    row.position = position;
  });

  return rows.sort(
    (a, b) => a.position - b.position || a.playerName.localeCompare(b.playerName),
  );
}

/** Pagine del tabellone: una sola fino a dieci squadre, poi righe da sette. */
export function recapPages(
  rows: ReadonlyArray<RecapRow>,
  pageSize = RECAP_PAGE_SIZE,
): RecapRow[][] {
  const clean = (rows ?? []).filter((row) => String(row?.playerName ?? '').trim());
  if (!clean.length) return [];
  if (clean.length <= RECAP_SINGLE_PAGE_MAX) return [clean];

  const size = Math.max(1, Math.trunc(pageSize));
  const pages: RecapRow[][] = [];
  for (let index = 0; index < clean.length; index += size) {
    pages.push(clean.slice(index, index + size));
  }
  return pages;
}

/** Durata del riepilogo: almeno quindici secondi, cinque per ogni pagina in più. */
export function recapDurationMs(rows: ReadonlyArray<RecapRow>): number {
  const pages = recapPages(rows);
  return pages.length ? Math.max(RECAP_MIN_MS, pages.length * RECAP_PAGE_MS) : 0;
}

/**
 * Il riepilogo c'è a ogni fine round della scaletta: anche un round fermo
 * mostra le posizioni. Fuori scaletta o senza squadre non c'è nulla da dire.
 */
export function shouldRecap(type: string, rows: ReadonlyArray<RecapRow>): boolean {
  if (!(RECAP_GAMES as readonly string[]).includes(type)) return false;
  return (rows?.length ?? 0) > 0;
}