/**
 * TV, regia e telefoni: gli indirizzi che finiscono nei QR.
 *
 * <p>La TV del gioco conosce già `?regia=<segreto>`: la apre come regia e le
 * fa generare il codice di abbinamento. L'admin si apre con `/admin?pair=…`.
 * Non c'è un secondo meccanismo da mantenere.</p>
 */

import { randomBytes } from 'node:crypto';

export function creaSegretoRegia({ bytes = randomBytes } = {}) {
  return Buffer.from(bytes(24)).toString('hex');
}

export function urlTv(base, segreto) {
  const url = new URL('/tv', base);
  if (segreto) url.searchParams.set('regia', segreto);
  return url.toString();
}

export function urlGiocatori(base) {
  return new URL('/play', base).toString();
}

export function urlRegia(base, codice) {
  const url = new URL('/admin', base);
  if (codice) url.searchParams.set('pair', codice);
  return url.toString();
}

export async function leggiGiocoAttivo({ base, fetchImpl = fetch, timeoutMs = 5_000 } = {}) {
  const risposta = await fetchImpl(new URL('/games/active', base), {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!risposta.ok) throw new Error(`Il server ha risposto ${risposta.status}`);
  const dati = await risposta.json().catch(() => ({}));
  return Number.isInteger(Number(dati.gameId)) ? Number(dati.gameId) : null;
}

export async function chiediCodiceRegia({ base, gameId, segreto, fetchImpl = fetch, timeoutMs = 5_000 } = {}) {
  if (!Number.isInteger(Number(gameId)) || Number(gameId) < 1) {
    throw Object.assign(new Error('Nessuna partita attiva: apri prima la TV.'), { code: 'gioco' });
  }
  if (!segreto) throw Object.assign(new Error('Segreto di regia assente'), { code: 'regia' });
  const risposta = await fetchImpl(new URL(`/games/${Number(gameId)}/pairing-code`, base), {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-control-secret': segreto,
    },
    body: '{}',
    signal: AbortSignal.timeout(timeoutMs),
  });
  const dati = await risposta.json().catch(() => ({}));
  if (!risposta.ok) {
    throw Object.assign(new Error(dati.error || 'La regia ha rifiutato il segreto'), {
      code: 'regia',
      status: risposta.status,
    });
  }
  if (!/^\d{4,6}$/.test(String(dati.code ?? ''))) {
    throw Object.assign(new Error('Il server non ha restituito un codice di regia'), { code: 'regia' });
  }
  return { code: String(dati.code), ttlSeconds: Number(dati.ttlSeconds) || 0, expiresAt: Number(dati.expiresAt) || 0 };
}
