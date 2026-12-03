// Avvia il backend per i test Playwright usando la porta passata da Playwright
// (SERVER_PORT), non quella del `.env` della serata.
import { spawn } from 'node:child_process';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveJavaHome } from '../java-home.mjs';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const isWindows = process.platform === 'win32';
const env = { ...process.env };

const javaHome = resolveJavaHome();
if (javaHome) {
  env.JAVA_HOME = javaHome;
  env.PATH = `${join(javaHome, 'bin')}${delimiter}${env.PATH ?? ''}`;
}

// Negli shard il jar viene compilato una volta sola: più processi Java non
// devono riscrivere target/ l'uno sotto l'altro come farebbe spring-boot:run.
const jar = process.env.E2E_BACKEND_JAR;
const java = javaHome ? join(javaHome, 'bin', isWindows ? 'java.exe' : 'java') : 'java';
const command = jar ? java : isWindows ? '.\\mvnw.cmd' : './mvnw';
const args = jar ? ['-jar', resolve(rootDir, jar)] : ['spring-boot:run'];
const child = spawn(command, args, {
  cwd: join(rootDir, 'apps', 'backend'),
  stdio: 'inherit',
  shell: !jar && isWindows,
  env,
});

child.on('error', (error) => {
  console.error('Impossibile avviare il backend E2E:', error.message);
  process.exit(1);
});
child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
