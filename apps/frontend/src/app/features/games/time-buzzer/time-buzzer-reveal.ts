/**
 * N-28: righe e pagine del riepilogo di manche del Time Buzzer.
 *
 * <p>Il tabellone parte dal tempo peggiore e chiude sul migliore: l'ultima
 * pagina è quella che la sala aspetta. Fino a dieci squadre sta in una pagina,
 * oltre si spezza in blocchi da sette righe leggibili a 720p.</p>
 */

export const TIME_BUZZER_SINGLE_PAGE_MAX = 10;
export const TIME_BUZZER_PAGE_SIZE = 7;
/** Una pagina resta ferma tre secondi, come il riepilogo del round. */
export const TIME_BUZZER_PAGE_MS = 3000;

export interface TimeBuzzerRevealRow {
  playerName: string;
  ms: number;
  error: number;
  missed?: boolean;
  eliminated?: boolean;
  [key: string]: unknown;
}

/** Dal peggiore al migliore: chi non ha premuto apre la pagina, poi l'errore più alto. */
export function timeBuzzerRevealRows(
  results: ReadonlyArray<TimeBuzzerRevealRow> | null | undefined,
): TimeBuzzerRevealRow[] {
  return [...(results ?? [])]
    .filter((row) => String(row?.playerName ?? '').trim())
    .sort((a, b) => {
      if (!!a.missed !== !!b.missed) return a.missed ? -1 : 1;
      return Number(b.error) - Number(a.error)
        || String(a.playerName).localeCompare(String(b.playerName));
    });
}

/** Pagine del reveal: una sola fino a dieci squadre, poi righe da sette. */
export function timeBuzzerRevealPages(
  results: ReadonlyArray<TimeBuzzerRevealRow> | null | undefined,
): TimeBuzzerRevealRow[][] {
  const rows = timeBuzzerRevealRows(results);
  if (!rows.length) return [];
  if (rows.length <= TIME_BUZZER_SINGLE_PAGE_MAX) return [rows];

  const pages: TimeBuzzerRevealRow[][] = [];
  for (let index = 0; index < rows.length; index += TIME_BUZZER_PAGE_SIZE) {
    pages.push(rows.slice(index, index + TIME_BUZZER_PAGE_SIZE));
  }
  return pages;
}
