/**
 * Codice corto della partita per il QR dei telefoni.
 *
 * <p>L'ID numerico resta la verità; il codice è la stessa cifra in base 36,
 * scritta in maiuscolo (`1` → `1`, `1234` → `YA`). Serve solo a rendere il
 * link corto e stabile: `https://play.example/p/YA` invece di
 * `https://play.example/play?game=1234`. Il decode rifiuta zeri, negativi e
 * testo non numerico, così un link sbagliato porta alla pagina di ingresso
 * senza aprire una partita a caso.</p>
 */

/** Codice corto di una partita; stringa vuota se l'ID non è valido. */
export function gameCode(gameId: number | null | undefined): string {
  if (!Number.isInteger(gameId) || (gameId ?? 0) <= 0) return '';
  return (gameId as number).toString(36).toUpperCase();
}

/** ID della partita da un codice corto; `null` se il codice non è valido. */
export function gameIdFromCode(code: string | null | undefined): number | null {
  const testo = (code ?? '').trim();
  // Un codice corto non supera sei caratteri: «partita» è testo, non un ID.
  if (!/^[0-9a-z]{1,6}$/i.test(testo)) return null;
  const id = Number.parseInt(testo, 36);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
