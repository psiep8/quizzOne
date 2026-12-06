/**
 * I percorsi dentro il kit, ricavati dal manifest e non da nomi fissi.
 * Il manifest è l'unica fonte: se un file non è dichiarato, non esiste.
 */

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
