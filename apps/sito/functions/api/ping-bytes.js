/**
 * GET /api/ping-bytes — 1 MB casuale per misurare la banda del visitatore.
 * Nessun dato viene salvato: la risposta è identica per tutti.
 */
export async function onRequestGet() {
  const buffer = new Uint8Array(1_000_000);
  for (let i = 0; i < buffer.length; i += 65_536) {
    crypto.getRandomValues(buffer.subarray(i, Math.min(i + 65_536, buffer.length)));
  }
  return new Response(buffer, {
    headers: {
      'content-type': 'application/octet-stream',
      'cache-control': 'no-store, no-cache, must-revalidate',
      'content-length': String(buffer.length),
    },
  });
}
