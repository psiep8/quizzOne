/**
 * Download a pezzi, con ripresa e verifica.
 *
 * <p>Regola: un file esiste solo quando il suo sha256 coincide. Fino a quel
 * momento resta `.part`, che è anche il punto da cui riprendere dopo una rete
 * caduta o un riavvio. Se il disco si riempie, il `.part` resta per il RIPARA:
 * non si butta il lavoro fatto.</p>
 */

import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';
import { attesa } from './tempo.mjs';

export const MB = 1024 * 1024;

export async function hashFile(percorso) {
  const hash = createHash('sha256');
  const flusso = createReadStream(percorso);
  for await (const pezzo of flusso) hash.update(pezzo);
  return hash.digest('hex');
}

export async function fileVerificato({ percorso, bytes, sha256, fsPromises = fs }) {
  try {
    const info = await fsPromises.stat(percorso);
    if (!info.isFile()) return { ok: false, motivo: 'non-file' };
    if (Number.isInteger(bytes) && info.size !== bytes) {
      return { ok: false, motivo: 'dimensione', dettaglio: `${info.size} invece di ${bytes}` };
    }
    if (sha256) {
      const hash = await hashFile(percorso);
      if (hash.toLowerCase() !== String(sha256).toLowerCase()) {
        return { ok: false, motivo: 'hash', dettaglio: 'sha256 diverso' };
      }
    }
    return { ok: true };
  } catch (errore) {
    if (errore.code === 'ENOENT') return { ok: false, motivo: 'mancante' };
    throw errore;
  }
}

export async function spazioLibero(percorso, fsPromises = fs) {
  if (typeof fsPromises.statfs !== 'function') return null;
  let cartella = percorso;
  for (let tentativo = 0; tentativo < 8; tentativo++) {
    try {
      const info = await fsPromises.statfs(cartella);
      return Number(info.bavail) * Number(info.bsize);
    } catch (errore) {
      if (errore.code !== 'ENOENT') return null;
      const superiore = dirname(cartella);
      if (superiore === cartella) return null;
      cartella = superiore;
    }
  }
  return null;
}

export function verificaSpazio({ libero, richiesti, riserva = 200 * MB, margine = 1.15 }) {
  const serve = Math.ceil(Number(richiesti || 0) * margine) + riserva;
  if (!Number.isFinite(libero)) return { ok: null, serve, libero: null };
  return {
    ok: libero >= serve,
    serve,
    libero,
    manca: libero >= serve ? 0 : serve - libero,
  };
}

/** Scrittore predefinito, con metodi promise: i test possono sostituirlo. */
export function apriScritturaFile(percorso, flag) {
  const flusso = createWriteStream(percorso, { flags: flag });
  return {
    write: (pezzo) =>
      new Promise((risolvi, rifiuta) => {
        flusso.write(pezzo, (errore) => (errore ? rifiuta(errore) : risolvi()));
      }),
    end: () =>
      new Promise((risolvi, rifiuta) => {
        flusso.end((errore) => (errore ? rifiuta(errore) : risolvi()));
      }),
    destroy: () => flusso.destroy(),
  };
}

function erroreScaricamento(code, message, causa) {
  const errore = new Error(message);
  errore.code = code;
  if (causa) errore.causa = causa;
  return errore;
}

async function dimensione(percorso, fsPromises) {
  try {
    return (await fsPromises.stat(percorso)).size;
  } catch (errore) {
    if (errore.code === 'ENOENT') return 0;
    throw errore;
  }
}

/**
 * Scarica un file. Se `destinazione` è già valida non tocca la rete.
 * Restituisce `{ stato: 'verificato'|'scaricato', bytes, tentativi }`.
 */
export async function scaricaFile({
  url,
  urlFactory,
  destinazione,
  bytes,
  sha256,
  fetchImpl = fetch,
  fsPromises = fs,
  apriScrittura = apriScritturaFile,
  onProgress,
  tentativi = 5,
  attesaMs = 300,
  dormi = attesa,
  signal,
}) {
  if (!Number.isInteger(bytes) || bytes < 0) {
    throw erroreScaricamento('manifest', 'Dimensione del file assente o non valida');
  }
  await fsPromises.mkdir(dirname(destinazione), { recursive: true });
  const parte = `${destinazione}.part`;

  const gia = await fileVerificato({ percorso: destinazione, bytes, sha256, fsPromises });
  if (gia.ok) return { stato: 'verificato', bytes, tentativi: 0 };

  let ultimo = null;
  for (let tentativo = 1; tentativo <= tentativi; tentativo++) {
    try {
      const indirizzo = urlFactory ? await urlFactory() : url;
      let offset = await dimensione(parte, fsPromises);
      if (offset > bytes) {
        await fsPromises.rm(parte, { force: true });
        offset = 0;
      }

      if (offset === bytes && bytes > 0) {
        const esito = await fileVerificato({ percorso: parte, bytes, sha256, fsPromises });
        if (!esito.ok) {
          await fsPromises.rm(parte, { force: true });
          throw erroreScaricamento('corrotto', 'Il file ripreso non supera la verifica');
        }
        await fsPromises.rm(destinazione, { force: true });
        await fsPromises.rename(parte, destinazione);
        return { stato: 'scaricato', bytes, tentativi: tentativo };
      }

      const intestazioni = offset > 0 ? { Range: `bytes=${offset}-` } : {};
      const risposta = await fetchImpl(indirizzo, { headers: intestazioni, signal });
      if (risposta.status === 416) {
        const esito = await fileVerificato({ percorso: parte, bytes, sha256, fsPromises });
        if (!esito.ok) {
          await fsPromises.rm(parte, { force: true });
          throw erroreScaricamento('corrotto', 'Il server rifiuta la ripresa e il file non è valido');
        }
        await fsPromises.rm(destinazione, { force: true });
        await fsPromises.rename(parte, destinazione);
        return { stato: 'scaricato', bytes, tentativi: tentativo };
      }
      if (risposta.status === 401 || risposta.status === 403) {
        throw erroreScaricamento('autorizzazione', 'Link scaduto o dispositivo non più autorizzato');
      }
      if (!risposta.ok) {
        throw erroreScaricamento('http', `Il server ha risposto ${risposta.status}`);
      }
      if (offset > 0 && risposta.status !== 206) {
        // Il server ha ignorato la Range: si riparte da zero, non si accoda.
        await fsPromises.rm(parte, { force: true });
        offset = 0;
      }
      if (!risposta.body) throw erroreScaricamento('http', 'Risposta senza corpo');

      const scrittura = apriScrittura(parte, offset > 0 ? 'a' : 'w');
      let scritti = offset;
      try {
        const lettore = risposta.body.getReader();
        for (;;) {
          const { done, value } = await lettore.read();
          if (done) break;
          const pezzo = Buffer.from(value);
          scritti += pezzo.length;
          if (scritti > bytes) {
            throw erroreScaricamento('dimensione', 'Il server ha inviato più byte del dichiarato');
          }
          await scrittura.write(pezzo);
          onProgress?.({ file: destinazione, ricevuti: scritti, totali: bytes });
        }
        await scrittura.end();
      } catch (errore) {
        scrittura.destroy?.();
        if (errore.code === 'ENOSPC') {
          throw erroreScaricamento('spazio', 'Disco pieno: libera spazio e premi RIPARA', errore);
        }
        throw errore;
      }

      const esito = await fileVerificato({ percorso: parte, bytes, sha256, fsPromises });
      if (!esito.ok) {
        await fsPromises.rm(parte, { force: true });
        throw erroreScaricamento('corrotto', 'Il file scaricato non supera la verifica (sha256)');
      }
      await fsPromises.rm(destinazione, { force: true });
      await fsPromises.rename(parte, destinazione);
      return { stato: 'scaricato', bytes, tentativi: tentativo };
    } catch (errore) {
      ultimo = errore;
      if (['spazio', 'autorizzazione', 'dimensione', 'corrotto', 'manifest'].includes(errore.code)) break;
      if (tentativo < tentativi) await dormi(attesaMs * tentativo);
    }
  }

  if (ultimo?.code === 'corrotto') {
    throw ultimo;
  }
  throw ultimo ?? erroreScaricamento('rete', 'Download non riuscito');
}

/**
 * Scarica un pacchetto intero. Un file già valido non viene richiesto.
 * Non si ferma al primo errore: gli altri file possono comunque avanzare.
 */
export async function scaricaPacchetto({
  pacchetto,
  cartella,
  urlPerFile,
  continua = true,
  onProgress,
  progressoBase = 0,
  progressoTotale,
  ...opzioni
}) {
  const files = pacchetto.files ?? [];
  const totaleFiles = files.reduce(
    (somma, file) => somma + (Number.isFinite(file.bytes) ? file.bytes : 0),
    0,
  );
  const totale = Number.isFinite(progressoTotale) && progressoTotale > 0 ? progressoTotale : totaleFiles;
  const base = Number.isFinite(progressoBase) && progressoBase > 0 ? progressoBase : 0;
  const esiti = [];
  const errori = [];
  let fatti = 0;
  for (const file of files) {
    const destinazione = join(cartella, file.path);
    try {
      const esito = await scaricaFile({
        urlFactory: () => urlPerFile(file.path),
        destinazione,
        bytes: file.bytes,
        sha256: file.sha256,
        ...opzioni,
        onProgress: onProgress
          ? (dato) =>
              onProgress({
                ...dato,
                ricevuti: Math.min(totale, base + fatti + dato.ricevuti),
                totali: totale,
              })
          : undefined,
      });
      fatti += Number.isFinite(file.bytes) ? file.bytes : 0;
      esiti.push({ path: file.path, ...esito });
      onProgress?.({ file: destinazione, ricevuti: Math.min(totale, base + fatti), totali: totale });
    } catch (errore) {
      errori.push({ path: file.path, code: errore.code ?? 'rete', messaggio: errore.message });
      if (!continua) break;
    }
  }
  return {
    ok: errori.length === 0,
    file: esiti.length,
    bytes: esiti.reduce((somma, esito) => somma + esito.bytes, 0),
    esiti,
    errori,
  };
}

/** Controlla ogni file e riscarica solo quelli che non tornano. */
export async function riparaPacchetto({ pacchetto, cartella, urlPerFile, fsPromises = fs, ...opzioni }) {
  const daRiparare = [];
  for (const file of pacchetto.files) {
    const esito = await fileVerificato({
      percorso: join(cartella, file.path),
      bytes: file.bytes,
      sha256: file.sha256,
      fsPromises,
    });
    if (!esito.ok) daRiparare.push(file);
  }
  if (daRiparare.length === 0) return { ok: true, riparati: 0, errori: [] };

  const esito = await scaricaPacchetto({
    pacchetto: { ...pacchetto, files: daRiparare },
    cartella,
    urlPerFile,
    ...opzioni,
  });
  return { ...esito, riparati: daRiparare.length - esito.errori.length };
}
