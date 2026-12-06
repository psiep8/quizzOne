// Attesa di quiete prima delle misure di frame.
//
// La fase `@frame` misura il budget di 50 ms: vale solo se la macchina sta
// disegnando quella scena e nient'altro. Dopo una corsa lunga restano in
// chiusura backend, server statici e Chromium (e la CPU resta calda), quindi
// prima di misurare si aspetta che non ci siano processi E2E vivi e che la CPU
// sia sotto il 25% per due campioni di fila. Il timeout non blocca la suite:
// se la macchina non si ferma, lo si scrive nel log e si misura lo stesso.
import { readFileSync, readdirSync } from 'node:fs';
import { freemem, loadavg } from 'node:os';

export const LIMITI = Object.freeze({
  cpuBusy: 25,
  ramGb: 2,
  campioni: 2,
  timeoutMs: 120_000,
});

/** `/proc/loadavg`: carico a 1, 5 e 15 minuti. */
export function parseLoadavg(testo) {
  const [uno, cinque, quindici] = String(testo).trim().split(/\s+/).map(Number);
  return { uno, cinque, quindici };
}

/** Prima riga `cpu` di `/proc/stat`: idle (idle + iowait) e totale. */
export function parseCpuStat(testo) {
  const riga = String(testo).split('\n').find((linea) => linea.startsWith('cpu '));
  if (!riga) return null;
  const valori = riga.trim().split(/\s+/).slice(1).map(Number);
  const idle = (valori[3] ?? 0) + (valori[4] ?? 0);
  const totale = valori.reduce((somma, valore) => somma + (Number.isFinite(valore) ? valore : 0), 0);
  return { idle, totale };
}

/** Percentuale di CPU occupata fra due letture di `/proc/stat`. */
export function percentualeOccupata(prima, dopo) {
  if (!prima || !dopo) return 0;
  const totale = dopo.totale - prima.totale;
  const idle = dopo.idle - prima.idle;
  if (!(totale > 0)) return 0;
  return Math.max(0, Math.min(100, 100 * (1 - idle / totale)));
}

const PROCESSI_E2E = /scripts[\\/]e2e[\\/](?:backend|static-server)\.mjs|chrome-headless-shell/;

/** Le righe di comando che appartengono ancora al banco di prova E2E. */
export function processiE2E(cmdlines) {
  return cmdlines.filter((cmd) => PROCESSI_E2E.test(cmd));
}

function leggiCmdlines() {
  if (process.platform !== 'linux') return [];
  let voci;
  try {
    voci = readdirSync('/proc');
  } catch {
    return [];
  }
  const out = [];
  for (const voce of voci) {
    if (!/^\d+$/.test(voce) || Number(voce) === process.pid) continue;
    try {
      const cmd = readFileSync(`/proc/${voce}/cmdline`, 'utf8').replace(/\0/g, ' ').trim();
      if (cmd) out.push(cmd);
    } catch {
      // Il processo è uscito mentre lo si leggeva: non conta.
    }
  }
  return out;
}

/** Fotografia della macchina: CPU, carico, RAM libera, processi E2E vivi. */
export function istantaneaSistema() {
  let load = { uno: loadavg()[0], cinque: loadavg()[1], quindici: loadavg()[2] };
  let cpu = null;
  try {
    load = parseLoadavg(readFileSync('/proc/loadavg', 'utf8'));
  } catch {
    // Windows o /proc assente: resta os.loadavg().
  }
  try {
    cpu = parseCpuStat(readFileSync('/proc/stat', 'utf8'));
  } catch {
    // Senza /proc/stat si decide su RAM e processi.
  }
  return {
    cpu,
    load,
    ramGb: freemem() / 1024 ** 3,
    processi: processiE2E(leggiCmdlines()).length,
  };
}

/** Decide se la macchina è abbastanza ferma per una misura di frame. */
export function decidiQuiete({ busy, ramGb, processi }) {
  if (processi > 0) return { quieta: false, motivo: `${processi} processi E2E ancora vivi` };
  if (!(ramGb >= LIMITI.ramGb)) return { quieta: false, motivo: `RAM libera ${ramGb.toFixed(1)} GB` };
  if (busy > LIMITI.cpuBusy) return { quieta: false, motivo: `CPU occupata ${Math.round(busy)}%` };
  return { quieta: true, motivo: 'macchina ferma' };
}

/**
 * Aspetta che la macchina sia ferma. Ritorna `{ quieta, attesaMs, ... }`:
 * `quieta: false` significa timeout, non errore; il chiamante decide se
 * misurare lo stesso (la suite lo fa, scrivendolo nel log).
 */
export async function attendiQuiete({
  misura = istantaneaSistema,
  dormi = (ms) => new Promise((ok) => setTimeout(ok, ms)),
  ora = () => Date.now(),
  timeoutMs = LIMITI.timeoutMs,
  campioneMs = 400,
  intervalloMs = 1000,
  log = (riga) => console.log(riga),
} = {}) {
  const inizio = ora();
  let quieti = 0;
  let ultimo = null;
  let ultimoMotivo = '';

  for (;;) {
    const prima = misura();
    await dormi(campioneMs);
    const dopo = misura();
    const busy = percentualeOccupata(prima.cpu, dopo.cpu);
    ultimo = { busy, ramGb: dopo.ramGb, processi: dopo.processi, load: dopo.load };
    const esito = decidiQuiete(ultimo);

    if (esito.quieta) {
      quieti += 1;
      if (quieti >= LIMITI.campioni) {
        const attesaMs = ora() - inizio;
        log(
          `[E2E] macchina ferma dopo ${(attesaMs / 1000).toFixed(1)} s `
          + `(CPU ${Math.round(busy)}%, RAM ${ultimo.ramGb.toFixed(1)} GB, `
          + `load ${ultimo.load.uno.toFixed(2)})`,
        );
        return { quieta: true, attesaMs, ...ultimo };
      }
    } else {
      quieti = 0;
      if (esito.motivo !== ultimoMotivo) {
        log(`[E2E] attesa quiete: ${esito.motivo}`);
        ultimoMotivo = esito.motivo;
      }
    }

    if (ora() - inizio >= timeoutMs) {
      const attesaMs = ora() - inizio;
      log(
        `[E2E] macchina non ferma dopo ${(attesaMs / 1000).toFixed(1)} s `
        + `(${esito.motivo}): misuro lo stesso`,
      );
      return { quieta: false, attesaMs, motivo: esito.motivo, ...ultimo };
    }
    await dormi(intervalloMs);
  }
}
