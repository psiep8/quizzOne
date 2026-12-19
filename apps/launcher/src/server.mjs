/**
 * Server di gioco locale.
 *
 * <p>Il jar del kit non contiene il frontend compilato: il Launcher glielo
 * indica con `SPRING_WEB_RESOURCES_STATIC_LOCATIONS`, così il pacchetto core
 * resta uno solo per tutti e il frontend si può aggiornare senza rifare il
 * jar. Il server ascolta solo su 127.0.0.1; l'unica porta pubblica è il tunnel.</p>
 */

import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { attesa } from './tempo.mjs';

export function comandoServer({ java, jar, frontend, dati, porta, mediaBaseUrl, allowedOrigins, controlSecret }) {
  if (!java || !jar || !frontend || !dati) {
    throw Object.assign(new Error('Percorsi del server incompleti'), { code: 'server-config' });
  }
  if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
    throw Object.assign(new Error('Porta non valida'), { code: 'server-porta' });
  }
  const statico = pathToFileURL(frontend).href.replace(/\/?$/, '/');
  // La mappa della Caccia sta negli asset del frontend compilato
  // (`frontend/assets/treasure-hunt`): il backend la legge da disco e nel kit
  // non la trova con i percorsi di sviluppo, quindi serve il percorso esplicito.
  const cacciaAssets = join(frontend, 'assets', 'treasure-hunt');
  const env = {
    ...process.env,
    SERVER_PORT: String(porta),
    SERVER_ADDRESS: '127.0.0.1',
    // Il frontend sta fuori dal jar, ma la musica e le foto della banca
    // locale stanno in `classpath:/static/media`: se si passa solo la
    // cartella del frontend, `/media/...` sparisce.
    SPRING_WEB_RESOURCES_STATIC_LOCATIONS: `${statico},classpath:/static/`,
    SPRING_MVC_STATIC_PATH_PATTERN: '/**',
    DB_URL: `jdbc:h2:file:${join(dati, 'quizzone')};DB_CLOSE_DELAY=-1`,
    ALLOWED_ORIGINS: (allowedOrigins?.length
      ? allowedOrigins
      : [`http://127.0.0.1:${porta}`, `http://localhost:${porta}`]
    ).join(','),
    ...(mediaBaseUrl ? { MEDIA_BASE_URL: mediaBaseUrl } : {}),
    ...(controlSecret ? { CONTROL_SECRET: controlSecret } : {}),
  };
  return {
    binario: java,
    args: ['-Dfile.encoding=UTF-8', `-Dquizzone.caccia.assets-root=${cacciaAssets}`, '-jar', jar],
    env,
    cwd: dati,
    url: `http://127.0.0.1:${porta}`,
    tv: `http://127.0.0.1:${porta}/tv`,
    regia: `http://127.0.0.1:${porta}/admin`,
  };
}

async function salute(porta, fetchImpl, timeoutMs) {
  const risposta = await fetchImpl(`http://127.0.0.1:${porta}/health`, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  const dati = await risposta.json().catch(() => ({}));
  return risposta.ok && dati.status === 'ok';
}

export async function avviaServer({
  comando,
  porta,
  log,
  spawnImpl = spawn,
  fetchImpl = fetch,
  fsPromises = fs,
  attesaMs = 90_000,
  dormi = attesa,
  timeoutSaluteMs = 3_000,
} = {}) {
  if (!comando) throw Object.assign(new Error('Comando del server assente'), { code: 'server-config' });
  await fsPromises.mkdir(dirname(log), { recursive: true });
  await fsPromises.writeFile(log, '', 'utf8');
  const gestore = await fsPromises.open(log, 'a');
  let processo;
  try {
    processo = spawnImpl(comando.binario, comando.args, {
      cwd: comando.cwd,
      env: comando.env,
      stdio: ['ignore', gestore.fd, gestore.fd],
      windowsHide: true,
    });
  } catch (errore) {
    await gestore.close();
    if (errore.code === 'ENOENT') {
      throw Object.assign(new Error('Java non trovato nel kit: premi RIPARA.'), {
        code: 'server-mancante',
        causa: errore,
      });
    }
    throw errore;
  }
  await gestore.close();

  const scadenza = Date.now() + attesaMs;
  for (;;) {
    if (processo.exitCode !== null) {
      const testo = await fsPromises.readFile(log, 'utf8').catch(() => '');
      throw Object.assign(new Error(`Il server è uscito (${processo.exitCode}). ${testo.slice(-800)}`), {
        code: 'server-uscito',
      });
    }
    try {
      if (await salute(porta, fetchImpl, timeoutSaluteMs)) {
        return { processo, url: comando.url, tv: comando.tv, regia: comando.regia };
      }
    } catch {
      /* il server sta ancora partendo */
    }
    if (Date.now() >= scadenza) {
      try {
        processo.kill('SIGTERM');
      } catch {
        /* già uscito */
      }
      throw Object.assign(new Error('Il server non ha risposto in tempo.'), { code: 'server-timeout' });
    }
    await dormi(400);
  }
}

export async function fermaServer(processo, { dormi = attesa } = {}) {
  if (!processo || processo.exitCode !== null) return;
  processo.kill('SIGTERM');
  for (let i = 0; i < 50 && processo.exitCode === null; i++) await dormi(100);
  if (processo.exitCode === null) processo.kill('SIGKILL');
}
