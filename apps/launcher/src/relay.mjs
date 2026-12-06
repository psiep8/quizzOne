/**
 * Tunnel Cloudflare del kit.
 *
 * <p>Il token del tunnel arriva dal sito e viene passato a cloudflared tramite
 * `TUNNEL_TOKEN`, non negli argomenti: la riga di comando è visibile nel
 * gestore attività e nei log di sistema. Il tunnel è nominato per kit, quindi
 * l'host è stabile e i QR stampati non cambiano a ogni avvio.</p>
 */

import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';
import { attesa } from './tempo.mjs';

const REGOLA_RAPIDO = /https:\/\/[a-z0-9][a-z0-9-]*\.trycloudflare\.com/i;
const REGOLA_CONNESSO = /Registered tunnel connection|Connection registered/i;
const REGOLA_HOST = /^[a-z0-9][a-z0-9.-]{1,253}$/i;

export function estraiUrlTunnel(testo) {
  return REGOLA_RAPIDO.exec(String(testo ?? ''))?.[0] ?? null;
}

export function validaHost(host) {
  return REGOLA_HOST.test(String(host ?? ''));
}

async function leggiLog(percorso, fsPromises) {
  try {
    return await fsPromises.readFile(percorso, 'utf8');
  } catch {
    return '';
  }
}

async function attendiEsito({ log, hostname, processo, attesaMs, dormi, fsPromises }) {
  const scadenza = Date.now() + attesaMs;
  for (;;) {
    if (processo.exitCode !== null) {
      const testo = await leggiLog(log, fsPromises);
      const errore = new Error(`cloudflared è uscito (${processo.exitCode}). ${testo.slice(-400)}`);
      errore.code = 'relay-uscito';
      throw errore;
    }
    const testo = await leggiLog(log, fsPromises);
    if (hostname && REGOLA_CONNESSO.test(testo)) return `https://${hostname}`;
    if (!hostname) {
      const url = estraiUrlTunnel(testo);
      if (url) return url;
    }
    if (Date.now() >= scadenza) {
      const errore = new Error(
        hostname
          ? 'Il tunnel nominato non si è collegato in tempo.'
          : 'Il tunnel non ha pubblicato un indirizzo in tempo.',
      );
      errore.code = 'relay-timeout';
      throw errore;
    }
    await dormi(400);
  }
}

/**
 * Crea un relay. `avvia()` risolve quando c'è un URL pubblico utilizzabile;
 * `ferma()` chiude il processo. Non lancia mai cloudflared nei test: `spawnImpl`
 * è iniettabile.
 */
export function creaRelay({
  binario,
  porta,
  token,
  hostname,
  cartellaLog,
  spawnImpl = spawn,
  fsPromises = fs,
  attesaMs = 45_000,
  dormi = attesa,
  env = process.env,
} = {}) {
  if (!binario) throw Object.assign(new Error('Manca il binario di cloudflared'), { code: 'relay-mancante' });
  if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
    throw Object.assign(new Error('Porta del server non valida'), { code: 'relay-porta' });
  }
  if (hostname && !validaHost(hostname)) {
    throw Object.assign(new Error('Host del tunnel non valido'), { code: 'relay-host' });
  }
  const log = join(cartellaLog, 'cloudflared.log');
  let processo = null;
  let url = null;

  return {
    get url() {
      return url;
    },
    get host() {
      return url ? new URL(url).host : hostname ?? null;
    },
    stato() {
      return { attivo: Boolean(processo && processo.exitCode === null), url, pid: processo?.pid ?? null };
    },
    async avvia() {
      if (processo && processo.exitCode === null) return { url, pid: processo.pid };
      await fsPromises.mkdir(dirname(log), { recursive: true });
      await fsPromises.writeFile(log, '', 'utf8');

      const args = token
        ? ['tunnel', '--no-autoupdate', 'run']
        : ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${porta}`];
      const ambiente = {
        ...env,
        ...(token ? { TUNNEL_TOKEN: token } : {}),
        NO_AUTOUPDATE: '1',
      };

      const gestore = await fsPromises.open(log, 'a');
      try {
        processo = spawnImpl(binario, args, {
          env: ambiente,
          stdio: ['ignore', gestore.fd, gestore.fd],
          windowsHide: true,
        });
      } catch (errore) {
        await gestore.close();
        if (errore.code === 'ENOENT') {
          throw Object.assign(new Error('cloudflared non trovato nel kit: premi RIPARA.'), {
            code: 'relay-mancante',
            causa: errore,
          });
        }
        throw errore;
      }
      await gestore.close();

      try {
        url = await attendiEsito({ log, hostname, processo, attesaMs, dormi, fsPromises });
        return { url, pid: processo.pid };
      } catch (errore) {
        try {
          processo.kill('SIGTERM');
        } catch {
          /* già uscito */
        }
        processo = null;
        throw errore;
      }
    },
    async ferma() {
      if (!processo || processo.exitCode !== null) return;
      const corrente = processo;
      processo = null;
      corrente.kill('SIGTERM');
      for (let i = 0; i < 20 && corrente.exitCode === null; i++) await dormi(100);
      if (corrente.exitCode === null) corrente.kill('SIGKILL');
    },
  };
}
