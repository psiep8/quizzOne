import { ErroreHttp } from './core.js';

const API = 'https://api.cloudflare.com/client/v4';

/**
 * Crea (o riusa) un tunnel Cloudflare nominato per un kit e il record DNS
 * `<kit>.<KIT_ZONE>` che lo rende raggiungibile dai telefoni.
 *
 * <p>La chiamata alle API la fa il backend del sito, non il browser: il token
 * del tunnel esce da qui solo verso il Launcher autenticato, non viene scritto
 * nei log e non compare negli URL.</p>
 *
 * <p>Il token di Cloudflare resta in `env.CF_API_TOKEN`, mai nel repo. Se
 * manca la configurazione, la funzione risponde 503 e il Launcher ripiega
 * sulla LAN: un tunnel non deve impedire di giocare.</p>
 *
 * <p>Il record DNS è un CNAME verso `<id>.cfargotunnel.com`, proxied. Se il
 * record esiste già con un altro target viene aggiornato: così un vecchio
 * tentativo interrotto non lascia un hostname rotto per sempre.</p>
 */
export async function creaTunnel({ env, kitCode, fetchImpl = env.__fetch ?? fetch }) {
  const chiave = `tunnel:${kitCode}`;
  const esistente = await env.KIT_KV.get(chiave, 'json');

  if (!env.CF_API_TOKEN || !env.CF_ACCOUNT_ID || !env.KIT_ZONE) {
    throw new ErroreHttp(503, 'Tunnel non configurato sul server. Il Launcher userà la rete locale.', 'tunnel-config');
  }

  const zona = String(env.KIT_ZONE).replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(zona)) {
    throw new ErroreHttp(503, 'Zona del tunnel non valida', 'tunnel-config');
  }
  const host = `${String(kitCode).toLowerCase()}.${zona}`;
  const nome = `quizzone-${String(kitCode).toLowerCase()}`;
  const base = `${API}/accounts/${env.CF_ACCOUNT_ID}/cfd_tunnel`;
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

  // La zona può essere passata esplicitamente (consigliato: evita una lettura
  // API in più) oppure ricavata dal suffisso KIT_ZONE, provando dal nome più
  // specifico al dominio registrabile.
  const zoneId = await trovaZona({ env, fetchImpl, intestazioni, zona, leggi });
  const dns = await assicuraDns({ fetchImpl, intestazioni, zoneId, host, id, leggi });

  const record = {
    id,
    host,
    token,
    zoneId,
    dnsRecordId: dns.id,
    createdAt: esistente?.createdAt ?? new Date().toISOString(),
  };
  await env.KIT_KV.put(chiave, JSON.stringify(record));
  return record;
}

async function trovaZona({ env, fetchImpl, intestazioni, zona, leggi }) {
  if (env.CF_ZONE_ID) return String(env.CF_ZONE_ID);

  const etichette = zona.split('.');
  for (let i = 0; i < etichette.length - 1; i++) {
    const nome = etichette.slice(i).join('.');
    const risposta = await fetchImpl(`${API}/zones?name=${encodeURIComponent(nome)}`, {
      headers: intestazioni,
    });
    const risultato = await leggi(risposta, 'zona');
    const trovata = Array.isArray(risultato) ? risultato.find((voce) => voce.name === nome) : null;
    if (trovata?.id) return trovata.id;
  }
  throw new ErroreHttp(
    503,
    'Zona DNS non configurata: imposta CF_ZONE_ID con la zona che contiene KIT_ZONE.',
    'tunnel-config',
  );
}

async function assicuraDns({ fetchImpl, intestazioni, zoneId, host, id, leggi }) {
  const target = `${id}.cfargotunnel.com`;
  const base = `${API}/zones/${zoneId}/dns_records`;
  const elenco = await fetchImpl(`${base}?type=CNAME&name=${encodeURIComponent(host)}`, {
    headers: intestazioni,
  });
  const records = await leggi(elenco, 'dns');
  const record = Array.isArray(records) ? records.find((voce) => voce.name === host) : null;

  if (record) {
    if (record.type !== 'CNAME') {
      throw new ErroreHttp(
        502,
        `Cloudflare ha già un record ${record.type} per ${host}: serve un CNAME per il tunnel.`,
        'tunnel-dns',
      );
    }
    if (record.content === target && record.proxied === true) return record;

    const aggiornato = await fetchImpl(`${base}/${record.id}`, {
      method: 'PATCH',
      headers: intestazioni,
      body: JSON.stringify({ content: target, proxied: true }),
    });
    return leggi(aggiornato, 'dns');
  }

  const creato = await fetchImpl(base, {
    method: 'POST',
    headers: intestazioni,
    body: JSON.stringify({ type: 'CNAME', name: host, content: target, proxied: true, ttl: 1 }),
  });
  return leggi(creato, 'dns');
}
