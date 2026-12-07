/**
 * Dove vive il kit sul PC.
 *
 * <p>Niente registro, niente cartelle sparse: una sola radice per utente.
 * `stato.json` contiene il token del dispositivo, quindi si scrive con permessi
 * 0600 dove il sistema li applica. L'e-mail non viene mai salvata qui.</p>
 */

import { promises as fs } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const SITO_PREDEFINITO = 'https://quizzone.party';
export const PORTA_PREDEFINITA = 8080;

export function cartellaDati({ env = process.env, piattaforma = process.platform, casa = homedir() } = {}) {
  if (piattaforma === 'win32') {
    return join(env.LOCALAPPDATA || join(casa, 'AppData', 'Local'), 'quizzOne');
  }
  if (piattaforma === 'darwin') {
    return join(casa, 'Library', 'Application Support', 'quizzOne');
  }
  return join(env.XDG_DATA_HOME || join(casa, '.local', 'share'), 'quizzOne');
}

export function percorsi(radice) {
  return {
    radice,
    kit: join(radice, 'kit'),
    launcher: join(radice, 'launcher'),
    server: join(radice, 'server'),
    media: join(radice, 'media'),
    backup: join(radice, 'backup'),
    log: join(radice, 'log'),
    stato: join(radice, 'stato.json'),
    manifest: join(radice, 'manifest.json'),
    config: join(radice, 'config.json'),
    diagnostica: join(radice, 'diagnostica.json'),
    sospensione: join(radice, 'sospensione.ps1'),
  };
}

export function configurazionePredefinita({ sito = SITO_PREDEFINITO, porta = PORTA_PREDEFINITA } = {}) {
  return { v: 1, sito, porta };
}

export function validaConfigurazione(config) {
  const problemi = [];
  if (!config || config.v !== 1) problemi.push('configurazione assente o di versione diversa');
  let url = null;
  try {
    url = new URL(config?.sito);
  } catch {
    problemi.push('sito non è un URL');
  }
  if (url && url.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(url.hostname)) {
    problemi.push('il sito deve usare https (tranne lo sviluppo locale)');
  }
  const porta = Number(config?.porta);
  if (!Number.isInteger(porta) || porta < 1 || porta > 65535) problemi.push('porta non valida');
  return { ok: problemi.length === 0, problemi };
}

export async function leggiConfigurazione(percorso, fsPromises = fs) {
  try {
    const dati = JSON.parse(await fsPromises.readFile(percorso, 'utf8'));
    return validaConfigurazione(dati).ok ? dati : configurazionePredefinita();
  } catch {
    return configurazionePredefinita();
  }
}

export async function scriviConfigurazione(percorso, config, fsPromises = fs) {
  const esito = validaConfigurazione(config);
  if (!esito.ok) {
    const errore = new Error(`Configurazione non valida: ${esito.problemi.join('; ')}`);
    errore.code = 'config';
    throw errore;
  }
  await fsPromises.mkdir(dirname(percorso), { recursive: true });
  const temporaneo = `${percorso}.tmp`;
  await fsPromises.writeFile(temporaneo, `${JSON.stringify(config, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
  await fsPromises.rename(temporaneo, percorso);
  return config;
}
