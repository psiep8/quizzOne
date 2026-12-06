/**
 * ZIP minimale, deterministico, senza dipendenze.
 *
 * <p>Il kit deve nascere uguale su Windows, macOS e Linux: `zip` non c'è
 * ovunque, `tar -a` cambia formato da una macchina all'altra e le librerie npm
 * aggiungerebbero un pacchetto solo per creare un archivio. Qui bastano ZIP
 * classici (niente ZIP64: il core sta sotto i 4 GB) con data fissa, nomi UTF-8
 * e permessi POSIX nel campo esterno, così il runtime Java resta eseguibile
 * anche quando il Launcher estrae l'archivio su Linux o macOS.</p>
 *
 * <p>Uso interno di `scripts/kit/pacchetto.mjs`; i test lo leggono con
 * `elencoZip` e `estraiVoce`.</p>
 */

import { deflateRawSync, inflateRawSync } from 'node:zlib';

const FIRMA_LOCALE = 0x04034b50;
const FIRMA_CENTRALE = 0x02014b50;
const FIRMA_FINE = 0x06054b50;
const VERSIONE = 20;
const FLAG_UTF8 = 0x0800;

const TABELLA_CRC = (() => {
  const tabella = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabella[n] = c >>> 0;
  }
  return tabella;
})();

export function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) crc = TABELLA_CRC[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Percorso interno allo zip: sempre barra in avanti, mai assoluto o con `..`. */
export function percorsoZip(nome) {
  const grezzo = String(nome).replaceAll('\\', '/');
  if (grezzo.startsWith('/') || /^[A-Za-z]:\//.test(grezzo)) {
    throw new Error(`Percorso non valido per lo zip: ${nome}`);
  }
  const pulito = grezzo.replace(/^\.\//, '');
  if (!pulito || pulito.split('/').some((parte) => parte === '..' || parte === '')) {
    throw new Error(`Percorso non valido per lo zip: ${nome}`);
  }
  return pulito;
}

/**
 * Costruisce un archivio ZIP.
 *
 * @param {{nome: string, dati: Buffer|string, modo?: number}[]} voci
 * @param {{data?: Date}} [opzioni] la data è fissa per scelta: due build con gli
 *   stessi byte producono lo stesso archivio.
 * @returns {Buffer}
 */
export function creaZip(voci, opzioni = {}) {
  const data = opzioni.data ?? new Date(1980, 0, 1, 0, 0, 0);
  const ora = Math.floor(data.getHours() / 2) * 2048 + data.getMinutes() * 32 + Math.floor(data.getSeconds() / 2);
  const giorno = ((data.getFullYear() - 1980) << 9) | ((data.getMonth() + 1) << 5) | data.getDate();

  const locali = [];
  const centrali = [];
  let offset = 0;

  for (const voce of voci) {
    const nome = Buffer.from(percorsoZip(voce.nome), 'utf8');
    const dati = Buffer.isBuffer(voce.dati) ? voce.dati : Buffer.from(String(voce.dati), 'utf8');
    if (dati.length > 0xfffffffe) {
      throw new Error(`File troppo grande per lo ZIP classico: ${voce.nome}`);
    }
    const compresso = deflateRawSync(dati, { level: 6 });
    const usaCompressione = compresso.length < dati.length;
    const corpo = usaCompressione ? compresso : dati;
    const crc = crc32(dati);
    const modo = voce.modo ?? 0o644;

    const locale = Buffer.alloc(30);
    locale.writeUInt32LE(FIRMA_LOCALE, 0);
    locale.writeUInt16LE(VERSIONE, 4);
    locale.writeUInt16LE(FLAG_UTF8, 6);
    locale.writeUInt16LE(usaCompressione ? 8 : 0, 8);
    locale.writeUInt16LE(ora, 10);
    locale.writeUInt16LE(giorno, 12);
    locale.writeUInt32LE(crc, 14);
    locale.writeUInt32LE(corpo.length, 18);
    locale.writeUInt32LE(dati.length, 22);
    locale.writeUInt16LE(nome.length, 26);
    locale.writeUInt16LE(0, 28);

    locali.push(locale, nome, corpo);

    const centrale = Buffer.alloc(46);
    centrale.writeUInt32LE(FIRMA_CENTRALE, 0);
    centrale.writeUInt16LE((3 << 8) | VERSIONE, 4); // UNIX, così i permessi contano
    centrale.writeUInt16LE(VERSIONE, 6);
    centrale.writeUInt16LE(FLAG_UTF8, 8);
    centrale.writeUInt16LE(usaCompressione ? 8 : 0, 10);
    centrale.writeUInt16LE(ora, 12);
    centrale.writeUInt16LE(giorno, 14);
    centrale.writeUInt32LE(crc, 16);
    centrale.writeUInt32LE(corpo.length, 20);
    centrale.writeUInt32LE(dati.length, 24);
    centrale.writeUInt16LE(nome.length, 28);
    centrale.writeUInt16LE(0, 30);
    centrale.writeUInt16LE(0, 32);
    centrale.writeUInt16LE(0, 34);
    centrale.writeUInt16LE(0, 36);
    centrale.writeUInt32LE(((modo & 0xffff) << 16) >>> 0, 38);
    centrale.writeUInt32LE(offset, 42);
    centrali.push(centrale, nome);

    offset += locale.length + nome.length + corpo.length;
  }

  const dimensioneCentrali = centrali.reduce((somma, parte) => somma + parte.length, 0);
  const fine = Buffer.alloc(22);
  fine.writeUInt32LE(FIRMA_FINE, 0);
  fine.writeUInt16LE(0, 4);
  fine.writeUInt16LE(0, 6);
  fine.writeUInt16LE(voci.length, 8);
  fine.writeUInt16LE(voci.length, 10);
  fine.writeUInt32LE(dimensioneCentrali, 12);
  fine.writeUInt32LE(offset, 16);
  fine.writeUInt16LE(0, 20);

  return Buffer.concat([...locali, ...centrali, fine]);
}

/** Elenco delle voci, senza i dati: serve ai test e alla diagnostica. */
export function elencoZip(buffer) {
  const fine = trovaFine(buffer);
  const quante = buffer.readUInt16LE(fine + 10);
  let cursore = buffer.readUInt32LE(fine + 16);
  const voci = [];

  for (let i = 0; i < quante; i++) {
    if (buffer.readUInt32LE(cursore) !== FIRMA_CENTRALE) throw new Error('ZIP corrotto: directory centrale non valida');
    const metodo = buffer.readUInt16LE(cursore + 10);
    const crc = buffer.readUInt32LE(cursore + 16);
    const compresso = buffer.readUInt32LE(cursore + 20);
    const originale = buffer.readUInt32LE(cursore + 24);
    const lunghezzaNome = buffer.readUInt16LE(cursore + 28);
    const lunghezzaExtra = buffer.readUInt16LE(cursore + 30);
    const lunghezzaCommento = buffer.readUInt16LE(cursore + 32);
    const esterni = buffer.readUInt32LE(cursore + 38);
    const locale = buffer.readUInt32LE(cursore + 42);
    const nome = buffer.subarray(cursore + 46, cursore + 46 + lunghezzaNome).toString('utf8');
    voci.push({
      nome,
      metodo,
      crc32: crc,
      compresso,
      bytes: originale,
      modo: (esterni >>> 16) & 0o7777,
      offset: locale,
    });
    cursore += 46 + lunghezzaNome + lunghezzaExtra + lunghezzaCommento;
  }
  return voci;
}

/** Contenuto di una voce (solo per archivi di prova: carica in memoria). */
export function estraiVoce(buffer, nome) {
  const voce = elencoZip(buffer).find((candidata) => candidata.nome === nome);
  if (!voce) throw new Error(`Voce assente nello ZIP: ${nome}`);
  const cursore = voce.offset;
  if (buffer.readUInt32LE(cursore) !== FIRMA_LOCALE) throw new Error('ZIP corrotto: intestazione locale non valida');
  const lunghezzaNome = buffer.readUInt16LE(cursore + 26);
  const lunghezzaExtra = buffer.readUInt16LE(cursore + 28);
  const inizio = cursore + 30 + lunghezzaNome + lunghezzaExtra;
  const dati = buffer.subarray(inizio, inizio + voce.compresso);
  if (voce.metodo === 0) return Buffer.from(dati);
  if (voce.metodo === 8) return inflateRawSync(dati);
  throw new Error(`Metodo ZIP non supportato: ${voce.metodo}`);
}

function trovaFine(buffer) {
  const minimo = Math.max(0, buffer.length - 22 - 0xffff);
  for (let i = buffer.length - 22; i >= minimo; i--) {
    if (buffer.readUInt32LE(i) === FIRMA_FINE) return i;
  }
  throw new Error('ZIP corrotto: fine archivio non trovata');
}
