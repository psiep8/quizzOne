// Utility condivise dagli script E2E: trovano e fermano i processi rimasti
// sulle porte del banco di prova. Non toccano le porte di sviluppo.
import { execFileSync } from 'node:child_process';

function listeningPidsWindows(port) {
  try {
    const output = execFileSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' });
    const pids = new Set();
    for (const line of output.split(/\r?\n/)) {
      const cols = line.trim().split(/\s+/);
      if (cols[0] !== 'TCP' || cols[3] !== 'LISTENING') continue;
      if (!cols[1].endsWith(`:${port}`)) continue;
      const pid = Number(cols[4]);
      if (Number.isInteger(pid) && pid > 0) pids.add(pid);
    }
    return [...pids];
  } catch {
    return [];
  }
}

function listeningPidsUnix(port) {
  try {
    const output = execFileSync('lsof', ['-tiTCP:' + port, '-sTCP:LISTEN'], { encoding: 'utf8' });
    return [...new Set(output.split(/\s+/).map(Number).filter((pid) => Number.isInteger(pid) && pid > 0))];
  } catch {
    // lsof non è detto che ci sia; ss è il ripiego più comune.
  }
  try {
    const output = execFileSync('ss', ['-ltnp'], { encoding: 'utf8' });
    const pids = new Set();
    for (const line of output.split(/\r?\n/)) {
      if (!line.includes(`:${port} `)) continue;
      for (const match of line.matchAll(/pid=(\d+)/g)) pids.add(Number(match[1]));
    }
    return [...pids];
  } catch {
    return [];
  }
}

export function listeningPids(port) {
  return process.platform === 'win32' ? listeningPidsWindows(port) : listeningPidsUnix(port);
}

function killPid(pid) {
  if (pid === process.pid) return;
  if (process.platform === 'win32') {
    execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  try {
    process.kill(pid, 'SIGTERM');
  } catch {
    // Processo già uscito.
  }
}

/** Ferma i processi in ascolto sulle porte indicate, aspettando che liberino la socket. */
export function cleanupPorts(ports, { label = 'E2E' } = {}) {
  const unique = [...new Set(ports.map(Number).filter((port) => Number.isInteger(port) && port > 0))];
  for (const port of unique) {
    const pids = listeningPids(port);
    if (pids.length === 0) continue;
    console.log(`[${label}] porta ${port} occupata da PID ${pids.join(', ')}: la libero.`);
    for (const pid of pids) {
      try {
        killPid(pid);
      } catch (error) {
        console.warn(`[${label}] impossibile fermare PID ${pid}: ${error.message}`);
      }
    }
  }
}
