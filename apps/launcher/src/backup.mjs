/**
 * Backup alla chiusura.
 *
 * <p>Non è un archivio del mondo: salva lo stato del kit, il manifest, la
 * configurazione, il database H2 e i media generati. I backup vecchi si
 * ruotano, altrimenti dopo un anno la cartella pesa più del gioco.</p>
 */

import { promises as fs } from 'node:fs';
import { join } from 'node:path';

export const VOCI_BACKUP = ['stato.json', 'manifest.json', 'config.json', 'server/data', 'media'];

function marca(ora) {
  return ora.toISOString().replace(/[:.]/g, '-');
}

export async function creaBackup({
  origine,
  destinazione,
  voci = VOCI_BACKUP,
  ora = new Date(),
  fsPromises = fs,
  tieni = 5,
} = {}) {
  const cartella = join(destinazione, `backup-${marca(ora)}`);
  await fsPromises.mkdir(cartella, { recursive: true });
  const copiati = [];
  const mancanti = [];
  for (const voce of voci) {
    const da = join(origine, voce);
    const a = join(cartella, voce);
    try {
      await fsPromises.cp(da, a, { recursive: true, errorOnExist: false });
      copiati.push(voce);
    } catch (errore) {
      if (errore.code === 'ENOENT') mancanti.push(voce);
      else throw errore;
    }
  }
  copiati.sort();
  if (Number.isInteger(tieni) && tieni > 0) await ruotaBackup(destinazione, tieni, fsPromises);
  return { cartella, copiati, mancanti };
}

export async function ruotaBackup(destinazione, tieni = 5, fsPromises = fs) {
  let voci = [];
  try {
    voci = await fsPromises.readdir(destinazione, { withFileTypes: true });
  } catch {
    return [];
  }
  const backup = voci
    .filter((voce) => voce.isDirectory() && voce.name.startsWith('backup-'))
    .map((voce) => voce.name)
    .sort();
  const daTogliere = backup.slice(0, Math.max(0, backup.length - tieni));
  for (const nome of daTogliere) {
    await fsPromises.rm(join(destinazione, nome), { recursive: true, force: true });
  }
  return daTogliere;
}
