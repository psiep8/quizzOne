// Esegue un finto shard attraverso il vero `eseguiShard` e chiude come il
// runner: elenco dei rossi e codice d'uscita. Serve alla prova integrata.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eseguiShard } from './shard-run.mjs';
import { rigaRossi, uscitaFinale } from './verdetto.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const rosso = process.argv.includes('--rosso');
// Il processo esce sempre 0: è l'anomalia del 4 dicembre, un rosso nel log con
// codice d'uscita pulito. Il verdetto deve diventare rosso lo stesso.
const riepilogo = rosso ? '  1 failed' : '  1 passed';
const logPath = resolve(root, '.cache/tmp/prova-verdetto.log');
mkdirSync(dirname(logPath), { recursive: true });

const verdetto = await eseguiShard({
  cli: resolve(root, 'scripts/e2e/cli-finto.mjs'),
  args: ['--esce', '0', '--riepilogo', riepilogo],
  env: {},
  label: 'shard-1',
  cwd: root,
  logPath,
});

const rossi = verdetto.rosso ? ['shard-1'] : [];
const riga = rigaRossi(rossi);
if (riga) console.error(riga);
process.exit(uscitaFinale(rossi));
