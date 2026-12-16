#!/usr/bin/env node
/**
 * Verifica di sicurezza locale (FASE 3).
 *
 * Parla solo con un backend locale (default http://127.0.0.1:18080) e crea
 * partite usa-e-getta. Non tocca la produzione, non usa segreti reali.
 * Stampa un JSON con esito per controllo: `ok: true` = comportamento atteso.
 *
 * Uso:
 *   API=http://127.0.0.1:18080 WS_URL=ws://127.0.0.1:18080/ws-quizzone \
 *   CONTROL_SECRET=... node scripts/security/verifica-locale.mjs
 */
import { writeFileSync } from 'node:fs';
import net from 'node:net';

const API = (process.env.API || 'http://127.0.0.1:18080').replace(/\/$/, '');
const WS = process.env.WS_URL || API.replace(/^http/, 'ws') + '/ws-quizzone';
const SECRET = process.env.CONTROL_SECRET || '';
const OUT = process.env.REPORT_PATH || '';
if (SECRET.length < 32) throw new Error('CONTROL_SECRET mancante o troppo corto');

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 400) });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

async function call(path, method = 'GET', body, headers = {}, extra = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      ...(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
    ...extra,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* non JSON */ }
  return { status: res.status, headers: res.headers, text, json };
}

async function session(gameId, role, playerName, deviceId, token, secret = SECRET) {
  const headers = {};
  if (role !== 'REMOTE' && secret) headers['X-Control-Secret'] = secret;
  const body = { deviceId, role, playerName: playerName || null, sessionToken: token || null };
  return call(`/games/${gameId}/session`, 'POST', body, headers);
}

async function newGame(prefix) {
  const active = await call('/games/active');
  const activeId = Number(active.json?.gameId || 1);
  const boot = await session(activeId, 'TV', '', `${prefix}-boot`, null, SECRET);
  if (!boot.json?.sessionToken) throw new Error(`bootstrap TV fallito: ${boot.status} ${boot.text}`);
  const created = await call('/games', 'POST', {}, { 'X-Session-Token': boot.json.sessionToken });
  const gameId = Number(created.json?.id);
  if (!gameId) throw new Error(`creazione partita fallita: ${created.status} ${created.text}`);
  const tv = await session(gameId, 'TV', '', `${prefix}-tv`, null, SECRET);
  const admin = await session(gameId, 'ADMIN', '', `${prefix}-admin`, null, SECRET);
  const anna = await session(gameId, 'REMOTE', 'Anna', `${prefix}-anna`, null, '');
  const bruno = await session(gameId, 'REMOTE', 'Bruno', `${prefix}-bruno`, null, '');
  const tvScreen = await session(gameId, 'TV', '', `${prefix}-screen`, null, '');
  return {
    gameId,
    tv: tv.json?.sessionToken,
    admin: admin.json?.sessionToken,
    anna: anna.json?.sessionToken,
    bruno: bruno.json?.sessionToken,
    screen: tvScreen.json?.sessionToken,
  };
}

/* Handshake WebSocket grezzo per provare l'Origin senza dipendenze. */
function upgradeStatus(origin) {
  return new Promise((resolve, reject) => {
    const url = new URL(WS);
    // La chiave deve decodificare esattamente 16 byte (RFC 6455): con una
    // chiave di lunghezza sbagliata Tomcat risponde 400 anche con Origin ok.
    const key = Buffer.from('0123456789abcdef').toString('base64');
    const socket = net.connect({ host: url.hostname, port: Number(url.port || 80) }, () => {
      socket.write([
        `GET ${url.pathname}${url.search} HTTP/1.1`,
        `Host: ${url.host}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${key}`,
        'Sec-WebSocket-Version: 13',
        'Sec-WebSocket-Protocol: v12.stomp',
        `Origin: ${origin}`,
        '', ''
      ].join('\r\n'));
    });
    let data = '';
    const timer = setTimeout(() => { socket.destroy(); resolve(0); }, 3000);
    socket.on('data', (chunk) => {
      data += chunk.toString();
      const line = data.split('\r\n')[0] || '';
      const match = line.match(/^HTTP\/1\.1 (\d{3})/);
      if (match) {
        clearTimeout(timer);
        socket.destroy();
        resolve(Number(match[1]));
      }
    });
    socket.on('error', (error) => { clearTimeout(timer); reject(error); });
  });
}

/* Mini client STOMP su WebSocket nativo: una connessione per prova. */
function stompProbe({ token, send, subscribe, timeoutMs = 4000 }) {
  return new Promise((resolve) => {
    const ws = new WebSocket(WS, ['v12.stomp', 'v11.stomp', 'v10.stomp']);
    let buffer = '';
    let connected = false;
    let resolved = false;
    const finish = (value) => {
      if (resolved) return;
      resolved = true;
      try { ws.close(); } catch { /* già chiusa */ }
      resolve(value);
    };
    const timer = setTimeout(() => finish(connected ? { ok: true, reason: 'connesso, iscrizione accettata' } : { ok: false, reason: 'timeout' }), timeoutMs);
    const handleFrame = (frame) => {
      if (frame.startsWith('CONNECTED')) {
        connected = true;
        if (subscribe) ws.send(`SUBSCRIBE\nid:s1\ndestination:${subscribe}\n\n\0`);
        if (send) {
          const payload = typeof send === 'string' ? send : JSON.stringify(send);
          ws.send(`SEND\ndestination:${send.destination || `/app/game/${send.gameId}/status`}\ncontent-type:application/json\n\n${payload}\0`);
        }
        if (!subscribe && !send) finish({ ok: true });
      } else if (frame.startsWith('ERROR')) {
        clearTimeout(timer);
        finish({ ok: false, reason: frame.replace(/\n/g, ' | ').slice(0, 240) });
      } else if (frame.startsWith('MESSAGE') && subscribe) {
        clearTimeout(timer);
        finish({ ok: true, reason: 'subscribed' });
      }
    };
    ws.addEventListener('open', () => {
      ws.send(`CONNECT\naccept-version:1.2\nheart-beat:0,0\nhost:localhost\nX-Session-Token:${token}\n\n\0`);
    });
    ws.addEventListener('message', (event) => {
      buffer += String(event.data);
      let end;
      while ((end = buffer.indexOf('\0')) >= 0) {
        const frame = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        handleFrame(frame);
      }
    });
    ws.addEventListener('close', (event) => {
      clearTimeout(timer);
      if (!resolved) finish({ ok: false, reason: `close ${event.code}` });
    });
    ws.addEventListener('error', () => {
      clearTimeout(timer);
      if (!resolved) finish({ ok: false, reason: 'socket error' });
    });
  });
}

async function expectSocketDenied(label, options, timeoutMs = 4000) {
  // Un frame ERROR o la chiusura valgono come rifiuto; un CONNECTED senza errore no.
  const result = await new Promise((resolve) => {
    const ws = new WebSocket(WS, ['v12.stomp', 'v11.stomp', 'v10.stomp']);
    let buffer = '';
    let connected = false;
    let done = false;
    const finish = (v) => { if (done) return; done = true; clearTimeout(timer); try { ws.close(); } catch {} resolve(v); };
    const timer = setTimeout(() => finish(connected ? { denied: false, reason: 'connected-silenzio' } : { denied: true, reason: 'Timeout connessione' }), options.timeoutMs || timeoutMs);
    const onFrame = (frame) => {
      if (frame.startsWith('CONNECTED')) {
        connected = true;
        if (options.subscribe) ws.send(`SUBSCRIBE\nid:s1\ndestination:${options.subscribe}\n\n\0`);
        if (options.rawBody) {
          ws.send(`SEND\ndestination:${options.destination}\ncontent-type:application/json\n\n${options.rawBody}\0`);
        }
        if (options.send) {
          const payload = typeof options.send === 'string' ? options.send : JSON.stringify(options.send);
          ws.send(`SEND\ndestination:${options.send.destination || `/app/game/${options.send.gameId}/status`}\ncontent-type:application/json\n\n${payload}\0`);
        }
        // Connessione accettata: la prova attende un ERROR per il messaggio inviato.
        if (!options.subscribe && !options.send && !options.rawBody) finish({ denied: false, reason: 'connected-senza-errore' });
      } else if (frame.startsWith('ERROR')) {
        finish({ denied: true, reason: frame.replace(/\n/g, ' | ').slice(0, 200) });
      }
    };
    ws.addEventListener('open', () => {
      if (options.token === null) {
        ws.send(`CONNECT\naccept-version:1.2\nheart-beat:0,0\nhost:localhost\n\n\0`);
      } else {
        ws.send(`CONNECT\naccept-version:1.2\nheart-beat:0,0\nhost:localhost\nX-Session-Token:${options.token}\n\n\0`);
      }
    });
    ws.addEventListener('message', (event) => {
      buffer += String(event.data);
      let end;
      while ((end = buffer.indexOf('\0')) >= 0) {
        const frame = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        onFrame(frame);
      }
    });
    ws.addEventListener('close', (event) => {
      if (!done) finish({ denied: true, reason: `close ${event.code}` });
    });
    ws.addEventListener('error', () => finish({ denied: true, reason: 'socket error' }));
  });
  check(label, result.denied, result.reason);
}

async function main() {
  const game = await newGame('sec');
  const otherId = game.gameId + 9999;

  // 1. Intestazioni di sicurezza e pagine pubbliche.
  const health = await call('/health');
  const h = health.headers;
  check('health 200 senza sessione', health.status === 200, health.status);
  check('header X-Content-Type-Options: nosniff', h.get('x-content-type-options') === 'nosniff', h.get('x-content-type-options'));
  check('header X-Frame-Options: DENY', h.get('x-frame-options') === 'DENY', h.get('x-frame-options'));
  for (const name of ['content-security-policy', 'referrer-policy']) {
    check(`header ${name}`, Boolean(h.get(name)), h.get(name) || 'assente');
  }
  const hsts = h.get('strict-transport-security');
  if (API.startsWith('https://')) {
    check('header strict-transport-security', Boolean(hsts), hsts || 'assente');
  } else {
    // HSTS si invia solo su HTTPS: in locale HTTP è atteso assente, non un fail.
    results.push({ name: 'header strict-transport-security', ok: true, detail: 'assente su HTTP (atteso; da verificare su HTTPS)' });
    console.log('INFO header strict-transport-security — assente su HTTP (atteso; da verificare su HTTPS)');
  }
  check('GET /games/active pubblico', (await call('/games/active')).status === 200);

  // 2. REST: autenticazione, ruoli, IDOR.
  check('GET state senza token → 401', (await call(`/games/${game.gameId}/state`)).status === 401);
  check('POST round senza token → 401', (await call(`/games/${game.gameId}/round`, 'POST', {})).status === 401);
  check('REMOTE GET state → 403', (await call(`/games/${game.gameId}/state`, 'GET', undefined, { 'X-Session-Token': game.anna })).status === 403);
  check('REMOTE POST reset → 403', (await call(`/games/${game.gameId}/reset`, 'POST', {}, { 'X-Session-Token': game.anna })).status === 403);
  check('REMOTE GET sync altra partita → 403', (await call(`/games/${otherId}/sync`, 'GET', undefined, { 'X-Session-Token': game.anna })).status === 403);
  check('REMOTE GET arena-question di Bruno → 403', (await call(`/games/${game.gameId}/arena-question?playerId=Bruno`, 'GET', undefined, { 'X-Session-Token': game.anna })).status === 403);
  const ownArena = await call(`/games/${game.gameId}/arena-question?playerId=Anna`, 'GET', undefined, { 'X-Session-Token': game.anna });
  check('REMOTE GET arena-question propria non è 403', ownArena.status !== 403, ownArena.status);
  check('TV non regia GET state → 403', (await call(`/games/${game.gameId}/state`, 'GET', undefined, { 'X-Session-Token': game.screen })).status === 403);
  const pcGetScreen = await call(`/games/${game.gameId}/pairing-code`, 'GET', undefined, { 'X-Session-Token': game.screen });
  const pcPostScreen = await call(`/games/${game.gameId}/pairing-code`, 'POST', {}, { 'X-Session-Token': game.screen });
  check('TV non regia GET pairing-code → 401/403', [401, 403].includes(pcGetScreen.status), pcGetScreen.status);
  check('TV non regia POST pairing-code → 401/403', [401, 403].includes(pcPostScreen.status), pcPostScreen.status);
  check('TV non regia GET sync → 200', (await call(`/games/${game.gameId}/sync`, 'GET', undefined, { 'X-Session-Token': game.screen })).status === 200);
  const wrongTv = await session(game.gameId, 'TV', '', 'sec-wrong', null, 'segreto-sbagliato-0123456789abcdef');
  check('TV con segreto sbagliato → 401', wrongTv.status === 401, wrongTv.status);
  const wrongAdmin = await session(game.gameId, 'ADMIN', '', 'sec-wrong-admin', null, 'segreto-sbagliato-0123456789abcdef');
  check('ADMIN con segreto sbagliato non entra', wrongAdmin.status !== 200 && !wrongAdmin.json?.sessionToken, wrongAdmin.status);
  const annaAsBruno = await session(game.gameId, 'REMOTE', 'Bruno', 'sec-anna', game.anna);
  check('token di Anna con nome Bruno → 403', annaAsBruno.status === 403, annaAsBruno.status);
  const badName = await session(game.gameId, 'REMOTE', 'NomeCon\nControllo', 'sec-ctrl', null, '');
  check('nome squadra con caratteri di controllo → 400', badName.status === 400, badName.status);
  const longName = await session(game.gameId, 'REMOTE', 'X'.repeat(41), 'sec-long', null, '');
  check('nome squadra oltre 40 caratteri → 400', longName.status === 400, longName.status);

  // 3. Abbinamento a 6 cifre: monouso e blocco dopo 5 errori (partite separate).
  const pair1 = await newGame('pair1');
  const issued = await call(`/games/${pair1.gameId}/pairing-code`, 'POST', {}, { 'X-Session-Token': pair1.tv });
  check('TV regia genera codice di abbinamento', issued.status === 200 && /^\d{6}$/.test(String(issued.json?.code || issued.json?.pairingCode || '')), JSON.stringify(issued.json).slice(0, 120));
  const code = String(issued.json?.code || issued.json?.pairingCode || '');
  if (code) {
    const ok1 = await call(`/games/${pair1.gameId}/session`, 'POST', { deviceId: 'sec-pair-ok', role: 'ADMIN', pairingCode: code });
    const ok2 = await call(`/games/${pair1.gameId}/session`, 'POST', { deviceId: 'sec-pair-ok2', role: 'ADMIN', pairingCode: code });
    check('codice di abbinamento monouso', ok1.status === 200 && ok2.status === 410, `${ok1.status}, ${ok2.status}`);
  }
  const pair2 = await newGame('pair2');
  const issued2 = await call(`/games/${pair2.gameId}/pairing-code`, 'POST', {}, { 'X-Session-Token': pair2.tv });
  const code2 = String(issued2.json?.code || issued2.json?.pairingCode || '');
  if (code2) {
    const wrongBody = { deviceId: 'sec-pair-x', role: 'ADMIN', pairingCode: '000000' === code2 ? '111111' : '000000' };
    const wrong = [];
    for (let i = 0; i < 5; i += 1) wrong.push((await call(`/games/${pair2.gameId}/session`, 'POST', wrongBody)).status);
    const locked = await call(`/games/${pair2.gameId}/session`, 'POST', { deviceId: 'sec-pair-lock', role: 'ADMIN', pairingCode: code2 });
    check('5 tentativi sbagliati bloccano il codice', wrong.slice(0, 4).every((s) => s === 401) && wrong.every((s) => [401, 429].includes(s)) && locked.status === 429, `${wrong.join(',')} poi ${locked.status}`);
  }

  check('heartbeat senza sessione non apre una sessione', [401, 403, 410].includes((await call(`/games/${game.gameId}/session/heartbeat`, 'POST', {})).status), (await call(`/games/${game.gameId}/session/heartbeat`, 'POST', {})).status);
  check('disconnect senza token → 403', (await call(`/games/${game.gameId}/session/disconnect`, 'POST', { sessionToken: game.anna })).status === 403);
  check('E2E senza CONTROL_SECRET → 401', (await call('/e2e/games/1/bonus/QUIZ/hand', 'POST', {}, { 'Content-Type': 'application/json' })).status === 401);
  check('E2E con CONTROL_SECRET sbagliato → 401', (await call('/e2e/games/1/bonus/QUIZ/hand', 'POST', {}, { 'X-Control-Secret': 'sbagliato-0123456789abcdef0123456789' })).status === 401);

  // 4. Foto: tipo vero, path traversal, ruolo e team altrui.
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const form = new FormData();
  form.append('team', 'Anna');
  form.append('photo', new Blob([png], { type: 'image/png' }), 'anna.png');
  const upOwn = await call(`/games/${game.gameId}/photos`, 'POST', form, { 'X-Session-Token': game.anna });
  check('REMOTE carica la propria foto (PNG vero)', upOwn.status === 200, `${upOwn.status} ${upOwn.text.slice(0, 120)}`);
  check('foto pubblica per poster senza sessione', (await call(`/games/${game.gameId}/photos/anna/file`)).status === 200);
  check('elenco foto pubblico senza sessione', (await call(`/games/${game.gameId}/photos`)).status === 200);
  const pathNoAuth = await call(`/games/${game.gameId}/photos/anna/path`);
  check('percorso disco foto non pubblico senza sessione → 401', pathNoAuth.status === 401, pathNoAuth.status);
  const pathRemote = await call(`/games/${game.gameId}/photos/anna/path`, 'GET', undefined, { 'X-Session-Token': game.anna });
  check('percorso disco foto vietato al telefono → 403', pathRemote.status === 403, pathRemote.status);
  const pathRegia = await call(`/games/${game.gameId}/photos/anna/path`, 'GET', undefined, { 'X-Session-Token': game.tv });
  check('percorso disco foto consentito alla regia', pathRegia.status === 200, pathRegia.status);
  const formHtml = new FormData();
  formHtml.append('team', 'Anna');
  formHtml.append('photo', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'x.png');
  const upHtml = await call(`/games/${game.gameId}/photos`, 'POST', formHtml, { 'X-Session-Token': game.anna });
  check('upload con contenuto non immagine → 400', upHtml.status === 400, upHtml.status);
  const formOther = new FormData();
  formOther.append('team', 'Bruno');
  formOther.append('photo', new Blob([png], { type: 'image/png' }), 'bruno.png');
  const upOther = await call(`/games/${game.gameId}/photos`, 'POST', formOther, { 'X-Session-Token': game.anna });
  check('REMOTE non può caricare la foto di un\'altra squadra', upOther.status === 403, `${upOther.status} ${upOther.text.slice(0, 100)}`);
  const formTrav = new FormData();
  formTrav.append('team', '../../evil');
  formTrav.append('photo', new Blob([png], { type: 'image/png' }), 'x.png');
  const upTrav = await call(`/games/${game.gameId}/photos`, 'POST', formTrav, { 'X-Session-Token': game.tv });
  check('upload con team path traversal resta nello slug sicuro', upTrav.status === 200 && upTrav.json?.team === 'evil' && upTrav.json?.url === `/games/${game.gameId}/photos/evil/file`, `${upTrav.status} ${JSON.stringify(upTrav.json).slice(0, 120)}`);
  const formTravRemote = new FormData();
  formTravRemote.append('team', '../../evil');
  formTravRemote.append('photo', new Blob([png], { type: 'image/png' }), 'x.png');
  const upTravRemote = await call(`/games/${game.gameId}/photos`, 'POST', formTravRemote, { 'X-Session-Token': game.anna });
  check('REMOTE con team path traversal → 403', upTravRemote.status === 403, upTravRemote.status);

  // 5. CORS, console H2, actuator, errori.
  const preflightBad = await call('/games/active', 'OPTIONS', undefined, {
    Origin: 'http://evil.example', 'Access-Control-Request-Method': 'GET',
  });
  check('CORS origine non ammessa non riflessa', preflightBad.headers.get('access-control-allow-origin') !== 'http://evil.example', preflightBad.headers.get('access-control-allow-origin') || 'nessun header');
  const preflightGood = await call('/games/active', 'OPTIONS', undefined, {
    Origin: 'http://127.0.0.1:4300', 'Access-Control-Request-Method': 'GET',
  });
  check('CORS origine ammessa riflessa senza credenziali', preflightGood.headers.get('access-control-allow-origin') === 'http://127.0.0.1:4300' && preflightGood.headers.get('access-control-allow-credentials') !== 'true', `${preflightGood.status} ${preflightGood.headers.get('access-control-allow-origin')} cred=${preflightGood.headers.get('access-control-allow-credentials')}`);
  let originEvil = 0;
  let originGood = 0;
  try { originEvil = await upgradeStatus('http://evil.example'); } catch (e) { originEvil = -1; }
  try { originGood = await upgradeStatus('http://127.0.0.1:4300'); } catch (e) { originGood = -1; }
  check('WebSocket con Origin non ammesso rifiutato', originEvil !== 101, originEvil);
  check('WebSocket con Origin ammesso accettato', originGood === 101, originGood);
  for (const path of ['/h2-console/', '/actuator', '/actuator/health']) {
    const r = await call(path, 'GET', undefined, { 'X-Session-Token': game.admin });
    check(`${path} non esposto`, [401, 403, 404].includes(r.status), r.status);
  }
  const badJson = await fetch(`${API}/games/${game.gameId}/session`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{rotto',
  });
  const badJsonText = await badJson.text();
  check('JSON malformato senza stack trace', badJson.status === 400 && !/Exception|at com\.|at org\./.test(badJsonText), `${badJson.status} ${badJsonText.slice(0, 100)}`);

  // 6. STOMP: connessione, destinazioni, ruoli, payload.
  await expectSocketDenied('STOMP senza token rifiutato', { token: null });
  await expectSocketDenied('REMOTE non pubblica azioni TV', {
    token: game.anna,
    send: { destination: `/app/game/${game.gameId}/status`, gameId: game.gameId, action: 'SHOW_QUESTION', playerName: 'Anna' },
  });
  await expectSocketDenied('REMOTE non si iscrive al topic admin', { token: game.anna, subscribe: `/topic/game/${game.gameId}/admin` });
  await expectSocketDenied('REMOTE non si iscrive alle risposte altrui', { token: game.anna, subscribe: `/topic/game/${game.gameId}/responses` });
  await expectSocketDenied('REMOTE non si iscrive a un\'altra partita', { token: game.anna, subscribe: `/topic/game/${otherId}/status` });
  await expectSocketDenied('REMOTE non legge la caccia di Bruno', { token: game.anna, subscribe: `/topic/game/${game.gameId}/caccia/player/Bruno` });
  await expectSocketDenied('REMOTE non pubblica con nome altrui', {
    token: game.anna, send: { destination: `/app/game/${game.gameId}/status`, gameId: game.gameId, action: 'JOIN_GAME', playerName: 'Bruno' },
  });
  await expectSocketDenied('REMOTE: azione sconosciuta rifiutata', {
    token: game.anna, send: { destination: `/app/game/${game.gameId}/status`, gameId: game.gameId, action: 'HACK', playerName: 'Anna' },
  });
  await expectSocketDenied('REMOTE: JSON malformato rifiutato', {
    token: game.anna, destination: `/app/game/${game.gameId}/status`, rawBody: '{rotto',
  });
  await expectSocketDenied('REMOTE: payload oltre 256KB rifiutato', {
    token: game.anna, destination: `/app/game/${game.gameId}/status`, rawBody: 'x'.repeat(300 * 1024), timeoutMs: 8000,
  }, 8000);
  await expectSocketDenied('TV non regia non comanda il round', {
    token: game.screen, send: { destination: `/app/game/${game.gameId}/status`, gameId: game.gameId, action: 'ADMIN_START_ROUND' },
  });
  await expectSocketDenied('ADMIN non invia risposte answer', {
    token: game.admin, send: { destination: `/app/game/${game.gameId}/answer`, gameId: game.gameId, action: 'JOIN_GAME', playerName: 'Anna' },
  });
  await expectSocketDenied('REMOTE non scrive sul broker /topic', {
    token: game.anna, send: { destination: `/topic/game/${game.gameId}/status`, gameId: game.gameId, action: 'JOIN_GAME', playerName: 'Anna' },
  });
  // Messaggio valido consentito (la connessione deve restare viva).
  const allowed = await stompProbe({ token: game.anna, subscribe: `/topic/game/${game.gameId}/status` });
  check('STOMP: REMOTE si iscrive al topic status', allowed.ok, allowed.reason || '');
  const tvResponses = await stompProbe({ token: game.tv, subscribe: `/topic/game/${game.gameId}/responses` });
  check('STOMP: la TV regia si iscrive alle risposte', tvResponses.ok, tvResponses.reason || '');

  // 7. Sessione di regia dopo un reset della partita.
  const resetGame = await newGame('reset');
  const beforeReset = await call(`/games/${resetGame.gameId}/state`, 'GET', undefined, { 'X-Session-Token': resetGame.admin });
  const resetResponse = await call(`/games/${resetGame.gameId}/reset`, 'POST', {}, { 'X-Session-Token': resetGame.admin });
  const afterReset = await call(`/games/${resetGame.gameId}/state`, 'GET', undefined, { 'X-Session-Token': resetGame.admin });
  check('reset partita dalla regia e sessione ADMIN valida dopo', beforeReset.status === 200 && resetResponse.status === 200 && afterReset.status === 200, `${beforeReset.status}/${resetResponse.status}/${afterReset.status}`);

  const failed = results.filter((r) => !r.ok);
  const report = {
    timestamp: new Date().toISOString(),
    api: API,
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    results,
  };
  if (OUT) writeFileSync(OUT, JSON.stringify(report, null, 2));
  console.log(`\nRISULTATO: ${report.passed}/${report.total} PASS, ${failed.length} FAIL`);
  if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error('verifica-locale fallita:', error);
  process.exit(1);
});
