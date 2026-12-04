// Server statico del build di produzione per Playwright.
//
// Serve `dist/quizzone-fe/browser` e inoltra API e WebSocket al backend E2E sulla
// stessa origine, come il deploy di sala. Non usa il dev-server Angular: il
// test misura il bundle che verrà davvero usato.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { connect } from 'node:net';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const frontendDir = resolve(
  process.env.E2E_STATIC_DIR || join(rootDir, 'apps', 'frontend', 'dist', 'quizzone-fe', 'browser'),
);
const frontendPort = Number(process.env.PORT || process.env.E2E_FRONTEND_PORT) || 4295;
const backendPort = Number(process.env.BE_PORT || process.env.E2E_BACKEND_PORT) || 8095;
const backendHost = '127.0.0.1';

const proxyPrefixes = ['/categories', '/games', '/karaoke', '/media', '/ws-quizzone', '/health', '/diagnostics'];

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
};

function isProxyPath(pathname) {
  return proxyPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function proxyHttp(req, res) {
  const target = httpRequest(
    {
      host: backendHost,
      port: backendPort,
      method: req.method,
      path: req.url,
      headers: { ...req.headers, host: `${backendHost}:${backendPort}` },
    },
    (upstream) => {
      res.writeHead(upstream.statusCode ?? 502, upstream.headers);
      upstream.pipe(res);
    },
  );
  target.on('error', (error) => {
    console.error(`[E2E static] proxy ${req.url}: ${error.message}`);
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Backend E2E non raggiungibile');
  });
  req.pipe(target);
}

function fileFor(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const relative = normalize(decoded).replace(/^([/\\])+/, '');
  const candidate = resolve(frontendDir, relative);
  if (!candidate.startsWith(frontendDir)) return null;
  try {
    const stats = statSync(candidate);
    if (stats.isFile()) return candidate;
  } catch {
    // Non esiste: si prova con index.html per le route Angular.
  }
  return null;
}

function serveStatic(req, res) {
  const pathname = new URL(req.url ?? '/', 'http://e2e').pathname;
  const direct = fileFor(pathname);
  const fallback = fileFor(pathname.endsWith('/') ? `${pathname}index.html` : `${pathname}/index.html`);
  const file = direct ?? fallback ?? join(frontendDir, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(
      `Build frontend assente in ${frontendDir}. Esegui "npm run build:frontend" prima di e2e:smoke/full/frame.`,
    );
    return;
  }
  const type = mime[extname(file).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    // Il build E2E è immutabile per la durata della corsa: niente cache stantia.
    'Cache-Control': 'no-store',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(file).pipe(res);
}

const server = createServer((req, res) => {
  const pathname = new URL(req.url ?? '/', 'http://e2e').pathname;
  if (isProxyPath(pathname)) {
    proxyHttp(req, res);
    return;
  }
  serveStatic(req, res);
});

// SockJS apre una WebSocket sotto /ws-quizzone: il proxy raw conserva handshake
// e frame senza implementare STOMP nel server statico.
server.on('upgrade', (req, socket, head) => {
  const pathname = new URL(req.url ?? '/', 'http://e2e').pathname;
  if (!isProxyPath(pathname)) {
    socket.destroy();
    return;
  }
  const upstream = connect(backendPort, backendHost, () => {
    const headers = Object.entries(req.headers)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
      .join('\r\n');
    upstream.write(`${req.method} ${req.url} HTTP/${req.httpVersion}\r\n${headers}\r\n\r\n`);
    if (head.length) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on('error', (error) => {
    console.error(`[E2E static] upgrade ${req.url}: ${error.message}`);
    socket.destroy();
  });
  socket.on('error', () => upstream.destroy());
});

// Un errore del server (porta già occupata, socket rotto) chiudeva il processo
// con uno stack e senza un codice leggibile: Playwright vedeva una porta
// occupata da altri rispondere a /tv, dava il server per pronto e il test
// finiva con ERR_CONNECTION_REFUSED a metà shard. Ora l'errore dice la porta e
// esce con 1, così lo shard fallisce subito e in chiaro.
server.on('error', (error) => {
  console.error(
    `[E2E static] errore sulla porta ${frontendPort} (backend ${backendPort}): `
    + `${error.code ?? ''} ${error.message}`,
  );
  process.exit(1);
});

server.listen(frontendPort, '127.0.0.1', () => {
  console.log(`[E2E static] ${frontendDir} su http://127.0.0.1:${frontendPort} (API/WS -> ${backendPort})`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
