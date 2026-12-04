// Esecuzione di un singolo shard: spawn del CLI, log su file, verdetto.
// Isolato dal runner perché così si può provare con un CLI finto, senza
// far girare la suite vera.
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { esitoDaFile, shardRosso } from './verdetto.mjs';

/**
 * Esegue uno shard e restituisce il suo verdetto.
 * @returns {Promise<{uscita:number, esito:string|null, rosso:boolean}>}
 */
export function eseguiShard({ cli, args, env, label, cwd, logPath }) {
  const log = createWriteStream(logPath, { flags: 'w' });
  const child = spawn(process.execPath, [cli, 'test', ...args], {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const prefix = (chunk) => {
    const text = chunk.toString();
    log.write(text);
    for (const line of text.split(/\r?\n/)) if (line) console.log(`[${label}] ${line}`);
  };
  child.stdout.on('data', prefix);
  child.stderr.on('data', prefix);
  return new Promise((resolveVerdetto) => {
    // Il log va chiuso prima di leggerlo, altrimenti il verdetto arriva a metà.
    const chiudi = (uscita) => log.end(() => {
      const esito = esitoDaFile(logPath);
      resolveVerdetto({ uscita, esito, rosso: shardRosso(uscita, esito) });
    });
    child.on('error', (error) => {
      log.write(`${error.stack ?? error.message}\n`);
      chiudi(1);
    });
    child.on('exit', (code) => chiudi(code ?? 1));
  });
}
