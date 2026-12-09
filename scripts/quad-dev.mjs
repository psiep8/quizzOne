// Banco quad sempre acceso: backend 8095 + frontend 4295, separato dalla
// serata 4200/8080. Le sessioni restano finché il backend non si riavvia.
// Uso: npm run quad:dev
import { spawn } from 'node:child_process';
import { delimiter, join } from 'node:path';
import { rootDir } from './env.mjs';
import { resolveJavaHome } from './java-home.mjs';

const BACKEND_PORT = Number(process.env.E2E_BACKEND_PORT) || 8095;
const FRONTEND_PORT = Number(process.env.E2E_FRONTEND_PORT) || 4295;
const SECRET = process.env.QUAD_SECRET || 'e2e-control-secret-0000000000000000';
const DB_NAME = process.env.E2E_DB_NAME || `quizzone-quad-${BACKEND_PORT}`;

console.log('');
console.log('  quizzOne — banco quad sempre acceso');
console.log(`  Backend:  http://127.0.0.1:${BACKEND_PORT}`);
console.log(`  Frontend: http://127.0.0.1:${FRONTEND_PORT}`);
console.log(`  Quad:     http://127.0.0.1:${FRONTEND_PORT}/quad.html?regia=${SECRET}`);
console.log('');
console.log('  Lascia questo terminale aperto. Le modifiche al frontend si ricaricano');
console.log('  da sole; TV, regia e telefoni restano agganciati.');
console.log('');

const children = [];

// Maven diretto, non `mvnw.cmd`: il wrapper chiama PowerShell, che su alcuni
// terminali non è nel PATH. `mvn` è installato e non passa da PowerShell.
const backendEnv = {
  ...process.env,
  SERVER_PORT: String(BACKEND_PORT),
  SERVER_ADDRESS: '127.0.0.1',
  DB_URL: `jdbc:h2:mem:${DB_NAME};DB_CLOSE_DELAY=-1`,
  CONTROL_SECRET: SECRET,
  ALLOWED_ORIGINS: `http://127.0.0.1:${FRONTEND_PORT},http://localhost:${FRONTEND_PORT},http://anna.localhost:${FRONTEND_PORT},http://bruno.localhost:${FRONTEND_PORT},http://carlo.localhost:${FRONTEND_PORT}`,
  SPRING_DEVTOOLS_RESTART_ENABLED: 'false',
};
const javaHome = resolveJavaHome();
if (javaHome) {
  backendEnv.JAVA_HOME = javaHome;
  backendEnv.PATH = `${join(javaHome, 'bin')}${delimiter}${backendEnv.PATH ?? ''}`;
}

children.push([
  'backend',
  spawn('mvn', ['spring-boot:run'], {
    cwd: join(rootDir, 'apps', 'backend'),
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: backendEnv,
  }),
]);

children.push([
  'frontend',
  spawn('npx', ['ng', 'serve', '--port', String(FRONTEND_PORT), '--host', '127.0.0.1'], {
    cwd: join(rootDir, 'apps', 'frontend'),
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      BE_PORT: String(BACKEND_PORT),
      PORT: String(FRONTEND_PORT),
    },
  }),
]);

let shuttingDown = false;

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const [, child] of children) {
    if (child.exitCode === null) child.kill();
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

for (const [name, child] of children) {
  child.on('error', (error) => {
    console.error(`[${name}] errore di avvio: ${error.message}`);
    shutdown(1);
  });
  child.on('exit', (code) => {
    if (shuttingDown) return;
    console.error(`[${name}] terminato con codice ${code}`);
    shutdown(code ?? 1);
  });
}
