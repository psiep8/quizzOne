/**
 * Lettura e validazione del manifest del kit.
 *
 * <p>Il manifest è la promessa che il Launcher fa all'utente: se un file non
 * c'è, ha un hash diverso o un percorso strano, il kit non è pronto. Qui non
 * si scarica niente: si decide solo se il documento è credibile.</p>
 */

export const SCHEMA = 1;

export function percorsoSicuro(percorso) {
  const pulito = String(percorso ?? '');
  if (!pulito || pulito.length > 512) return false;
  if (pulito.startsWith('/') || pulito.includes('\\') || pulito.includes('//')) return false;
  if (pulito.split('/').some((parte) => parte === '..' || parte === '.' || parte === '')) return false;
  return /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(pulito);
}

export function validaManifest(manifest) {
  const problemi = [];
  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, problemi: ['manifest assente o non leggibile'] };
  }
  if (manifest.schema !== SCHEMA) problemi.push(`schema ${manifest.schema ?? 'assente'}, atteso ${SCHEMA}`);
  if (!/^\d+\.\d+\.\d+$/.test(String(manifest.version ?? ''))) {
    problemi.push(`versione non semver: ${manifest.version ?? 'assente'}`);
  }
  if (!Array.isArray(manifest.packages) || manifest.packages.length === 0) {
    problemi.push('nessun pacchetto');
    return { ok: false, problemi };
  }

  const percorsi = new Set();
  let totale = 0;
  for (const pacchetto of manifest.packages) {
    if (!pacchetto || typeof pacchetto !== 'object') {
      problemi.push('pacchetto non valido');
      continue;
    }
    if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(String(pacchetto.id ?? ''))) {
      problemi.push(`id pacchetto non valido: ${pacchetto.id}`);
    }
    if (typeof pacchetto.required !== 'boolean') problemi.push(`pacchetto ${pacchetto.id}: required non booleano`);
    if (!Array.isArray(pacchetto.files) || pacchetto.files.length === 0) {
      problemi.push(`pacchetto ${pacchetto.id}: nessun file`);
      continue;
    }
    let somma = 0;
    for (const file of pacchetto.files) {
      if (!file || typeof file !== 'object') {
        problemi.push(`pacchetto ${pacchetto.id}: file non valido`);
        continue;
      }
      if (!percorsoSicuro(file.path)) {
        problemi.push(`percorso non sicuro: ${file.path}`);
        continue;
      }
      if (percorsi.has(file.path)) problemi.push(`percorso ripetuto: ${file.path}`);
      percorsi.add(file.path);
      if (!Number.isInteger(file.bytes) || file.bytes < 0) {
        problemi.push(`${file.path}: bytes non interi`);
      } else {
        somma += file.bytes;
      }
      if (!/^[a-f0-9]{64}$/i.test(String(file.sha256 ?? ''))) {
        problemi.push(`${file.path}: sha256 non valido`);
      }
    }
    if (Number.isInteger(pacchetto.bytes) && pacchetto.bytes !== somma) {
      problemi.push(`pacchetto ${pacchetto.id}: bytes ${pacchetto.bytes} invece di ${somma}`);
    }
    totale += somma;
  }

  if (Number.isInteger(manifest.totalBytes) && manifest.totalBytes !== totale) {
    problemi.push(`totalBytes ${manifest.totalBytes} invece di ${totale}`);
  }
  if (!manifest.download || !manifest.download.base || !manifest.download.e || !manifest.download.s) {
    problemi.push('manca la firma dei download');
  }

  return { ok: problemi.length === 0, problemi };
}

export function pacchettiRichiesti(manifest) {
  return (manifest?.packages ?? []).filter((pacchetto) => pacchetto.required);
}

export function byteRichiesti(manifest) {
  return pacchettiRichiesti(manifest).reduce((somma, pacchetto) => {
    return somma + (pacchetto.files ?? []).reduce((parziale, file) => parziale + file.bytes, 0);
  }, 0);
}

export function fileTotali(manifest) {
  return (manifest?.packages ?? []).reduce((somma, pacchetto) => somma + (pacchetto.files?.length ?? 0), 0);
}

/**
 * URL firmato di un file. La firma è valida per tutti i file del pacchetto
 * finché non scade; il Launcher la rinnova prima di ogni pacchetto.
 */
export function urlFile(manifest, { sito, kit, device, path }) {
  const base = new URL(manifest.download.base, sito.endsWith('/') ? sito : `${sito}/`);
  base.searchParams.set('kit', kit);
  base.searchParams.set('device', device);
  base.searchParams.set('path', path);
  base.searchParams.set('e', String(manifest.download.e));
  base.searchParams.set('s', manifest.download.s);
  // La release è immutabile: il link resta valido anche dopo uno switch del
  // manifest corrente. I manifest vecchi senza release usano il fallback.
  if (manifest.download.release) base.searchParams.set('release', manifest.download.release);
  return base.toString();
}
