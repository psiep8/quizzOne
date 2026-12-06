/**
 * Origini ammesse dal server di gioco.
 *
 * <p>Mai `*`: il tunnel del kit è l'unica origine pubblica, più il loopback e
 * gli IP privati del PC per il ripiego in LAN. Una stringa con wildcard o uno
 * schema diverso da http(s) viene rifiutata, non normalizzata.</p>
 */

export function normalizzaOrigine(valore) {
  const testo = String(valore ?? '').trim().replace(/\/$/, '');
  if (!testo || testo.includes('*')) return null;
  try {
    const url = new URL(testo);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (url.pathname !== '/' && url.pathname !== '') return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function originiConsentite({ tunnel, porta, lan = [] } = {}) {
  const fuori = new Set([`http://127.0.0.1:${porta}`, `http://localhost:${porta}`]);
  const tunnelValido = normalizzaOrigine(tunnel);
  if (tunnelValido) fuori.add(tunnelValido);
  for (const indirizzo of lan) {
    const origine = normalizzaOrigine(`http://${indirizzo}:${porta}`);
    if (origine) fuori.add(origine);
  }
  return [...fuori];
}
