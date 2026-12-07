/**
 * Helper delle Pages Functions.
 *
 * <p>Solo API Web standard: `Request`, `Response`, `crypto.subtle`, `fetch`.
 * Così le stesse funzioni girano su Cloudflare e nei test Node senza shim.</p>
 *
 * <p>Regola sui dati: l'unico dato personale è l'e-mail. Non viene mai
 * restituita al browser dopo l'attivazione, non finisce nei log e non è la
 * chiave di archiviazione (la chiave è lo sha256).</p>
 */

export const VERSIONE_SITO = '1.0.0';
export const MAX_EMAIL = 254;
export const MAX_DISPOSITIVI = 3;
export const OTP_SECONDI = 900;
export const OTP_TENTATIVI = 5;
export const DOWNLOAD_SECONDI = 900;
export const DISPOSITIVO_SECONDI = 30 * 24 * 60 * 60;
export const ALFABETO_KIT = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class ErroreHttp extends Error {
  constructor(status, message, code = 'errore') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function json(dati, status = 200, extra = {}) {
  return new Response(JSON.stringify(dati), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extra,
    },
  });
}

export function erroreHttp(errore) {
  if (errore instanceof ErroreHttp) {
    return json({ error: errore.message, code: errore.code }, errore.status);
  }
  // Non mostriamo stack o dettagli interni: il client riceve un codice stabile,
  // il dettaglio resta nel log del fornitore (senza dati personali).
  return json({ error: 'Errore interno. Riprova tra poco.', code: 'interno' }, 500);
}

export function leggiJson(request, massimo = 8_192) {
  return request
    .text()
    .then((testo) => {
      if (testo.length > massimo) throw new ErroreHttp(413, 'Richiesta troppo grande', 'troppo-grande');
      try {
        return JSON.parse(testo || '{}');
      } catch {
        throw new ErroreHttp(400, 'Richiesta non valida', 'json');
      }
    });
}

export function normalizzaEmail(valore) {
  return String(valore ?? '').trim().toLowerCase();
}

export function validaEmail(email) {
  if (!email || email.length > MAX_EMAIL) return false;
  if (/[\r\n]/.test(email)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function testo(sicuro) {
  return new TextEncoder().encode(String(sicuro));
}

export async function sha256Hex(valore) {
  const hash = await crypto.subtle.digest('SHA-256', testo(valore));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hmacHex(segreto, messaggio) {
  if (!segreto || String(segreto).length < 16) {
    throw new ErroreHttp(503, 'Firma non configurata sul server', 'configurazione');
  }
  const chiave = await crypto.subtle.importKey(
    'raw',
    testo(segreto),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const firma = await crypto.subtle.sign('HMAC', chiave, testo(messaggio));
  return [...new Uint8Array(firma)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function costanteUguale(a, b) {
  const sinistra = String(a ?? '');
  const destra = String(b ?? '');
  if (sinistra.length !== destra.length) return false;
  let esito = 0;
  for (let i = 0; i < sinistra.length; i++) esito |= sinistra.charCodeAt(i) ^ destra.charCodeAt(i);
  return esito === 0;
}

export function randomHex(byte = 16) {
  const buffer = new Uint8Array(byte);
  crypto.getRandomValues(buffer);
  return [...buffer].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Codice leggibile: niente 0/O, 1/I/L, per non litigare al telefono. */
export function randomCodice(lunghezza = 6) {
  const buffer = new Uint8Array(lunghezza);
  crypto.getRandomValues(buffer);
  return [...buffer].map((b) => ALFABETO_KIT[b % ALFABETO_KIT.length]).join('');
}

export function randomCifre(lunghezza = 6) {
  const buffer = new Uint8Array(lunghezza);
  crypto.getRandomValues(buffer);
  return [...buffer].map((b) => String(b % 10)).join('');
}

export function ipClient(request) {
  return (
    request.headers.get('cf-connecting-ip') ||
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    'sconosciuto'
  );
}

export function stessaOrigine(request, env) {
  const origine = request.headers.get('origin');
  if (!origine) return true; // richieste server-to-server e curl
  const ammesse = new Set();
  if (env.SITO_ORIGIN) ammesse.add(env.SITO_ORIGIN.replace(/\/$/, ''));
  if (env.SITO_DEV === '1') {
    ammesse.add('http://127.0.0.1:4321');
    ammesse.add('http://localhost:4321');
  }
  if (ammesse.size === 0) return false;
  return ammesse.has(origine);
}

export function verificaOrigine(request, env) {
  if (!stessaOrigine(request, env)) {
    throw new ErroreHttp(403, 'Origine non consentita', 'origine');
  }
}

/** Finestra fissa: il contatore non si allunga a ogni richiesta. */
export async function limita(env, bucket, chiave, massimo, secondi) {
  if (!env.KIT_KV) throw new ErroreHttp(503, 'Archivio non configurato', 'configurazione');
  const adesso = Math.floor(Date.now() / 1000);
  const finestra = Math.floor(adesso / secondi);
  const chiaveHash = await sha256Hex(String(chiave));
  const chiaveKv = `rl:${bucket}:${finestra}:${chiaveHash}`;
  const grezzo = await env.KIT_KV.get(chiaveKv);
  const conteggio = Number(grezzo || 0);
  if (conteggio >= massimo) {
    return { ok: false, retryAfter: secondi - (adesso % secondi) };
  }
  await env.KIT_KV.put(chiaveKv, String(conteggio + 1), { expirationTtl: secondi + 60 });
  return { ok: true };
}

export function richiediLimite(esito) {
  if (!esito.ok) {
    throw new ErroreHttp(429, 'Troppe richieste: attendi un minuto e riprova.', 'rate-limit');
  }
}

export async function leggiKit(env, codice) {
  const kit = String(codice || '').trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(kit)) return null;
  const record = await env.KIT_KV.get(`kit:${kit}`, 'json');
  return record ? { ...record, kitCode: kit } : null;
}

export async function salvaKit(env, kit) {
  await env.KIT_KV.put(`kit:${kit.kitCode}`, JSON.stringify(kit));
}

export function kitRevocato(kit) {
  return Boolean(kit?.revoked);
}

export function dispositivoPresente(kit, deviceId) {
  return (kit?.devices ?? []).some((dispositivo) => dispositivo.id === deviceId);
}

export function firmaDownload(env, kitCode, deviceId, scadenza) {
  return hmacHex(env.SIGNING_SECRET, `dl|${kitCode}|${deviceId}|${scadenza}`);
}

export async function verificaDownload(env, kitCode, deviceId, scadenza, firma) {
  const e = Number(scadenza);
  if (!Number.isInteger(e) || e < Math.floor(Date.now() / 1000)) {
    throw new ErroreHttp(401, 'Link scaduto: riapri il kit per un link nuovo.', 'scaduto');
  }
  if (e > Math.floor(Date.now() / 1000) + 4 * 60 * 60) {
    throw new ErroreHttp(401, 'Link non valido', 'scadenza');
  }
  const attesa = await firmaDownload(env, kitCode, deviceId, e);
  if (!costanteUguale(attesa, firma)) {
    throw new ErroreHttp(401, 'Link non valido', 'firma');
  }
}

export function firmaDispositivo(env, kitCode, deviceId, scadenza) {
  return hmacHex(env.SIGNING_SECRET, `dev|${kitCode}|${deviceId}|${scadenza}`).then(
    (firma) => `d1.${scadenza}.${firma}`,
  );
}

export async function verificaDispositivo(env, kitCode, deviceId, token) {
  const parti = String(token || '').split('.');
  if (parti.length !== 3 || parti[0] !== 'd1') {
    throw new ErroreHttp(401, 'Dispositivo non riconosciuto', 'token');
  }
  const scadenza = Number(parti[1]);
  if (!Number.isInteger(scadenza) || scadenza < Math.floor(Date.now() / 1000)) {
    throw new ErroreHttp(401, 'Sessione del dispositivo scaduta: riattiva il kit.', 'token-scaduto');
  }
  const attesa = await hmacHex(env.SIGNING_SECRET, `dev|${kitCode}|${deviceId}|${scadenza}`);
  if (!costanteUguale(attesa, parti[2])) {
    throw new ErroreHttp(401, 'Dispositivo non riconosciuto', 'token');
  }
}

export function percorsoSicuro(percorso) {
  const pulito = String(percorso || '');
  if (!pulito || pulito.length > 512) return null;
  if (pulito.startsWith('/') || pulito.includes('\\') || pulito.includes('//')) return null;
  if (pulito.split('/').some((parte) => parte === '..' || parte === '.' || parte === '')) return null;
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(pulito)) return null;
  return pulito;
}

export async function testoOggetto(oggetto) {
  if (!oggetto) return null;
  if (typeof oggetto.text === 'function') return oggetto.text();
  if (oggetto.body) return new Response(oggetto.body).text();
  return null;
}

const RELEASE_RE = /^releases\/[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

export function releaseValido(release) {
  return RELEASE_RE.test(String(release ?? ''));
}

export function releaseDaManifest(manifest) {
  return releaseValido(manifest?.release) ? String(manifest.release) : null;
}

/** Chiave R2 del file: la release è immutabile, il manifest resta alla radice. */
export function chiaveR2(manifest, percorso, release = releaseDaManifest(manifest)) {
  return release ? `${release}/${percorso}` : percorso;
}

export async function leggiManifestDa(
  env,
  chiave = 'manifest.json',
  { status = 503, code = 'manifest', messaggio = 'Manifest non ancora pubblicato' } = {},
) {
  if (!env.KIT) throw new ErroreHttp(503, 'Archivio dei pacchetti non configurato', 'configurazione');
  const oggetto = await env.KIT.get(chiave);
  const contenuto = await testoOggetto(oggetto);
  if (!contenuto) throw new ErroreHttp(status, messaggio, code);
  try {
    return JSON.parse(contenuto);
  } catch {
    throw new ErroreHttp(503, 'Manifest non leggibile', 'manifest');
  }
}

export async function leggiManifest(env) {
  return leggiManifestDa(env);
}

export function fileNelManifest(manifest, percorso) {
  for (const pacchetto of manifest?.packages ?? []) {
    for (const file of pacchetto.files ?? []) {
      if (file.path === percorso) return file;
    }
  }
  return null;
}

export function tipoContenuto(percorso) {
  if (percorso.endsWith('.zip')) return 'application/zip';
  if (percorso.endsWith('.json')) return 'application/json; charset=utf-8';
  if (percorso.endsWith('.jar')) return 'application/java-archive';
  if (percorso.endsWith('.txt')) return 'text/plain; charset=utf-8';
  if (percorso.endsWith('.exe')) return 'application/vnd.microsoft.portable-executable';
  return 'application/octet-stream';
}

/**
 * Invia il codice con Resend. In sviluppo `env.__outbox` è un array del server
 * locale: la funzione ci scrive e non serve una chiave vera. In produzione,
 * senza chiave, si fallisce chiusi: meglio un errore che un codice perso.
 */
export async function inviaEmail(env, { to, code }) {
  if (env.SITO_DEV === '1' && Array.isArray(env.__outbox)) {
    env.__outbox.push({ to, code, at: new Date().toISOString() });
    return { ok: true, provider: 'outbox' };
  }
  if (!env.RESEND_API_KEY) return { ok: false, provider: 'nessuno' };

  const html = `<p>Il tuo codice per attivare quizzOne è:</p>
<p style="font-family:monospace;font-size:28px;letter-spacing:4px"><b>${code}</b></p>
<p>Vale 15 minuti e si usa una volta. Se non hai chiesto tu il codice, ignora questa e-mail.</p>`;
  const risposta = await (env.__fetch ?? fetch)('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      from: env.MAIL_FROM || 'quizzOne <no-reply@quizzone.party>',
      to: [to],
      subject: 'Il tuo codice quizzOne',
      text: `Il tuo codice per attivare quizzOne è: ${code}\nVale 15 minuti e si usa una volta.`,
      html,
    }),
  });
  if (!risposta.ok) return { ok: false, provider: 'resend' };
  return { ok: true, provider: 'resend' };
}

export async function verificaTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET) {
    if (env.SITO_ENV === 'production') {
      throw new ErroreHttp(503, 'Verifica anti-bot non configurata', 'turnstile-config');
    }
    return true;
  }
  if (!token) throw new ErroreHttp(400, 'Completa la verifica anti-bot', 'turnstile');
  const corpo = new URLSearchParams({
    secret: env.TURNSTILE_SECRET,
    response: String(token),
    remoteip: ip,
  });
  const risposta = await (env.__fetch ?? fetch)(
    'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    { method: 'POST', body: corpo },
  );
  if (!risposta.ok) throw new ErroreHttp(502, 'Verifica anti-bot non disponibile', 'turnstile');
  const esito = await risposta.json().catch(() => ({}));
  if (!esito.success) throw new ErroreHttp(400, 'Verifica anti-bot non riuscita', 'turnstile');
  return true;
}
