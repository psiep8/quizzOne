#!/usr/bin/env node
/**
 * Partita completa a N giocatori (PLAYERS, default 16), tutta pilotata da qui.
 *
 * setup: crea partita, TV, admin e N sessioni remote.
 * run:   join di tutti, i round con risposte, i bonus, fault injection.
 *         ROUNDS_MODE=serata replica i 40 round veri (scaletta di ACT_DECKS).
 *         ROUNDS_MODE=prova replica i 13 giochi di ?prova=1, con i cinque
 *         bonus dentro il giro.
 *
 * Non è un test unitario: è una regia che parla con gli stessi canali del
 * telefono (STOMP /app/game/{id}/answer e /status, endpoint HTTP dei giochi).
 */
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BONUSES_SERATA, PROVA_BONUS_AFTER_ROUND, simRounds } from './schedule.mjs';
import { api, parseJson, setupGame, StompClient } from './client.mjs';
import { waitForTimelineRound } from './timeline-round.mjs';

const REPORT_DIR = fileURLToPath(new URL('./reports/', import.meta.url));
const PLAYER_NAMES = [
  'Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Giulia', 'Luca',
  'Marco', 'Sara', 'Paolo', 'Chiara', 'Matteo', 'Sofia', 'Davide', 'Alice',
  'Enrico', 'Laura', 'Simone', 'Marta',
];
const MAX_PLAYERS = 20;
const PLAYER_COUNT = Math.max(1, Math.min(MAX_PLAYERS, Number(process.env.PLAYERS || 16)));
const TEAMS = PLAYER_NAMES.slice(0, PLAYER_COUNT);
const STATE_PATH = process.env.STATE_PATH || fileURLToPath(new URL(`./.state${PLAYER_COUNT}.json`, import.meta.url));
const ACTIONS_PATH = process.env.ACTIONS_PATH || `${REPORT_DIR}game-actions.jsonl`;
const SUMMARY_PATH = process.env.SUMMARY_PATH || `${REPORT_DIR}game-actions-summary.json`;
// La CI usa una partita corta: ROUNDS_LIMIT taglia la scaletta senza
// cambiare i tempi dei round che restano.
const ROUND_LIMIT = Math.max(0, Number(process.env.ROUNDS_LIMIT || 0));
const ROUNDS = ROUND_LIMIT ? simRounds().slice(0, ROUND_LIMIT) : simRounds();
const BONUSES = BONUSES_SERATA;
/** `ROUNDS_MODE=prova`: bonus dentro il giro, come nella serata di prova. */
const PROVA = process.env.ROUNDS_MODE === 'prova';
const ROUND_MS = Number(process.env.ROUND_MS || 38000);
const BONUS_MS = Number(process.env.BONUS_MS || 22000);
const RUN_DELAY_MS = Number(process.env.RUN_DELAY_MS || 18000);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomIndex = (size = 4) => Math.floor(Math.random() * Math.max(1, size));
const log = (...args) => console.log(`[full ${new Date().toISOString().slice(11, 19)}]`, ...args);
let actions = [];

function action(entry) {
  actions.push(entry);
  appendFileSync(ACTIONS_PATH, `${JSON.stringify(entry)}\n`);
}

async function setup() {
  const state = await setupGame({ players: TEAMS, devicePrefix: 'full' });
  const saved = { ...state, createdAt: new Date().toISOString() };
  writeFileSync(STATE_PATH, JSON.stringify(saved, null, 2), { mode: 0o600 });
  log(`setup: partita ${state.gameId} con ${TEAMS.length} telefoni`);
  console.log(`FULL_GAME=${state.gameId}`);
}

async function currentRound(gameId, token) {
  const result = await api(`/games/${gameId}/current-round`, 'GET', undefined, { 'X-Session-Token': token });
  return { status: result.status, round: result.json, payload: parseJson(result.json?.payload) };
}

/** Round che il backend apre solo su richiesta della TV (generate-ai-round). */
const TV_ROUND_TYPES = new Set(['TIMELINE', 'SPEED_RUSH', 'ARENA', 'TIME_BUZZER']);
const TV_CATEGORY_BY_TYPE = {
  ARENA: 'ARENA',
  SPEED_RUSH: 'CULTURA GENERALE',
  TIME_BUZZER: 'CULTURA GENERALE',
};
let timelineCategory = 'Storia';

async function loadTimelineCategory() {
  const result = await api('/categories', 'GET');
  const rows = Array.isArray(result.json) ? result.json : [];
  const row = rows.find((category) => category?.timeline === true);
  if (row?.name) timelineCategory = String(row.name);
}

/**
 * Apre il round come la TV vera (features/tv/game.component.ts): la richiesta
 * parte con il token TV e `round` è la posizione 1-based nella scaletta.
 */
async function tvOpenRound(state, type, scheduleRound) {
  const category = type === 'TIMELINE'
    ? timelineCategory
    : (TV_CATEGORY_BY_TYPE[type] || 'CULTURA GENERALE');
  const query = new URLSearchParams({
    category,
    type,
    difficulty: 'medio',
    round: String(scheduleRound),
  });
  const opened = await httpAction('tv-open-round', `/games/${state.gameId}/generate-ai-round?${query}`, {
    method: 'GET', token: state.tv, expect: 200,
  });
  if (opened.status !== 200) log(`apertura TV ${type}: ${opened.status}`);
  return opened;
}

/** Chiude il round aperto dalla TV prima del successivo o del test tardivo. */
async function tvCloseRound(state) {
  return httpAction('tv-close-round', `/games/${state.gameId}/round/close`, {
    token: state.tv, body: { reason: 'skipped' }, expect: 200,
  });
}

async function httpAction(label, path, { method = 'POST', body, token, expect } = {}) {
  const result = await api(path, method, body, token ? { 'X-Session-Token': token } : {});
  action({ at: Date.now(), label, transport: 'http', method, path, body, status: result.status, response: result.json ?? result.text.slice(0, 400), expect: expect ?? null });
  return result;
}

async function stompAction(label, client, payload, expect = null) {
  try {
    client.status(payload);
    action({ at: Date.now(), label, transport: 'stomp', player: client.label, payload, status: 'sent', expect });
    return true;
  } catch (error) {
    action({ at: Date.now(), label, transport: 'stomp', player: client.label, payload, status: 'error', response: error.message, expect });
    return false;
  }
}

async function answerAction(label, client, playerName, index, expect = null) {
  try {
    client.answer(playerName, index, 1200);
    action({ at: Date.now(), label, transport: 'stomp-answer', player: playerName, index, status: 'sent', expect });
    return true;
  } catch (error) {
    action({ at: Date.now(), label, transport: 'stomp-answer', player: playerName, index, status: 'error', response: error.message, expect });
    return false;
  }
}

async function setupScenario(state, clients) {
  const { gameId, admin, phones } = state;
  log('fault injection: heartbeat token non valido / body assente');
  await httpAction('heartbeat-token-invalido', `/games/${gameId}/session/heartbeat`, {
    body: { sessionToken: 'token-che-non-esiste', seq: 0 }, expect: 410,
  });
  await httpAction('heartbeat-body-assente', `/games/${gameId}/session/heartbeat`, { expect: 410 });
  await httpAction('diagnostica-con-token-giocatore', `/games/${gameId}/diagnostics`, {
    method: 'GET', token: phones.Anna, expect: 403,
  });

  log(`join iniziale di tutti i ${TEAMS.length} telefoni`);
  await Promise.all(TEAMS.map((name) =>
    stompAction('join-iniziale', clients[name], { action: 'JOIN_GAME', playerName: name }, 'ok')));
}

async function roundQuiz(state, clients) {
  // Tutti i telefoni rispondono insieme: è il caso che stressa il seq/evento.
  await Promise.all(TEAMS.map((name, index) =>
    answerAction('quiz-answer', clients[name], name, randomIndex(4))));
  // risposta duplicata: deve essere gestita senza doppio punteggio
  await answerAction('quiz-duplicate-Anna', clients.Anna, 'Anna', 0, 'duplicate');
  // giocatore sbagliato sulla sessione di Anna: deve essere rifiutato
  const fault = new StompClient(state.phones.Anna, 'fault-Anna-come-Bruno', state.gameId, { log, logState: true });
  try {
    await fault.connect();
    await stompAction('quiz-wrong-player', fault, { action: 'JOIN_GAME', playerName: 'Bruno' }, '403');
    await sleep(400);
  } catch (error) {
    action({ at: Date.now(), label: 'quiz-wrong-player', transport: 'stomp', status: 'rejected-as-expected', response: error.message });
  } finally {
    fault.close();
  }
}

async function roundBooking(state, clients, roundType) {
  await Promise.all(TEAMS.map((name) =>
    stompAction(`${roundType}-book`, clients[name], { action: 'JOIN_GAME', playerName: name }, 'booking')));
  await sleep(1200);
  await Promise.all(TEAMS.map((name, index) =>
    answerAction(`${roundType}-answer`, clients[name], name, randomIndex(4))));
}

async function roundTimeline(state, clients) {
  // La TV apre il round dopo il reveal del tipo: la prima lettura può essere
  // 404. Si aspetta il payload vero (fino a 20 s) invece di saltare il round.
  const { current, roundId, count, type } = await waitForTimelineRound(
    () => currentRound(state.gameId, state.admin),
  );
  action({ at: Date.now(), label: 'timeline-round', transport: 'http', status: current?.status, response: { roundId, count, type } });
  if (!roundId || count < 2) {
    log('timeline: roundId/items mancanti dopo l attesa, salto');
    return;
  }
  const order = Array.from({ length: count }, (_, index) => index);
  await Promise.all(TEAMS.map((name, index) => {
    const custom = index === 0 ? [...order].reverse() : order;
    return httpAction('timeline-answer', `/games/${state.gameId}/timeline-answer`, {
      token: state.phones[name],
      body: { playerName: name, roundId, order: custom, idempotencyKey: `full-tl-${Date.now()}-${name}` },
    });
  }));
  await httpAction('timeline-duplicate-Anna', `/games/${state.gameId}/timeline-answer`, {
    token: state.phones.Anna,
    body: { playerName: 'Anna', roundId, order, idempotencyKey: `full-tl-${Date.now()}-dup` },
    expect: 'replay/ok',
  });
  return { roundId, order };
}

async function roundTimeBuzzer(state, clients) {
  const MANCHES = 3;
  for (let manche = 1; manche <= MANCHES; manche += 1) {
    const started = await httpAction('time-buzzer-start', `/games/${state.gameId}/time-buzzer/start`, {
      token: state.tv, body: { manche }, expect: 200,
    });
    if (started.status !== 200) return;
    // Il tempo dichiarato è quello davvero trascorso dal via del server: con
    // valori finti per indice il server li rifiuta (422) e la manche si perde.
    const startedAt = Number(started.json?.startedAt) || Date.now();
    await sleep(1500);
    await Promise.all(TEAMS.map((name, index) => {
      // Solo nella prima manche un tavolo manda un tempo impossibile.
      const invalid = manche === 1 && index === TEAMS.length - 1;
      const ms = invalid ? 0 : Math.max(1, Date.now() - startedAt);
      return httpAction('time-buzzer-stop', `/games/${state.gameId}/time-buzzer/stop`, {
        token: state.phones[name], body: { playerName: name, ms }, expect: invalid ? 422 : 200,
      });
    }));
    action({ at: Date.now(), label: 'time-buzzer-elapsed', transport: 'local', status: 'info', response: { manche, elapsed: Date.now() - startedAt } });
    // Reveal della manche prima del via successivo, come la TV.
    await sleep(3500);
  }
}

async function roundBomba(state, clients) {
  await httpAction('bomba-start', `/games/${state.gameId}/bomba/start`, {
    token: state.admin, body: { players: TEAMS, act: 1 }, expect: 'ok',
  });
  // Bomba è a turni: si legge chi deve scegliere e gli si manda una casella
  // libera. Mandare i 16 pick in parallelo produceva solo "Non è il tuo turno".
  for (let pick = 0; pick < TEAMS.length * 3; pick += 1) {
    const current = await httpAction('bomba-state', `/games/${state.gameId}/bomba/state`, {
      method: 'GET', token: state.admin, expect: 200,
    });
    const view = current.json || {};
    const turn = view.turn;
    const free = (view.cells || []).filter((cell) => !cell.used).map((cell) => cell.id);
    if (!view.active || !turn || free.length === 0) break;
    await httpAction('bomba-pick', `/games/${state.gameId}/bomba/pick`, {
      token: state.phones[turn], body: { playerName: turn, cellId: free[pick % free.length] }, expect: 200,
    });
    await sleep(120);
  }
}

async function roundTennis(state, clients) {
  for (let wave = 0; wave < 8; wave += 1) {
    await Promise.all(TEAMS.map((name, index) =>
      stompAction('tennis-answer', clients[name], {
        action: 'TENNIS_BATTLE_ANSWER',
        playerName: name,
        answerIndex: randomIndex(4),
      })));
    await sleep(1400);
  }
}

async function roundUltima(state, clients) {
  await Promise.all(TEAMS.map((name) =>
    stompAction('ultima-level', clients[name], {
      action: 'ULTIMA_SPIAGGIA_ACTION', playerName: name, kind: 'LEVEL', value: 100,
    })));
  await sleep(1200);
  await Promise.all(TEAMS.map((name, index) =>
    stompAction('ultima-answer', clients[name], {
      action: 'ULTIMA_SPIAGGIA_ACTION', playerName: name, kind: 'ANSWER', value: randomIndex(4),
    })));
}

async function roundAzzardo(state, clients) {
  await Promise.all(TEAMS.map((name) =>
    stompAction('azzardo-bet', clients[name], {
      action: 'AZZARDO_ACTION', playerName: name, kind: 'BET', value: { chips: [12, 0, 0, 0] },
    })));
  await stompAction('azzardo-invalid-chips', clients.Anna, {
    action: 'AZZARDO_ACTION', playerName: 'Anna', kind: 'BET', value: { chips: [6, 6, 6] },
  }, 'rejected');
}

async function roundBiglie(state, clients) {
  // Il componente Biglie vero genera le biglie sul client TV; il pilota
  // headless ne pubblica otto, una per tavolo, così i telefoni possono
  // scegliere come nella serata reale.
  let status = clients.admin.statuses.BIGLIE_STATE;
  let marbles = status?.state?.marbles ?? status?.marbles ?? [];
  for (let attempt = 0; attempt < 15 && marbles.length === 0; attempt += 1) {
    await sleep(400);
    status = clients.admin.statuses.BIGLIE_STATE;
    marbles = status?.state?.marbles ?? status?.marbles ?? [];
  }
  await Promise.all(TEAMS.map(async (name, index) => {
    const marble = marbles[index] ?? marbles.find((entry) => !entry.owner);
    if (!marble?.id) return;
    await stompAction('biglie-round-pick', clients[name], {
      action: 'BIGLIE_ACTION', playerName: name, kind: 'PICK', value: marble.id,
    });
  }));
}

async function roundArena(state, clients) {
  await Promise.all(TEAMS.map(async (name, index) => {
    let question = null;
    // Il round può aprirsi un istante dopo le richieste: usa retryAfterMs.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      question = await httpAction('arena-question', `/games/${state.gameId}/arena-question?category=STORIA&playerId=${encodeURIComponent(name)}`, {
        method: 'GET', token: state.phones[name], expect: 200,
      });
      if (question.status === 200 && question.json?.questionId) break;
      await sleep(Math.min(5000, Math.max(250, Number(question.json?.retryAfterMs) || 1000)));
    }
    const questionId = question?.json?.questionId;
    if (!questionId) return;
    await httpAction('arena-answer', `/games/${state.gameId}/arena-answer`, {
      token: state.phones[name],
      body: {
        playerId: name,
        questionId,
        answer: index % 2 === 0 ? 'VERO' : 'FALSO',
        deviceId: name,
        idempotencyKey: `full-arena-${questionId}-${name}`,
      },
      expect: 'ok',
    });
  }));
  // token di Anna, playerId Bruno: deve essere rifiutato o non attribuito a Bruno
  await httpAction('arena-cross-player', `/games/${state.gameId}/arena-answer`, {
    token: state.phones.Anna,
    body: { playerId: 'Bruno', questionId: 'inesistente', answer: 'VERO', deviceId: 'Bruno' },
    expect: 403,
  });
}

async function roundSpeedRush(state, clients) {
  const start = await httpAction('speed-rush-start', `/games/${state.gameId}/speed-rush/start`, {
    token: state.tv, body: { players: TEAMS }, expect: 'ok',
  });
  if (start.status !== 200) log(`speed-rush start ${start.status}`);
  await sleep(800);
  await Promise.all(TEAMS.map(async (name) => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const task = await httpAction('speed-rush-task', `/games/${state.gameId}/speed-rush/task`, {
        method: 'GET', token: state.phones[name], expect: 200,
      });
      if (task.status !== 200 || !task.json?.taskId) { await sleep(500); continue; }
      const t = task.json;
      let answer = 0;
      const options = t.options ?? t.values ?? t.choices;
      if (Array.isArray(options) && options.length) {
        answer = t.kind === 'colors'
          ? [...options].sort(() => Math.random() - 0.5).slice(0, 2)
          : options[randomIndex(options.length)];
      } else if (t.answer !== undefined) {
        answer = t.answer;
      } else if (t.kind === 'math') {
        answer = 0;
      }
      const result = await httpAction('speed-rush-answer', `/games/${state.gameId}/speed-rush/answer`, {
        token: state.phones[name], body: { taskId: t.taskId, answer },
      });
      if (result.status === 409) break;
      await sleep(350);
    }
  }));
  await httpAction('speed-rush-invalid-task', `/games/${state.gameId}/speed-rush/answer`, {
    token: state.phones.Anna, body: { taskId: 'task-inesistente', answer: 0 }, expect: 409,
  });
  await httpAction('speed-rush-finish', `/games/${state.gameId}/speed-rush/finish`, {
    token: state.tv, expect: 200,
  });
}

async function bonusKaraoke(state, clients) {
  // La TV vera pubblica KARAOKE_STATE; qui la regia resta in ascolto per un
  // istante e, se la schermata è già in prenotazione, fa toccare il primo
  // tavolo e conferma il verdetto. Senza TV il bonus resta senza stato: il
  // ciclo non si blocca e la simulazione prosegue.
  let view = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    view = clients.admin.statuses.KARAOKE_STATE?.state ?? clients.admin.statuses.KARAOKE_STATE ?? null;
    if (view?.phase === 'STEAL') break;
    await sleep(400);
  }
  if (!view || view.phase !== 'STEAL') {
    action({ at: Date.now(), label: 'karaoke-no-tv', transport: 'local', status: 'info', response: 'KARAOKE_STATE non pubblicato' });
    return;
  }
  const playerName = TEAMS[0];
  await stompAction('karaoke-buzz', clients[playerName], {
    action: 'KARAOKE_ACTION', playerName, manche: view.manche,
  });
  await sleep(600);
  await stompAction('karaoke-correct', clients.admin, {
    action: 'ADMIN_KARAOKE_RESULT', playerName, manche: view.manche, result: 'CORRECT',
  });
}

async function bonusCaccia(state, clients) {
  // La Caccia si gioca sulla mappa del telefono: il bot non cammina. Si avvia
  // e si chiude come in serata, per verificare che il server non resti appeso.
  action({ at: Date.now(), label: 'caccia-non-automatizzata', transport: 'local', status: 'info', response: 'mappa non percorribile dai bot' });
}

async function bonusCasino(state, clients) {
  const status = clients.admin.statuses.CASINO_STATE;
  const view = status?.state ?? status ?? {};
  const options = view.options ?? ['ROSSO', 'NERO'];
  await Promise.all(TEAMS.map((name) =>
    stompAction('casino-action', clients[name], {
      action: 'CASINO_ACTION', playerName: name, manche: view.manche ?? 1, choice: options[randomIndex(options.length)],
    })));
}

/**
 * Sette e Mezzo: le mani le detta la TV, un tavolo per volta. Il pilota manda
 * una scelta per ogni squadra come farebbe la sala; quelle fuori turno la TV le
 * ignora, e le mani che nessuno chiude scadono da sole col timer del tavolo.
 */
async function bonusSetteMezzo(state, clients) {
  await Promise.all(TEAMS.map((name) =>
    stompAction('sette-mezzo-bonus', clients[name], {
      action: 'SETTE_MEZZO_ACTION', playerName: name, kind: Math.random() < 0.5 ? 'HIT' : 'STAND',
    })));
}

async function bonusBasket(state, clients) {
  await httpAction('basket-start', `/games/${state.gameId}/basket/start`, {
    token: state.admin, body: { players: TEAMS }, expect: 'ok',
  });
  await sleep(800);
  for (let wave = 0; wave < 3; wave += 1) {
    await Promise.all(TEAMS.map(async (name) => {
      const board = await httpAction('basket-state', `/games/${state.gameId}/basket/state`, {
        method: 'GET', token: state.phones[name], expect: 200,
      });
      const shotId = board.json?.shotId;
      if (!shotId) return;
      await httpAction('basket-shot', `/games/${state.gameId}/basket/shot`, {
        token: state.phones[name], body: { shotId, pull: 0.5 + wave * 0.1, side: (wave - 1) * 0.2 },
      });
    }));
    await sleep(500);
  }
}

async function bonusCavallo(state, clients) {
  const status = clients.admin.statuses.CAVALLO_STATE;
  const category = status?.categories?.[0] ?? 'Cinema';
  await Promise.all(TEAMS.map((name) =>
    stompAction('cavallo-category', clients[name], {
      action: 'CAVALLO_ACTION', playerName: name, kind: 'CATEGORY', value: category,
    })));
  await sleep(1200);
  await Promise.all(TEAMS.map((name, index) =>
    stompAction('cavallo-answer', clients[name], {
      action: 'CAVALLO_ACTION', playerName: name, kind: 'ANSWER', value: randomIndex(4),
    })));
}

async function bonusBiglie(state, clients) {
  // La TV pubblica lo stato dentro `state` (come il componente vero); il
  // frame può arrivare qualche centinaio di ms dopo l'ordine di partenza.
  let status = clients.admin.statuses.BIGLIE_STATE;
  let marbles = status?.state?.marbles ?? status?.marbles ?? [];
  for (let attempt = 0; attempt < 15 && marbles.length === 0; attempt += 1) {
    await sleep(400);
    status = clients.admin.statuses.BIGLIE_STATE;
    marbles = status?.state?.marbles ?? status?.marbles ?? [];
  }
  await Promise.all(TEAMS.map(async (name, index) => {
    // Ogni tavolo prende una biglia diversa: `find` senza owner dava m1 a tutti.
    const marble = marbles[index]?.id ? marbles[index] : marbles.find((entry) => !entry.owner);
    if (!marble?.id) return;
    await stompAction('biglie-pick', clients[name], {
      action: 'BIGLIE_ACTION', playerName: name, kind: 'PICK', value: marble.id,
    });
  }));
}

/** Apre un bonus, lo gioca quando si può e lo chiude. */
async function eseguiBonus(state, clients, type) {
  log(`bonus ${type}`);
  clients.admin.status({ action: 'ADMIN_START_BONUS', type });
  await sleep(3000);
  try {
    if (type === 'KARAOKE') await bonusKaraoke(state, clients);
    if (type === 'CASINO' || type === 'CASINO_FIVE' || type === 'CASINO_NUMBER') await bonusCasino(state, clients);
    if (type === 'SETTE_E_MEZZO') await bonusSetteMezzo(state, clients);
    if (type === 'BASKET') await bonusBasket(state, clients);
    if (type === 'CAVALLO') await bonusCavallo(state, clients);
    if (type === 'BIGLIE') await bonusBiglie(state, clients);
    if (type === 'CACCIA') await bonusCaccia(state, clients);
  } catch (error) {
    log(`errore bonus ${type}: ${error.message}`);
    action({ at: Date.now(), label: `handler-bonus-${type}`, transport: 'local', status: 'error', response: error.message });
  }
  await sleep(Math.max(2000, BONUS_MS - 3000));
  clients.admin.status({ action: 'ADMIN_STOP_BONUS' });
  await sleep(1500);
}

async function run() {
  const state = JSON.parse(readFileSync(STATE_PATH, 'utf8'));
  const { gameId } = state;
  writeFileSync(ACTIONS_PATH, '');
  const admin = new StompClient(state.admin, 'admin', gameId, { log, logState: true });
  await admin.connect();
  admin.subscribeStatus();
  await sleep(500);

  const clients = { admin };
  for (const name of TEAMS) {
    clients[name] = new StompClient(state.phones[name], name, gameId, { log, logState: true });
  }

  await sleep(RUN_DELAY_MS);
  // Connessioni STOMP in parallelo: 16 socket reali, non una finta sequenza.
  await Promise.all(TEAMS.map((name) => clients[name].connect()));
  await setupScenario(state, clients);
  await loadTimelineCategory();

  const handlers = {
    QUIZ: () => roundQuiz(state, clients),
    MUSIC: () => roundBooking(state, clients, 'MUSIC'),
    IMAGE_BLUR: () => roundBooking(state, clients, 'IMAGE_BLUR'),
    WHEEL_OF_FORTUNE: () => roundBooking(state, clients, 'WHEEL_OF_FORTUNE'),
    TIMELINE: () => roundTimeline(state, clients),
    TIME_BUZZER: () => roundTimeBuzzer(state, clients),
    BOMBA: () => roundBomba(state, clients),
    TENNIS_BATTLE: () => roundTennis(state, clients),
    ULTIMA_SPIAGGIA: () => roundUltima(state, clients),
    AZZARDO: () => roundAzzardo(state, clients),
    BIGLIE: () => roundBiglie(state, clients),
    ARENA: () => roundArena(state, clients),
    SPEED_RUSH: () => roundSpeedRush(state, clients),
  };

  let timeline = null;
  const bonusesRun = [];
  for (let index = 0; index < ROUNDS.length; index += 1) {
    const type = ROUNDS[index];
    log(`round ${index + 1}/${ROUNDS.length}: ${type}`);
    const startedAt = Date.now();
    admin.status({ action: 'ADMIN_START_ROUND' });
    await sleep(3000);
    const tvRound = TV_ROUND_TYPES.has(type);
    if (tvRound) {
      // Come la TV: chiude il round precedente, poi apre quello nuovo.
      await tvCloseRound(state);
      await tvOpenRound(state, type, index + 1);
    }
    let result = null;
    try {
      result = await handlers[type]();
    } catch (error) {
      log(`errore handler ${type}: ${error.message}`);
      action({ at: Date.now(), label: `handler-${type}`, transport: 'local', status: 'error', response: error.message });
    } finally {
      if (tvRound) await tvCloseRound(state);
    }
    if (type === 'TIMELINE') timeline = result;
    // Late answer: una Timeline gia chiusa inviata dopo deve dare 409.
    if (type === 'TIMELINE' && timeline?.roundId) {
      await httpAction('timeline-late-after-close', `/games/${gameId}/timeline-answer`, {
        token: state.phones.Bruno,
        body: { playerName: 'Bruno', roundId: timeline.roundId, order: timeline.order, idempotencyKey: `late-${Date.now()}` },
        expect: 409,
      });
    }
    // Riconnessione reale di Elena a metà serata. Con pochi giocatori Elena
    // non esiste: la prova a 2 telefoni non deve rompersi qui.
    if (index === 2 && clients.Elena) {
      log('fault injection: disconnessione e riconnessione di Elena');
      clients.Elena.close();
      await sleep(1200);
      clients.Elena = new StompClient(state.phones.Elena, 'Elena', gameId, { log, logState: true });
      await clients.Elena.connect();
      await stompAction('elena-rejoin', clients.Elena, { action: 'JOIN_GAME', playerName: 'Elena' }, 'ok');
    }
    const elapsed = Date.now() - startedAt;
    const wait = Math.max(0, ROUND_MS - elapsed);
    if (wait) await sleep(wait);

    // Nella prova il bonus segue il round indicato, come in `?prova=1`.
    if (PROVA) {
      const slot = PROVA_BONUS_AFTER_ROUND.find((entry) => entry.round === index + 1);
      if (slot) {
        bonusesRun.push(slot.type);
        await eseguiBonus(state, clients, slot.type);
      }
    }
  }

  // Le altre scalette hanno i cinque bonus in coda, fuori dai round.
  if (!PROVA) {
    for (const type of BONUSES) {
      bonusesRun.push(type);
      await eseguiBonus(state, clients, type);
    }
  }

  log('FULL_SIMULATION_DONE');
  const summary = {
    gameId,
    players: TEAMS,
    playerCount: TEAMS.length,
    rounds: ROUNDS,
    bonuses: bonusesRun,
    actions: actions.length,
    byStatus: actions.reduce((acc, entry) => {
      acc[entry.status] = (acc[entry.status] || 0) + 1;
      return acc;
    }, {}),
    byLabel: actions.reduce((acc, entry) => {
      acc[entry.label] = (acc[entry.label] || 0) + 1;
      return acc;
    }, {}),
    finishedAt: new Date().toISOString(),
  };
  writeFileSync(SUMMARY_PATH, JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  admin.close();
  for (const name of TEAMS) clients[name]?.close?.();
}

const mode = process.argv[2] || 'run';
if (mode === 'setup') {
  setup().catch((error) => { console.error(error); process.exitCode = 1; });
} else {
  run().catch((error) => { console.error(error); process.exitCode = 1; });
}
