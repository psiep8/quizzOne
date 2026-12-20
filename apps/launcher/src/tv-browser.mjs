/**
 * PP-08 — La TV del Launcher è una finestra browser in modalità app.
 *
 * <p>Chrome/Edge accettano i flag che tolgono l'occlusion tracking, il
 * backgrounding dei renderer e il throttling dei timer, e concedono l'autoplay
 * senza gesto. Firefox non accetta questi flag: non viene scelto.</p>
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, join, posix, win32 } from 'node:path';

export const TV_BROWSER_FLAGS = [
  '--autoplay-policy=no-user-gesture-required',
  '--disable-features=CalculateNativeWinOcclusion',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  '--disable-background-timer-throttling',
];

export function profiloTv(cartella) {
  return join(cartella, 'tv-profile');
}

export function argomentiTv({ url, profilo, schermo } = {}) {
  const args = [`--app=${url}`, `--user-data-dir=${profilo}`, ...TV_BROWSER_FLAGS];
  if (schermo) {
    args.push(
      `--window-position=${Math.round(Number(schermo.x) || 0)},${Math.round(Number(schermo.y) || 0)}`,
      `--window-size=${Math.round(Number(schermo.width) || 0)},${Math.round(Number(schermo.height) || 0)}`,
      '--start-fullscreen',
    );
  }
  return args;
}

function nomeBrowser(percorso) {
  const nome = basename(String(percorso)).toLowerCase();
  if (nome.includes('msedge') || nome.includes('edge')) return 'Edge';
  if (nome.includes('chromium')) return 'Chromium';
  if (nome.includes('chrome')) return 'Chrome';
  return basename(String(percorso));
}

function compatibile(percorso) {
  return !/firefox/i.test(String(percorso));
}

export function trovaBrowserTv({
  piattaforma = process.platform,
  env = process.env,
  esiste = existsSync,
} = {}) {
  const esplicito = env.QUIZZONE_BROWSER_TV;
  if (esplicito) {
    if (!compatibile(esplicito) || !esiste(esplicito)) return null;
    return { percorso: esplicito, nome: nomeBrowser(esplicito) };
  }

  const candidati = [];
  if (piattaforma === 'win32') {
    const pf = env.PROGRAMFILES || env.ProgramFiles || 'C:\\Program Files';
    const pf86 = env['PROGRAMFILES(X86)'] || env.ProgramFilesX86 || 'C:\\Program Files (x86)';
    const locale = env.LOCALAPPDATA || env.LocalAppData || '';
    const joinWin = win32.join;
    candidati.push(
      joinWin(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      joinWin(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      ...(locale ? [joinWin(locale, 'Google', 'Chrome', 'Application', 'chrome.exe')] : []),
      joinWin(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      joinWin(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      ...(locale ? [joinWin(locale, 'Microsoft', 'Edge', 'Application', 'msedge.exe')] : []),
    );
  } else if (piattaforma === 'darwin') {
    candidati.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    );
  } else {
    const pathDirs = String(env.PATH || env.Path || '')
      .split(':')
      .filter(Boolean);
    const nomi = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable'];
    for (const dir of pathDirs) {
      for (const nome of nomi) candidati.push(posix.join(dir, nome));
    }
  }

  for (const percorso of candidati) {
    if (compatibile(percorso) && esiste(percorso)) {
      return { percorso, nome: nomeBrowser(percorso) };
    }
  }
  return null;
}

export function apriBrowserTv({
  url,
  cartella,
  schermo,
  piattaforma = process.platform,
  env = process.env,
  esiste = existsSync,
  spawnImpl = spawn,
} = {}) {
  const browser = trovaBrowserTv({ piattaforma, env, esiste });
  if (!browser) {
    return {
      ok: false,
      motivo: 'Nessun browser Chrome o Edge trovato (Firefox non supporta i flag TV).',
    };
  }
  const profilo = profiloTv(cartella);
  const args = argomentiTv({ url, profilo, schermo });
  const figlio = spawnImpl(browser.percorso, args, { detached: true, stdio: 'ignore' });
  figlio?.unref?.();
  return { ok: true, browser, profilo, args, figlio };
}
