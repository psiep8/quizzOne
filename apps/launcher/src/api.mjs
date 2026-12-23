/**
 * Le poche chiamate che il Launcher fa al sito.
 *
 * <p>Il token del dispositivo viaggia nelle query di `/api/manifest` come già
 * fa il browser; non finisce nei log del Launcher e non viene mai stampato.
 * Gli errori del sito hanno un codice stabile, così il guscio può dire cosa
 * fare invece di mostrare "Errore 401".</p>
 */

export class ErroreApi extends Error {
  constructor(messaggio, status, code) {
    super(messaggio);
    this.name = 'ErroreApi';
    this.status = status;
    this.code = code;
  }
}

export function piattaformaHost({ platform = process.platform, arch = process.arch } = {}) {
  const os = { win32: 'windows', darwin: 'macos', linux: 'linux' }[platform] ?? 'altro';
  return { os, arch: os === 'macos' ? 'universal' : String(arch ?? '').toLowerCase() };
}

function urlSito(sito, percorso) {
  return new URL(percorso, sito.endsWith('/') ? sito : `${sito}/`);
}

export async function apiJson({
  sito,
  percorso,
  metodo = 'GET',
  corpo,
  fetchImpl = fetch,
  timeoutMs = 20_000,
}) {
  let risposta;
  try {
    risposta = await fetchImpl(urlSito(sito, percorso), {
      method: metodo,
      headers: {
        accept: 'application/json',
        ...(corpo ? { 'content-type': 'application/json' } : {}),
      },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (errore) {
    throw new ErroreApi(
      'Il sito non risponde. Controlla la connessione e riprova.',
      0,
      errore.name === 'TimeoutError' ? 'timeout' : 'rete',
    );
  }
  const dati = await risposta.json().catch(() => ({}));
  if (!risposta.ok) {
    throw new ErroreApi(dati.error || `Il sito ha risposto ${risposta.status}`, risposta.status, dati.code);
  }
  return dati;
}

export async function attivaKit({
  sito,
  kitCode,
  deviceId,
  deviceName = 'PC della TV',
  fetchImpl = fetch,
  timeoutMs,
}) {
  const codice = String(kitCode ?? '').toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z2-9]{6}$/.test(codice)) throw new ErroreApi('Il codice kit ha 6 caratteri', 400, 'kit');
  const dati = await apiJson({
    sito,
    percorso: '/api/dispositivo',
    metodo: 'POST',
    corpo: { kitCode: codice, deviceId, deviceName },
    fetchImpl,
    timeoutMs,
  });
  if (!dati?.deviceToken?.startsWith('d1.')) {
    throw new ErroreApi('Il sito non ha restituito un token valido', 500, 'token');
  }
  return dati;
}

export async function scaricaManifest({
  sito,
  kitCode,
  deviceId,
  token,
  platform = process.platform,
  arch = process.arch,
  fetchImpl = fetch,
  timeoutMs,
}) {
  const target = piattaformaHost({ platform, arch });
  const query = new URLSearchParams({ kit: kitCode, device: deviceId, token, os: target.os, arch: target.arch });
  return apiJson({
    sito,
    percorso: `/api/manifest?${query.toString()}`,
    fetchImpl,
    timeoutMs,
  });
}

/**
 * Chiede al sito il tunnel nominato del kit. Il token del tunnel è una
 * credenziale: resta in memoria e non viene scritto su disco.
 */
export async function apriTunnel({ sito, kitCode, deviceId, token, fetchImpl = fetch, timeoutMs }) {
  const dati = await apiJson({
    sito,
    percorso: '/api/tunnel',
    metodo: 'POST',
    corpo: { kit: kitCode, device: deviceId, token },
    fetchImpl,
    timeoutMs,
  });
  if (!/^[a-z0-9][a-z0-9.-]{1,253}$/i.test(dati?.host ?? '') || !dati?.token) {
    throw new ErroreApi('Il tunnel del kit non è valido', 500, 'tunnel');
  }
  return { host: dati.host, token: dati.token, url: `https://${dati.host}` };
}
