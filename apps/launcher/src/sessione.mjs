/**
 * Sessione del kit sul PC.
 *
 * <p>Il codice kit è la credenziale che l'utente ha già: il Launcher lo scambia
 * con un token dispositivo (senza e-mail) e poi usa quel token per manifest e
 * download. Il token resta in `stato.json` con permessi stretti; non viene mai
 * mandato al renderer né scritto nei log.</p>
 */

import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';
import { attivaKit, ErroreApi, scaricaManifest } from './api.mjs';
import { scaricaPacchetto, riparaPacchetto } from './archivio.mjs';
import { urlFile, validaManifest } from './catalogo.mjs';
import { creaStato, registraPacchetto, scriviStato } from './stato.mjs';

export function nuovoDeviceId({ uuid = randomUUID } = {}) {
  return String(uuid()).replaceAll('-', '').toLowerCase().slice(0, 64);
}

function normalizzaCodice(codice) {
  return String(codice ?? '').toUpperCase().replace(/[^A-Z2-9]/g, '');
}

export function tokenValido(stato, adesso = Date.now()) {
  return Boolean(
    stato?.deviceToken &&
      Number.isFinite(Number(stato.tokenExpiresAt)) &&
      Number(stato.tokenExpiresAt) * 1000 > adesso + 60_000,
  );
}

async function scriviManifest(percorsoManifest, manifest, fsPromises = fs) {
  await fsPromises.mkdir(dirname(percorsoManifest), { recursive: true });
  const temporaneo = `${percorsoManifest}.tmp`;
  await fsPromises.writeFile(temporaneo, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  await fsPromises.rename(temporaneo, percorsoManifest);
}

async function prendiManifest({ sito, stato, fetchImpl }) {
  return scaricaManifest({
    sito,
    kitCode: stato.kitCode,
    deviceId: stato.deviceId,
    token: stato.deviceToken,
    fetchImpl,
  });
}

/**
 * Apre (o riapre) la sessione. Se il token è ancora valido non richiama
 * `/api/dispositivo`; se il sito lo rifiuta, lo rinnova una volta e riprova.
 */
export async function apriSessione({
  sito,
  kitCode,
  percorsoStato,
  percorsoManifest,
  stato = creaStato(),
  fetchImpl = fetch,
  fsPromises = fs,
  ora = Date.now,
  deviceName = 'PC della TV',
} = {}) {
  const codice = normalizzaCodice(kitCode);
  if (!/^[A-Z2-9]{6}$/.test(codice)) {
    throw Object.assign(new Error('Il codice kit ha 6 caratteri'), { code: 'kit' });
  }
  if (stato.kitCode && stato.kitCode !== codice) {
    // Lo stesso PC può cambiare kit: il deviceId resta, così non consuma un
    // secondo posto sul nuovo kit per lo stesso computer.
    stato = creaStato({ deviceId: stato.deviceId });
  }
  stato.kitCode = codice;
  if (!stato.deviceId) stato.deviceId = nuovoDeviceId();

  let rinnovato = false;
  if (!tokenValido(stato, ora())) {
    const attivazione = await attivaKit({
      sito,
      kitCode: codice,
      deviceId: stato.deviceId,
      deviceName,
      fetchImpl,
    });
    stato.deviceToken = attivazione.deviceToken;
    stato.tokenExpiresAt = attivazione.expiresAt;
    stato.devices = attivazione.devices;
    stato.maxDevices = attivazione.maxDevices;
    rinnovato = true;
  }

  let manifest;
  try {
    manifest = await prendiManifest({ sito, stato, fetchImpl });
  } catch (errore) {
    if (rinnovato || !(errore instanceof ErroreApi) || errore.status !== 401) throw errore;
    const attivazione = await attivaKit({
      sito,
      kitCode: codice,
      deviceId: stato.deviceId,
      deviceName,
      fetchImpl,
    });
    stato.deviceToken = attivazione.deviceToken;
    stato.tokenExpiresAt = attivazione.expiresAt;
    stato.devices = attivazione.devices;
    stato.maxDevices = attivazione.maxDevices;
    manifest = await prendiManifest({ sito, stato, fetchImpl });
  }

  const valido = validaManifest(manifest);
  if (!valido.ok) {
    throw Object.assign(new Error(`Manifest non valido: ${valido.problemi.join('; ')}`), {
      code: 'manifest',
    });
  }
  if (stato.manifestVersion !== manifest.version) {
    stato.packs = {};
    stato.manifestVersion = manifest.version;
  }
  stato.aggiornato = new Date(ora()).toISOString();
  await scriviManifest(percorsoManifest, manifest, fsPromises);
  await scriviStato(percorsoStato, stato, fsPromises);
  return { stato, manifest };
}

async function rinnovaManifest({ sito, stato, percorsoManifest, fetchImpl, fsPromises }) {
  const manifest = await prendiManifest({ sito, stato, fetchImpl });
  const valido = validaManifest(manifest);
  if (!valido.ok) throw Object.assign(new Error('Il sito ha mandato un manifest non valido'), { code: 'manifest' });
  await scriviManifest(percorsoManifest, manifest, fsPromises);
  return manifest;
}

/**
 * Scarica i pacchetti. La firma dei download dura 15 minuti: prima di ogni
 * pacchetto si controlla la scadenza e, se serve, si chiede un manifest nuovo.
 * Un 401 a metà non lascia il download a metà per sempre: si rinnova e si
 * riprova una volta.
 */
export async function scaricaTutto({
  sito,
  percorsi,
  stato,
  manifest,
  pacchetti = manifest.packages,
  fetchImpl = fetch,
  fsPromises = fs,
  scaricaPacchettoImpl = scaricaPacchetto,
  onProgress,
  dormi,
} = {}) {
  let corrente = manifest;
  const aggiorna = async () => {
    corrente = await rinnovaManifest({
      sito,
      stato,
      percorsoManifest: percorsi.manifest,
      fetchImpl,
      fsPromises,
    });
    return corrente;
  };
  const esiti = [];
  const totale = pacchetti.reduce(
    (somma, pacchetto) =>
      somma +
      (pacchetto.files ?? []).reduce(
        (parziale, file) => parziale + (Number.isFinite(file.bytes) ? file.bytes : 0),
        0,
      ),
    0,
  );
  let base = 0;
  for (const pacchetto of pacchetti) {
    if (Number(corrente.download.e) - Math.floor(Date.now() / 1000) < 60) await aggiorna();
    const esegui = () =>
      scaricaPacchettoImpl({
        pacchetto,
        cartella: percorsi.kit,
        urlPerFile: (path) =>
          urlFile(corrente, { sito, kit: stato.kitCode, device: stato.deviceId, path }),
        onProgress,
        progressoBase: base,
        progressoTotale: totale,
        dormi,
      });
    let esito = await esegui();
    if (!esito.ok && esito.errori.some((errore) => errore.code === 'autorizzazione')) {
      await aggiorna();
      esito = await esegui();
    }
    if (esito.ok) {
      registraPacchetto(stato, corrente, pacchetto);
      await scriviStato(percorsi.stato, stato, fsPromises);
    }
    if (Number.isFinite(esito.bytes)) base += esito.bytes;
    esiti.push({ id: pacchetto.id, ...esito });
  }
  return { ok: esiti.every((esito) => esito.ok), pacchetti: esiti };
}

export async function riparaTutto({
  sito,
  percorsi,
  stato,
  manifest,
  fetchImpl = fetch,
  fsPromises = fs,
  riparaPacchettoImpl = riparaPacchetto,
  onProgress,
} = {}) {
  let corrente = manifest;
  const esiti = [];
  for (const pacchetto of manifest.packages) {
    const esegui = () =>
      riparaPacchettoImpl({
        pacchetto,
        cartella: percorsi.kit,
        urlPerFile: (path) =>
          urlFile(corrente, { sito, kit: stato.kitCode, device: stato.deviceId, path }),
        onProgress,
      });
    let esito = await esegui();
    if (!esito.ok && esito.errori?.some((errore) => errore.code === 'autorizzazione')) {
      corrente = await rinnovaManifest({
        sito,
        stato,
        percorsoManifest: percorsi.manifest,
        fetchImpl,
        fsPromises,
      });
      esito = await esegui();
    }
    if (esito.ok) {
      registraPacchetto(stato, corrente, pacchetto);
      await scriviStato(percorsi.stato, stato, fsPromises);
    }
    esiti.push({ id: pacchetto.id, ...esito });
  }
  return { ok: esiti.every((esito) => esito.ok), pacchetti: esiti };
}

export function percorsoManifest(percorsi) {
  return join(percorsi.radice, 'manifest.json');
}
