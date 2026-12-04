// Giocatori WebSocket per i test con 14/20 squadre.
//
// La lobby e la classifica non hanno bisogno di venti Chromium: due o tre
// telefoni veri coprono il percorso UI, gli altri entrano con la stessa
// sessione REMOTE e lo stesso JOIN_GAME che userebbe il telefono.
import { BACKEND_PORT } from './ports';

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const WS_URL = `ws://127.0.0.1:${BACKEND_PORT}/ws-quizzone`;

interface FakePlayer {
  name: string;
  socket: WebSocket;
}

async function registerRemote(gameId: number, name: string, index: number): Promise<string> {
  const response = await fetch(`${BACKEND}/games/${gameId}/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceId: `e2e-ws-${gameId}-${index}-${name}`.toLowerCase(),
      role: 'REMOTE',
      playerName: name,
      sessionToken: null,
    }),
  });
  const body: any = await response.json().catch(() => null);
  const token = String(body?.sessionToken ?? '');
  if (!response.ok || !token) {
    throw new Error(`sessione finta ${name} fallita: ${response.status} ${JSON.stringify(body)}`);
  }
  return token;
}

function connect(token: string, name: string, gameId: number): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(WS_URL, ['v12.stomp', 'v11.stomp', 'v10.stomp']);
    let connected = false;
    let buffer = '';
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error(`timeout STOMP per ${name}`));
    }, 15_000);

    const frame = (command: string, headers: string[], body = '') => {
      const payload = `${command}\n${headers.join('\n')}\n\n${body}\0`;
      socket.send(payload);
    };

    socket.onopen = () => {
      frame('CONNECT', [
        'accept-version:1.2',
        'heart-beat:0,0',
        'host:localhost',
        `X-Session-Token:${token}`,
      ]);
    };
    socket.onerror = () => {
      clearTimeout(timer);
      reject(new Error(`errore WebSocket per ${name}`));
    };
    socket.onmessage = (event) => {
      buffer += String(event.data);
      let end: number;
      while ((end = buffer.indexOf('\0')) >= 0) {
        const message = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        if (message.startsWith('CONNECTED')) {
          connected = true;
          clearTimeout(timer);
          const body = JSON.stringify({ action: 'JOIN_GAME', playerName: name });
          frame('SEND', [
            `destination:/app/game/${gameId}/status`,
            'content-type:application/json',
            `content-length:${Buffer.byteLength(body, 'utf8')}`,
          ], body);
          resolve(socket);
        } else if (message.startsWith('ERROR')) {
          clearTimeout(timer);
          reject(new Error(`STOMP ERROR per ${name}: ${message.slice(0, 300)}`));
        }
      }
    };
    socket.onclose = () => {
      if (!connected) {
        clearTimeout(timer);
        reject(new Error(`socket chiusa prima del CONNECTED per ${name}`));
      }
    };
  });
}

export async function openFakePlayers(
  gameId: number,
  names: string[],
): Promise<{ close: () => void }> {
  const players: FakePlayer[] = [];
  try {
    for (let index = 0; index < names.length; index += 1) {
      const name = names[index];
      const token = await registerRemote(gameId, name, index);
      const socket = await connect(token, name, gameId);
      players.push({ name, socket });
    }
  } catch (error) {
    for (const player of players) player.socket.close();
    throw error;
  }
  return {
    close: () => {
      for (const player of players) {
        try {
          player.socket.close();
        } catch {
          // già chiusa
        }
      }
    },
  };
}
