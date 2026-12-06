#!/usr/bin/env node
/**
 * CLI del Launcher: le stesse operazioni del guscio, senza Electron.
 * Serve per il PC senza display, per la diagnostica e per i test manuali.
 */

import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { creaBackup } from './src/backup.mjs';
import { validaManifest } from './src/catalogo.mjs';
import { cartellaDati, leggiConfigurazione, percorsi } from './src/config.mjs';
import { leggiCodaLog, raccogliDiagnostica, salvaDiagnostica } from './src/diagnostica.mjs';
import { preflight } from './src/preflight.mjs';
import { apriSessione, riparaTutto, scaricaTutto } from './src/sessione.mjs';
import { leggiStato, scriviStato } from './src/stato.mjs';

const VERSIONE = '4.0.0';
const argomenti = process.argv.slice(2);
const comando = argomenti[0] ?? 'aiuto';
const valore = (nome) => {
  const indice = argomenti.indexOf(nome);
  return indice >= 0 ? argomenti[indice + 1] : null;
};
const flag = (nome) => argomenti.includes(nome);

function aiuto() {
  console.log(`quizzOne — Launcher ${VERSIONE}

Uso:
  node cli.mjs attiva <CODICE> [--sito URL]
  node cli.mjs scarica
  node cli.mjs ripara
  node cli.mjs preflight [--audio] [--tunnel HOST]
  node cli.mjs diagnostica
  node cli.mjs backup
  node cli.mjs aiuto

Il codice kit è quello ricevuto per e-mail. La CLI non stampa mai token,
firme o segreti. Per la serata si usa il guscio Electron: node cli.mjs non
apre la TV.`);
}

async function percorsoManifest() {
  const p = percorsi(cartellaDati());
  try {
    const manifest = JSON.parse(await fs.readFile(p.manifest, 'utf8'));
    const valido = validaManifest(manifest);
    return valido.ok ? { p, manifest } : { p, manifest: null, problemi: valido.problemi };
  } catch {
    return { p, manifest: null, problemi: ['manifest assente'] };
  }
}

async function main() {
  if (comando === 'aiuto' || comando === '--help' || comando === '-h') {
    aiuto();
    return;
  }
  if (comando === 'versione' || comando === '--version') {
    console.log(VERSIONE);
    return;
  }

  const p = percorsi(cartellaDati());
  const config = await leggiConfigurazione(p.config);
  const sito = valore('--sito') || config.sito;

  if (comando === 'attiva') {
    const codice = argomenti[1];
    if (!codice) throw new Error('Uso: node cli.mjs attiva <CODICE>');
    const esito = await apriSessione({
      sito,
      kitCode: codice,
      percorsoStato: p.stato,
      percorsoManifest: p.manifest,
      stato: await leggiStato(p.stato),
    });
    console.log(
      `Kit ${esito.stato.kitCode} · manifest ${esito.manifest.version} · ` +
        `${esito.manifest.packages.length} pacchetti · ${esito.manifest.totalBytes} byte`,
    );
    return;
  }

  const { manifest, problemi } = await percorsoManifest();
  if (!manifest) {
    throw new Error(`Manifest non disponibile (${problemi.join('; ')}): esegui prima "attiva".`);
  }
  const stato = await leggiStato(p.stato);
  if (!stato.kitCode) throw new Error('Kit non attivo: esegui prima "attiva <CODICE>".');

  if (comando === 'scarica') {
    let ultimo = -1;
    const esito = await scaricaTutto({
      sito,
      percorsi: p,
      stato,
      manifest,
      onProgress: (dato) => {
        const percento = dato.totali ? Math.floor((dato.ricevuti / dato.totali) * 100) : 0;
        if (percento >= ultimo + 10 || percento === 100) {
          ultimo = percento;
          console.log(`${percento}% ${dato.file}`);
        }
      },
    });
    for (const pacchetto of esito.pacchetti) {
      console.log(`${pacchetto.ok ? 'OK' : 'KO'} ${pacchetto.id}: ${pacchetto.file} file, ${pacchetto.bytes} byte`);
    }
    if (!esito.ok) process.exitCode = 1;
    return;
  }

  if (comando === 'ripara') {
    const esito = await riparaTutto({ sito, percorsi: p, stato, manifest });
    for (const pacchetto of esito.pacchetti) {
      console.log(`${pacchetto.ok ? 'OK' : 'KO'} ${pacchetto.id}: riparati ${pacchetto.riparati ?? 0}`);
    }
    if (!esito.ok) process.exitCode = 1;
    return;
  }

  if (comando === 'preflight') {
    if (flag('--audio')) {
      stato.conferme = { ...(stato.conferme ?? {}), audio: true };
      await scriviStato(p.stato, stato);
    }
    const esito = await preflight({
      manifest,
      stato,
      cartella: p.radice,
      porta: config.porta,
      sito,
      conferme: { audio: Boolean(stato.conferme?.audio), schermi: 1, tunnel: valore('--tunnel') || null },
    });
    for (const check of esito.checks) {
      console.log(`[${check.stato.toUpperCase()}] ${check.titolo}: ${check.dettaglio}`);
    }
    console.log(esito.pronto ? 'PRONTO' : `SPENTO: ${esito.bloccanti.map((c) => c.titolo).join(', ')}`);
    if (!esito.pronto) process.exitCode = 1;
    return;
  }

  if (comando === 'diagnostica') {
    const dati = await raccogliDiagnostica({
      versione: VERSIONE,
      stato,
      manifest,
      spazio: { libero: null, cartella: p.radice },
      salute: { ok: false, dettaglio: 'server non avviato dalla CLI' },
      relay: null,
      log: await leggiCodaLog(join(p.log, 'server.log'), 80),
    });
    const file = await salvaDiagnostica({ percorso: p.diagnostica, dati });
    console.log(`Diagnostica: ${file.json}`);
    console.log(`Diagnostica: ${file.txt}`);
    return;
  }

  if (comando === 'backup') {
    const esito = await creaBackup({ origine: p.radice, destinazione: p.backup });
    console.log(`Backup: ${esito.cartella}`);
    if (esito.copiati?.length) console.log(`Copiati: ${esito.copiati.join(', ')}`);
    return;
  }

  aiuto();
  process.exitCode = 1;
}

main().catch((errore) => {
  console.error(String(errore.message || errore).replace(/([?&](?:token|s|secret)=)[^&\s]+/gi, '$1[omesso]'));
  process.exitCode = 1;
});
