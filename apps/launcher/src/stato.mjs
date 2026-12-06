/**
 * Stato del kit sul disco.
 *
 * <p>GIOCA è spento finché `prontoPerGiocare` non è vero: tutti i pacchetti
 * obbligatori del manifest corrente risultano verificati con la stessa versione
 * e lo stesso numero di file. Il file di stato è scritto con rename atomico:
 * un'interruzione a metà non lo lascia corrotto.</p>
 */

import { promises as fs } from 'node:fs';
import { dirname } from 'node:path';

export const STATO_VERSION = 1;

export function creaStato({ kitCode = null, deviceId = null } = {}) {
  return {
    v: STATO_VERSION,
    kitCode,
    deviceId,
    manifestVersion: null,
    packs: {},
    aggiornato: null,
  };
}

export function validaStato(dati) {
  if (!dati || dati.v !== STATO_VERSION) return false;
  if (dati.packs && typeof dati.packs !== 'object') return false;
  return true;
}

export async function leggiStato(percorso, fsPromises = fs) {
  try {
    const dati = JSON.parse(await fsPromises.readFile(percorso, 'utf8'));
    return validaStato(dati) ? dati : creaStato();
  } catch (errore) {
    if (errore.code === 'ENOENT') return creaStato();
    return creaStato();
  }
}

export async function scriviStato(percorso, stato, fsPromises = fs) {
  await fsPromises.mkdir(dirname(percorso), { recursive: true });
  const temporaneo = `${percorso}.tmp`;
  await fsPromises.writeFile(temporaneo, `${JSON.stringify(stato, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
  await fsPromises.rename(temporaneo, percorso);
  return stato;
}

export function registraPacchetto(stato, manifest, pacchetto, ora = new Date()) {
  if (stato.manifestVersion !== manifest.version) {
    stato.packs = {};
    stato.manifestVersion = manifest.version;
  }
  stato.packs[pacchetto.id] = {
    version: manifest.version,
    files: pacchetto.files.length,
    bytes: pacchetto.files.reduce((somma, file) => somma + file.bytes, 0),
    verifiedAt: ora.toISOString(),
  };
  stato.aggiornato = ora.toISOString();
  return stato;
}

export function prontoPerGiocare(stato, manifest) {
  const mancanti = [];
  for (const pacchetto of manifest?.packages ?? []) {
    if (!pacchetto.required) continue;
    const registrato = stato?.packs?.[pacchetto.id];
    if (
      !registrato ||
      registrato.version !== manifest.version ||
      registrato.files !== pacchetto.files.length
    ) {
      mancanti.push(pacchetto.id);
    }
  }
  return { ok: mancanti.length === 0, mancanti };
}

export function pacchettiDaScaricare(stato, manifest) {
  return (manifest?.packages ?? []).filter((pacchetto) => {
    if (!pacchetto.required) return false;
    const registrato = stato?.packs?.[pacchetto.id];
    return !registrato || registrato.version !== manifest.version || registrato.files !== pacchetto.files.length;
  });
}

export function dimenticaPacchetto(stato, id) {
  delete stato.packs?.[id];
  stato.aggiornato = new Date().toISOString();
  return stato;
}
