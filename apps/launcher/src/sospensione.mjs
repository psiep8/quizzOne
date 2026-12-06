/**
 * Blocco della sospensione durante la serata.
 *
 * <p>Nel guscio Electron si usa `powerSaveBlocker` (API di sistema, nessun
 * processo figlio). Questo modulo è il ripiego per la CLI e per i test: dice
 * quale comando terrebbe sveglio il PC, senza cambiare le impostazioni di
 * risparmio energia dell'utente.</p>
 */

import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';

export const SCRIPT_WINDOWS = `Add-Type @"
using System;
using System.Runtime.InteropServices;
public class QuizzoneSleep {
  [DllImport("kernel32.dll", SetLastError = true)]
  public static extern uint SetThreadExecutionState(uint esFlags);
}
"@
$flags = 0x80000000 -bor 0x00000001
[QuizzoneSleep]::SetThreadExecutionState([uint32]$flags) | Out-Null
while ($true) {
  Start-Sleep -Seconds 30
  [QuizzoneSleep]::SetThreadExecutionState([uint32]$flags) | Out-Null
}
`;

export function comandoInibizione({ piattaforma = process.platform, cartella, script = 'sospensione.ps1' } = {}) {
  if (piattaforma === 'win32') {
    if (!cartella) throw Object.assign(new Error('Cartella per lo script mancante'), { code: 'sospensione-config' });
    const percorso = `${cartella}/${script}`.replaceAll('\\', '/');
    return {
      binario: 'powershell.exe',
      args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', percorso],
      script: SCRIPT_WINDOWS,
      percorso,
      descrizione: 'SetThreadExecutionState tiene il sistema e lo schermo svegli finché la serata è in corso.',
    };
  }
  if (piattaforma === 'darwin') {
    return {
      binario: 'caffeinate',
      args: ['-dimsu'],
      descrizione: 'caffeinate impedisce la sospensione di sistema, schermo e disco.',
    };
  }
  return {
    binario: 'systemd-inhibit',
    args: ['--what=sleep:idle', '--who=quizzOne', '--why=Serata in corso', 'sleep', 'infinity'],
    descrizione: 'systemd-inhibit blocca sonno e inattività finché il processo è vivo.',
  };
}

export function creaInibitore({
  piattaforma = process.platform,
  cartella,
  spawnImpl = spawn,
  fsPromises = fs,
  dormi = (ms) => new Promise((r) => setTimeout(r, ms)),
} = {}) {
  const comando = comandoInibizione({ piattaforma, cartella });
  let processo = null;
  return {
    comando,
    stato() {
      return { attivo: Boolean(processo && processo.exitCode === null), pid: processo?.pid ?? null };
    },
    async avvia() {
      if (processo && processo.exitCode === null) return { pid: processo.pid };
      if (comando.script) {
        await fsPromises.mkdir(cartella, { recursive: true });
        await fsPromises.writeFile(comando.percorso, comando.script, { encoding: 'utf8', mode: 0o600 });
      }
      processo = spawnImpl(comando.binario, comando.args, { stdio: 'ignore', windowsHide: true });
      if (processo.exitCode !== null) {
        throw Object.assign(new Error('Il blocco sospensione non è partito'), { code: 'sospensione-uscita' });
      }
      return { pid: processo.pid };
    },
    async ferma() {
      if (!processo || processo.exitCode !== null) return;
      processo.kill('SIGTERM');
      for (let i = 0; i < 20 && processo.exitCode === null; i++) await dormi(100);
      if (processo.exitCode === null) processo.kill('SIGKILL');
      processo = null;
    },
  };
}
