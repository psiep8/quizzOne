import { execFileSync } from 'node:child_process';
import { statfsSync } from 'node:fs';
import { freemem, tmpdir } from 'node:os';

/** Con meno spazio la suite può fallire a metà con ENOSPC. */
const MIN_FREE_GB = (() => {
  const configured = Number(process.env.E2E_MIN_FREE_GB);
  return Number.isFinite(configured) && configured > 0 ? configured : 3;
})();

/** Un Chromium con 20 contesti non deve far entrare la macchina in swap. */
const MIN_FREE_RAM_GB = (() => {
  const configured = Number(process.env.E2E_MIN_FREE_RAM_GB);
  return Number.isFinite(configured) && configured > 0 ? configured : 2;
})();

function availableBytes(path: string): number | null {
  try {
    const stats = statfsSync(path);
    const bytes = Number(stats.bavail) * Number(stats.bsize);
    if (Number.isFinite(bytes) && bytes > 0) return bytes;
  } catch {
    // fs.statfs non è disponibile ovunque: si prova con df.
  }
  try {
    const output = execFileSync('df', ['-Pk', path], { encoding: 'utf8' });
    const line = output.trim().split(/\r?\n/).pop() ?? '';
    const kb = Number(line.trim().split(/\s+/)[3]);
    if (Number.isFinite(kb) && kb > 0) return kb * 1024;
  } catch {
    // Misura non disponibile: non si blocca la suite per questo.
  }
  return null;
}

function gb(bytes: number): string {
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

/**
 * Un disco pieno non deve sembrare un browser chiuso: Playwright riporta
 * l'ENOSPC della traccia come "Target page, context or browser has been
 * closed". Il controllo parte dal caricamento della config, prima dei
 * webServer, e dice subito quanto spazio manca e su quale percorso.
 */
export function checkFreeRam(): void {
  const free = freemem() / 1024 ** 3;
  if (free < MIN_FREE_RAM_GB) {
    throw new Error(
      `[E2E] RAM libera insufficiente: ${free.toFixed(1)} GB, minimo ${MIN_FREE_RAM_GB} GB. `
      + 'Chiudi browser o processi di build e rilancia. Un test con 20 telefoni '
      + 'in queste condizioni va in swap e sembra un timeout dell\'app.',
    );
  }
  console.log(`[E2E] RAM libera: ${free.toFixed(1)} GB (minimo ${MIN_FREE_RAM_GB} GB).`);
}

export function checkFreeDiskSpace(): void {
  for (const path of [process.cwd(), tmpdir()]) {
    const free = availableBytes(path);
    if (free == null) {
      console.warn(`[E2E] Spazio libero non misurabile su ${path}: controllo saltato.`);
      continue;
    }
    if (free < MIN_FREE_GB * 1024 ** 3) {
      throw new Error(
        `[E2E] Spazio libero insufficiente su ${path}: ${gb(free)} disponibili, `
        + `minimo ${MIN_FREE_GB} GB. Playwright scrive trace e cache: libera spazio e rilancia. `
        + 'Senza spazio un errore di scrittura viene riportato come "browser closed".',
      );
    }
    console.log(`[E2E] Spazio libero su ${path}: ${gb(free)} (minimo ${MIN_FREE_GB} GB).`);
  }
}
