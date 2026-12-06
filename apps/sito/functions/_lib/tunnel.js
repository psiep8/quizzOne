import { ErroreHttp } from './core.js';

/**
 * Crea (o riusa) un tunnel Cloudflare nominato per un kit.
 *
 * <p>La chiamata alle API la fa il backend del sito, non il browser: il token
 * del tunnel esce da qui solo verso il Launcher autenticato, non viene scritto
 * nei log e non compare negli URL.</p>
 *
 * <p>Il token di Cloudflare resta in `env.CF_API_TOKEN`, mai nel repo. Se
 * manca la configurazione, la funzione risponde 503 e il Launcher ripiega
 * sulla LAN: un tunnel non deve impedire di giocare.</p>
 */
export async function creaTunnel({ env, kitCode, fetchImpl = env.__fetch ?? fetch }) {
  const chiave = `tunnel:${kitCode}`;
  const esistente = await env.KIT_KV.get(chiave, 'json');
  if (esistente?.host && esistente?.token) return esistente;

  if (!env.CF_API_TOKEN || !env.CF_ACCOUNT_ID || !env.KIT_ZONE) {
    throw new ErroreHttp(503, 'Tunnel non configurato sul server. Il Launcher userà la rete locale.', 'tunnel-config');
  }

  const zona = String(env.KIT_ZONE).replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(zona)) {
    throw new ErroreHttp(503, 'Zona del tunnel non valida', 'tunnel-config');
  }
  const host = `${String(kitCode).toLowerCase()}.${zona}`;
  const nome = `quizzone-${String(kitCode).toLowerCase()}`;
  const base = `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/cfd_tunnel`;
  const intestazioni = {
    authorization: `Bearer ${env.CF_API_TOKEN}`,
    'content-type': 'application/json',
  };

  const leggi = async (risposta, cosa) => {
    const dati = await risposta.json().catch(() => ({}));
    if (!risposta.ok || dati.success === false) {
      const dettaglio = Array.isArray(dati.errors) && dati.errors[0]?.message
        ? String(dati.errors[0].message).slice(0, 120)
        : `HTTP ${risposta.status}`;
      throw new ErroreHttp(502, `Cloudflare non ha creato il tunnel (${cosa}): ${dettaglio}`, 'tunnel-api');
    }
    return dati.result;
  };

  let id = esistente?.id ?? null;
  let token = esistente?.token ?? null;

  if (!id) {
    const lista = await fetchImpl(`${base}?name=${encodeURIComponent(nome)}&is_deleted=false`, {
      headers: intestazioni,
    });
    const trovati = await leggi(lista, 'ricerca');
    const gia = Array.isArray(trovati) ? trovati.find((tunnel) => tunnel.name === nome) : null;
    if (gia) {
      id = gia.id;
      token = gia.token ?? null;
    }
  }

  if (!id) {
    const creazione = await fetchImpl(base, {
      method: 'POST',
      headers: intestazioni,
      body: JSON.stringify({ name: nome, config_src: 'cloudflare' }),
    });
    const creato = await leggi(creazione, 'creazione');
    id = creato.id;
    token = creato.token ?? null;
  }

  if (!token) {
    const risposta = await fetchImpl(`${base}/${id}/token`, { headers: intestazioni });
    const risultato = await leggi(risposta, 'token');
    token = typeof risultato === 'string' ? risultato : risultato?.token;
  }
  if (!id || !token) throw new ErroreHttp(502, 'Tunnel senza id o token', 'tunnel-api');

  // Ingresso: solo l'hostname del kit verso il server locale. Il 404 chiude
  // tutto il resto, così il tunnel non diventa un proxy generico.
  const configurazione = await fetchImpl(`${base}/${id}/configurations`, {
    method: 'PUT',
    headers: intestazioni,
    body: JSON.stringify({
      config: {
        ingress: [
          { hostname: host, service: `http://127.0.0.1:${Number(env.KIT_PORT) || 8080}` },
          { service: 'http_status:404' },
        ],
      },
    }),
  });
  await leggi(configurazione, 'configurazione');

  const record = {
    id,
    host,
    token,
    createdAt: esistente?.createdAt ?? new Date().toISOString(),
  };
  await env.KIT_KV.put(chiave, JSON.stringify(record));
  return record;
}
