/**
 * I percorsi dentro il kit, ricavati dal manifest e non da nomi fissi.
 * Il manifest è l'unica fonte: se un file non è dichiarato, non esiste.
 */

import { promises as fs } from 'node:fs';
import { join } from 'node:path';

export function percorsoDaManifest(radice, percorso) {
  return join(radice, ...String(percorso).split('/'));
}

export function trovaFile(manifest, espressione) {
  for (const pacchetto of manifest?.packages ?? []) {
    for (const file of pacchetto.files ?? []) {
      if (espressione.test(file.path)) return file.path;
    }
  }
  return null;
}

/**
 * Il frontend sul disco è completo quando ci sono tutti i file dichiarati nel
 * manifest, anche se il contenuto è stato corretto in locale. Una copia
 * interrotta a metà (manca index.html o altri file) non va protetta: RIPARA
 * deve poterla riempire con il download verificato.
 */
export async function frontendCompleto({ manifest, cartella, fsPromises = fs } = {}) {
  const files = (manifest?.packages ?? [])
    .flatMap((pacchetto) => pacchetto.files ?? [])
    .filter((file) => String(file?.path ?? '').startsWith('core/frontend/'));
  if (files.length === 0) return false;
  for (const file of files) {
    try {
      const info = await fsPromises.stat(percorsoDaManifest(cartella, file.path));
      if (!info.isFile()) return false;
    } catch {
      return false;
    }
  }
  return true;
}

export function percorsiEsecuzione({ manifest, cartella, piattaforma = process.platform } = {}) {
  const jar = trovaFile(manifest, /^core\/server\/[^/]+\.jar$/i);
  const indice = trovaFile(manifest, /^core\/frontend\/index\.html$/i);
  const java = trovaFile(manifest, new RegExp(`^core/runtime/bin/java(?:\\.exe)?$`, 'i'));
  const cloudflared = trovaFile(manifest, /^core\/tools\/cloudflared(?:\.exe)?$/i);
  const javaAtteso = piattaforma === 'win32' ? /java\.exe$/i : /\/java$/i;
  return {
    jar: jar ? percorsoDaManifest(cartella, jar) : null,
    frontend: indice ? percorsoDaManifest(cartella, 'core/frontend') : null,
    java: java && javaAtteso.test(java) ? percorsoDaManifest(cartella, java) : java ? percorsoDaManifest(cartella, java) : null,
    cloudflared: cloudflared ? percorsoDaManifest(cartella, cloudflared) : null,
    mancanti: [
      !jar && 'core/server/*.jar',
      !indice && 'core/frontend/index.html',
      !java && 'core/runtime/bin/java',
      !cloudflared && 'core/tools/cloudflared',
    ].filter(Boolean),
  };
}
