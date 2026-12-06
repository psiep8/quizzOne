/**
 * Diagnostica condivisibile.
 *
 * <p>Serve a capire un guasto senza chiedere all'utente di cercare nei log.
 * Regola: token, firme, segreti ed e-mail non escono mai, nemmeno dentro un
 * URL o una riga di log.</p>
 */

import { promises as fs } from 'node:fs';
import { dirname } from 'node:path';

const CHIAVE_RISERVATA = /(token|secret|segreto|firma|signature|authorization|password|email|kitcode|^s$)/i;
const OMESSO = '[omesso]';

export function redigi(valore, chiave = '') {
  if (Array.isArray(valore)) return valore.map((voce) => redigi(voce));
  if (valore && typeof valore === 'object') {
    const fuori = {};
    for (const [nome, contenuto] of Object.entries(valore)) {
      fuori[nome] = CHIAVE_RISERVATA.test(nome) ? OMESSO : redigi(contenuto, nome);
    }
    return fuori;
  }
  if (typeof valore === 'string') {
    let testo = valore
      .replace(/([?&](?:token|s|e|secret|signature)=)[^&\s]+/gi, `$1${OMESSO}`)
      .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, `$1${OMESSO}`)
      .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, OMESSO);
    if (CHIAVE_RISERVATA.test(chiave)) return OMESSO;
    return testo;
  }
  return valore;
}

export async function leggiCodaLog(percorso, righe = 200, fsPromises = fs) {
  try {
    const testo = await fsPromises.readFile(percorso, 'utf8');
    return testo.split(/\r?\n/).slice(-righe).join('\n');
  } catch {
    return '';
  }
}

export async function raccogliDiagnostica({
  versione = '4.0.0',
  piattaforma = process.platform,
  versioneNode = process.version,
  stato,
  manifest,
  spazio,
  salute,
  relay,
  log,
  ora = new Date(),
} = {}) {
  const dati = {
    generato: ora.toISOString(),
    versione,
    piattaforma,
    versioneNode,
    stato: redigi(stato ?? {}),
    manifest: manifest
      ? {
          versione: manifest.version,
          pacchetti: (manifest.packages ?? []).map((p) => ({
            id: p.id,
            richiesto: Boolean(p.required),
            file: p.files?.length ?? 0,
            bytes: p.bytes ?? 0,
          })),
        }
      : null,
    spazio: spazio ?? null,
    salute: salute ?? null,
    relay: relay ?? null,
    log: redigi(String(log ?? '')),
  };
  return redigi(dati);
}

export function testoDiagnostica(dati) {
  return [
    `quizzOne — diagnostica ${dati.generato}`,
    `versione ${dati.versione} · ${dati.piattaforma} · Node ${dati.versioneNode}`,
    '',
    `Stato: kit ${dati.stato?.kitCode ?? '—'} · manifest ${dati.stato?.manifestVersion ?? '—'}`,
    `Pacchetti verificati: ${Object.keys(dati.stato?.packs ?? {}).length}`,
    `Spazio: ${dati.spazio?.libero ?? 'non misurato'}`,
    `Salute: ${dati.salute?.ok ? 'ok' : dati.salute?.dettaglio ?? 'non misurata'}`,
    `Tunnel: ${dati.relay?.url ?? 'spento'}`,
    '',
    'Ultime righe di log:',
    dati.log || '(nessuna)',
    '',
  ].join('\n');
}

export async function salvaDiagnostica({ percorso, dati, fsPromises = fs }) {
  await fsPromises.mkdir(dirname(percorso), { recursive: true });
  await fsPromises.writeFile(`${percorso}.json`, `${JSON.stringify(dati, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
  await fsPromises.writeFile(percorso.replace(/\.json$/, '.txt'), testoDiagnostica(dati), {
    encoding: 'utf8',
    mode: 0o600,
  });
  return { json: `${percorso}.json`, txt: percorso.replace(/\.json$/, '.txt') };
}
