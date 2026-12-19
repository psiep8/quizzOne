import { vi } from 'vitest';
import { GameModeConfig } from '../../../shared/models/game-mode-type';
import { TennisBattleMode, applyPoint, randomServe } from './tennis-battle.mode';

const PLAYERS = ['Anna', 'Bruno', 'Carla', 'Dario'];

function side(playerName: string, extra: any = {}) {
  return { playerName, score: 0, games: 0, isBot: false, shots: 0, ...extra };
}

function court(id: number, a: string, b: string, extra: any = {}) {
  return {
    id,
    a: side(a),
    b: side(b),
    winner: null,
    turn: 'a',
    serveLeft: 12,
    question: { text: 'Domanda?', options: ['A', 'B'], correctIndex: 0, difficulty: 'EASY' },
    lastEvent: null,
    awarded: false,
    questionAt: Date.now(),
    shotMs: 450,
    trajectory: 'dritto',
    killerPoint: false,
    ...extra,
  };
}

function setup(extra: Partial<GameModeConfig> = {}) {
  const saved: Array<{ type: string; revision: number; state: any }> = [];
  const points: any[] = [];
  const mode = new TennisBattleMode();
  const config: GameModeConfig = {
    type: 'TENNIS_BATTLE',
    payload: {},
    gameId: 1,
    activePlayers: PLAYERS,
    onTvCheckpoint: (checkpoint) => saved.push(checkpoint as any),
    onAnswerReceived: (result) => points.push(result),
    ...extra,
  };

  mode.setConfig(config);
  mode.initialize({});

  return { mode, saved, points };
}

describe('TennisBattleMode — regole di sala', () => {
  it('con squadre dispari riposa la prima in classifica, a zero punti', async () => {
    // F-07: prima il giocatore lasciato fuori era casuale e vinceva la sfida
    // a tavolino, con i 300 punti. Ora riposa chi è davanti e non gioca.
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const { mode, points } = setup({ activePlayers: ['Anna', 'Bruno', 'Carlo'] });

    await mode.start();

    const names = mode.getDisplayData().courts
      .flatMap((court: any) => [court.a.playerName, court.b.playerName]);
    expect(names).not.toContain('RIPOSO');
    expect(names).not.toContain('Anna');
    expect([...names].sort()).toEqual(['Bruno', 'Carlo']);
    expect(points).toEqual([]);

    mode.cleanup();
    vi.restoreAllMocks();
  });
});

describe('TennisBattleMode — game, partita e killer point', () => {
  it('vince chi fa due game: il primo game non chiude la partita', () => {
    // F-07: partita al meglio di tre game, chi ne vince due chiude la sfida.
    const primo = applyPoint(
      court(0, 'Anna', 'Bruno', { a: side('Anna', { score: 40 }), b: side('Bruno', { score: 30 }) }),
      'a',
    );
    expect(primo.a.games).toBe(1);
    expect(primo.winner).toBeNull();

    const secondo = applyPoint(
      court(0, 'Anna', 'Bruno', { a: side('Anna', { score: 40, games: 1 }), b: side('Bruno', { score: 30 }) }),
      'a',
    );
    expect(secondo.a.games).toBe(2);
    expect(secondo.winner).toBe('Anna');
  });

  it('sul 40-40 decide UN solo punto: il killer point si arma appena si pareggia', () => {
    // T-4: il ramo «40 pari» restituiva ancora 40-40 con killerPoint true e
    // serviva un secondo punto per chiudere il game. Ora il 40 che pareggia
    // arma il killer point e il punto successivo assegna il game.
    let campo: any = court(0, 'Anna', 'Bruno', {
      a: side('Anna', { score: 30 }),
      b: side('Bruno', { score: 40 }),
    });

    // 30-40: il 40 di Anna pareggia e arma il killer point, senza game.
    campo = applyPoint(campo, 'a');
    expect(campo.a.score).toBe(40);
    expect(campo.b.score).toBe(40);
    expect(campo.killerPoint).toBe(true);
    expect(campo.a.games).toBe(0);

    // Un solo punto sul 40-40 chiude il game.
    campo = applyPoint(campo, 'a');
    expect(campo.a.games).toBe(1);
    expect(campo.killerPoint).toBe(false);
    // Game chiuso: il game nuovo riparte da 0-0, senza contatori di vantaggi.
    expect(campo.a.score).toBe(0);
    expect(campo.b.score).toBe(0);
  });

  it('tabella completa dei punti: 15, 30, 40, game e killer point armato solo sul 40-40', () => {
    // T-4: la tabella fissa ogni transizione, da entrambi i lati.
    const at = (a: any, b: any, killerPoint = false, games: { a: number; b: number } = { a: 0, b: 0 }) =>
      court(0, 'Anna', 'Bruno', {
        a: side('Anna', { score: a, games: games.a }),
        b: side('Bruno', { score: b, games: games.b }),
        killerPoint,
      });

    // Salita 0 → 15 → 30 → 40, con l'avversario fermo a 0.
    expect(applyPoint(at(0, 0), 'a').a.score).toBe(15);
    expect(applyPoint(at(15, 0), 'a').a.score).toBe(30);
    expect(applyPoint(at(30, 0), 'a').a.score).toBe(40);
    expect(applyPoint(at(40, 0), 'a').a.games).toBe(1);

    // 40-30 non arma il killer point: il punto chiude subito il game.
    const quaranta30 = applyPoint(at(40, 30), 'a');
    expect(quaranta30.a.games).toBe(1);
    expect(quaranta30.killerPoint).toBe(false);

    // 30-40 arma il killer point (40-40) e non assegna il game.
    const pareggio = applyPoint(at(30, 40), 'a');
    expect(pareggio.a.games).toBe(0);
    expect(pareggio.killerPoint).toBe(true);
    expect(pareggio.a.score).toBe(40);
    expect(pareggio.b.score).toBe(40);

    // Il pareggio si arma anche dall'altro lato: 40-30 con Bruno che segna.
    const pareggioB = applyPoint(at(40, 30), 'b');
    expect(pareggioB.b.games).toBe(0);
    expect(pareggioB.killerPoint).toBe(true);
    expect(pareggioB.a.score).toBe(40);
    expect(pareggioB.b.score).toBe(40);

    // Sul killer point decide il primo punto, da entrambi i lati.
    expect(applyPoint(at(40, 40, true), 'a').a.games).toBe(1);
    expect(applyPoint(at(40, 40, true), 'b').b.games).toBe(1);

    // Un checkpoint vecchio con 40-40 e killerPoint false non riapre il giro.
    expect(applyPoint(at(40, 40, false), 'a').a.games).toBe(1);

    // Al meglio dei tre game: il secondo game chiude la partita.
    const match = applyPoint(at(40, 0, false, { a: 1, b: 0 }), 'a');
    expect(match.a.games).toBe(2);
    expect(match.winner).toBe('Anna');
  });

  it('i tiri nuovi non sono sempre dritti', () => {
    // F-07: la palla di ogni punto ripartiva sempre dritta e a 450 ms.
    expect(randomServe(() => 0).trajectory).toBe('dritto');
    expect(randomServe(() => 0.5).trajectory).toBe('centrale');
    expect(randomServe(() => 0.9).trajectory).toBe('lento');
    expect(randomServe(() => 0.5).shotMs).not.toBe(randomServe(() => 0).shotMs);
  });

  it('un campo chiuso ignora le risposte successive', async () => {
    const { mode } = setup();
    await mode.start();
    const campo = mode.getDisplayData().courts[0];
    (mode as any).courts.update((courts: any[]) => courts.map((c: any) =>
      c.id === campo.id ? { ...c, winner: c.a.playerName, question: null } : c));

    const prima = JSON.stringify((mode as any).courts());
    mode.handlePartyEvent({ action: 'TENNIS_BATTLE_ANSWER', playerName: campo.a.playerName, answerIndex: 0 });
    expect(JSON.stringify((mode as any).courts())).toBe(prima);

    mode.cleanup();
  });
});

describe('TennisBattleMode — ripresa dopo un refresh della TV', () => {
  it('alza la difficoltà dopo due scambi e arriva al difficile dal quinto', () => {
    // F-07: la curva vecchia teneva EASY fino al terzo scambio e HARD solo
    // dall'ottavo: lo scambio restava facile troppo a lungo.
    const { mode } = setup();

    expect(mode.difficultyFor(0)).toBe('EASY');
    expect(mode.difficultyFor(1)).toBe('EASY');
    expect(mode.difficultyFor(2)).toBe('MEDIUM');
    expect(mode.difficultyFor(4)).toBe('MEDIUM');
    expect(mode.difficultyFor(5)).toBe('HARD');

    mode.cleanup();
  });

  it('salva i campi appena partono le sfide', async () => {
    const { mode, saved } = setup();

    await mode.start();

    const state = saved.at(-1)?.state;
    expect(state.courts).toHaveLength(2);
    expect(state.finished).toBe(false);

    mode.cleanup();
  });

  it('riprende i campi senza ripagare chi ha già chiuso la sfida', async () => {
    const { mode, points } = setup();
    const closed = court(0, 'Anna', 'Bruno', {
      winner: 'Anna',
      awarded: true,
      a: side('Anna', { games: 6 }),
    });

    await mode.restore(200, {
      revision: 3,
      state: { courts: [closed, court(1, 'Carla', 'Dario')], savedAt: Date.now() },
    });

    const data = mode.getDisplayData();
    expect(data.courts).toHaveLength(2);
    expect(data.courts[0].winner).toBe('Anna');
    expect(data.courts[0].a.games).toBe(6);
    expect(data.courts[1].winner).toBeNull();
    // Nessun accredito: i punti delle sfide erano già pagati.
    expect(points).toEqual([]);

    mode.cleanup();
  });

  it('chiude la sfida: +300 a chi vince, −200 a chi perde', async () => {
    const { mode, points } = setup();
    const closed = court(0, 'Anna', 'Bruno', {
      winner: 'Anna',
      awarded: false,
      a: side('Anna', { games: 2 }),
    });

    await mode.restore(200, {
      revision: 6,
      state: { courts: [closed], savedAt: Date.now() },
    });

    expect(points).toEqual([
      { playerName: 'Anna', points: 300, isCorrect: true, countAnswer: false },
      { playerName: 'Bruno', points: -200, isCorrect: false, countAnswer: false },
    ]);

    mode.cleanup();
  });

  it('il tempo di battuta riparte da quello rimasto', async () => {
    const { mode } = setup();

    await mode.restore(180, {
      revision: 4,
      state: { courts: [court(0, 'Anna', 'Bruno', { serveLeft: 8 })], savedAt: Date.now() - 5000 },
    });

    const data = mode.getDisplayData();
    expect(data.courts[0].serveLeft).toBe(3);
    expect(data.courts[0].question?.text).toBe('Domanda?');

    mode.cleanup();
  });

  it('riprende anche i killer point e le sfide in attesa', async () => {
    const { mode } = setup();

    await mode.restore(120, {
      revision: 5,
      state: {
        courts: [court(0, 'Anna', 'Bruno', { killerPoint: true, turn: 'b' })],
        pendingCourts: [court(4, 'Elia', 'Franca')],
        finished: false,
        savedAt: Date.now(),
      },
    });

    expect(mode.getDisplayData().courts[0].killerPoint).toBe(true);
    expect(mode.getDisplayData().courts[0].turn).toBe('b');

    mode.cleanup();
  });

  it('non si rompe con un checkpoint senza stato utile', async () => {
    const { mode } = setup();

    await mode.restore(200, { revision: 6, state: { courts: 'x', pendingCourts: null } });

    expect(mode.getDisplayData().courts).toEqual([]);

    mode.cleanup();
  });

  it('ricarica la banca delle domande alla ripresa', async () => {
    const bank = [
      { text: 'Domanda dalla banca', options: ['A', 'B', 'C', 'D'], correctIndex: 0, difficulty: 'EASY' as const },
    ];
    const loader = vi.fn(async () => bank);
    const { mode } = setup({ loadTennisQuestions: loader });

    await mode.restore(200, {
      revision: 7,
      state: { courts: [court(0, 'Anna', 'Bruno')], savedAt: Date.now() },
    });

    expect(loader).toHaveBeenCalledOnce();
    // Le domande dei prossimi tiri arrivano di nuovo dalla banca, non solo dal codice.
    expect((mode as unknown as { questions: any[] }).questions[0].text).toBe('Domanda dalla banca');

    mode.cleanup();
  });

  it('se le sfide erano già decise il round chiude subito', async () => {
    const ended = vi.fn();
    const { mode, points } = setup({ onTimerEnd: ended });
    const won = (id: number, a: string, b: string) => court(id, a, b, {
      winner: a,
      awarded: true,
      a: side(a, { games: 6 }),
    });

    await mode.restore(200, {
      revision: 8,
      state: { courts: [won(0, 'Anna', 'Bruno'), won(1, 'Carla', 'Dario')], savedAt: Date.now() },
    });

    // Non si aspetta il timer generale e non si ripagano le sfide.
    expect(ended).toHaveBeenCalledOnce();
    expect(mode.isRevealed()).toBe(true);
    expect(points).toEqual([]);

    mode.cleanup();
  });

  it('con le sfide decise fa partire quelle in attesa, senza ripagare', async () => {
    const { mode, points } = setup();
    const won = (id: number, a: string, b: string) => court(id, a, b, {
      winner: a,
      awarded: true,
      a: side(a, { games: 6 }),
    });

    await mode.restore(120, {
      revision: 9,
      state: {
        courts: [won(0, 'Anna', 'Bruno'), won(1, 'Carla', 'Dario')],
        pendingCourts: [court(4, 'Elia', 'Franca')],
        savedAt: Date.now(),
      },
    });

    const data = mode.getDisplayData();
    expect(data.courts).toHaveLength(1);
    expect(data.courts[0].a.playerName).toBe('Elia');
    expect(data.courts[0].winner).toBeNull();
    expect(points).toEqual([]);

    mode.cleanup();
  });
});

describe('NF-04 — difficoltà per game e pool', () => {
  const makeBank = () => {
    const rows: any[] = [];
    for (const difficulty of ['EASY', 'MEDIUM', 'HARD'] as const) {
      for (let index = 0; index < 20; index += 1) {
        rows.push({
          text: `${difficulty}-${index}`,
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
          difficulty,
        });
      }
    }
    return rows;
  };

  it('chiude il game e azzera shots per entrambe, anche il terzo game (la bella)', () => {
    const { mode } = setup();
    const bella = court(0, 'Anna', 'Bruno', {
      a: side('Anna', { score: 40, games: 1, shots: 5 }),
      b: side('Bruno', { score: 30, games: 1, shots: 4 }),
    });

    const chiuso = applyPoint(bella, 'a');

    expect(chiuso.a.games).toBe(2);
    expect(chiuso.winner).toBe('Anna');
    expect(chiuso.a.shots).toBe(0);
    expect(chiuso.b.shots).toBe(0);
    expect(mode.difficultyFor(chiuso.a.shots)).toBe('EASY');
    expect(mode.difficultyFor(chiuso.b.shots)).toBe('EASY');
    mode.cleanup();
  });

  it('sul 40-40 il killer point riparte da shots 0 e da EASY', () => {
    const { mode } = setup();
    const pari = applyPoint(court(0, 'Anna', 'Bruno', {
      a: side('Anna', { score: 30, shots: 4 }),
      b: side('Bruno', { score: 40, shots: 5 }),
    }), 'a');

    expect(pari.killerPoint).toBe(true);
    expect(pari.a.shots).toBe(0);
    expect(pari.b.shots).toBe(0);
    expect(mode.difficultyFor(pari.a.shots)).toBe('EASY');
    expect(mode.difficultyFor(pari.b.shots)).toBe('EASY');

    const deciso = applyPoint(pari, 'a');
    expect(deciso.a.games).toBe(1);
    expect(deciso.a.shots).toBe(0);
    expect(deciso.b.shots).toBe(0);
    mode.cleanup();
  });

  it('game 1, 2 e 3 (bella) e killer point ripartono da EASY', async () => {
    vi.useFakeTimers();
    const { mode } = setup({ loadTennisQuestions: async () => makeBank() });
    try {
      await mode.restore(200, {
        revision: 1,
        state: {
          courts: [court(0, 'Anna', 'Bruno', {
            a: side('Anna', { score: 40, games: 0, shots: 5 }),
            b: side('Bruno', { score: 0, games: 0, shots: 5 }),
          })],
          savedAt: Date.now(),
        },
      });
      const next = async (side: 'a' | 'b') => {
        (mode as any).concede(0, side);
        await vi.advanceTimersByTimeAsync(1400);
        return (mode as any).courts()[0];
      };

      // Game 1 chiuso da Anna: il game 2 riparte con shots 0 e domanda EASY.
      let campo = await next('b');
      expect(campo.a.games).toBe(1);
      expect(campo.a.shots).toBe(0);
      expect(campo.b.shots).toBe(0);
      expect(campo.question?.difficulty).toBe('EASY');

      // Game 2 vinto da Bruno: 1-1, il terzo game (la bella) riparte EASY.
      (mode as any).courts.update((courts: any[]) => courts.map((row) => row.id === 0
        ? {
          ...row,
          a: { ...row.a, score: 0, shots: 4 },
          b: { ...row.b, score: 40, shots: 5 },
        }
        : row));
      campo = await next('a');
      expect(campo.a.games).toBe(1);
      expect(campo.b.games).toBe(1);
      expect(campo.a.shots).toBe(0);
      expect(campo.b.shots).toBe(0);
      expect(campo.question?.difficulty).toBe('EASY');

      // Killer point nella bella: 40-40 armato, si riparte da EASY e shots 0.
      (mode as any).courts.update((courts: any[]) => courts.map((row) => row.id === 0
        ? {
          ...row,
          a: { ...row.a, score: 30, shots: 4 },
          b: { ...row.b, score: 40, shots: 5 },
          killerPoint: false,
        }
        : row));
      campo = await next('b');
      expect(campo.killerPoint).toBe(true);
      expect(campo.a.shots).toBe(0);
      expect(campo.b.shots).toBe(0);
      expect(campo.question?.difficulty).toBe('EASY');

      // Il punto decisivo chiude la bella e la partita, senza trascinare shots.
      campo = await next('b');
      expect(campo.a.games).toBe(2);
      expect(campo.winner).toBe('Anna');
      expect(campo.a.shots).toBe(0);
      expect(campo.b.shots).toBe(0);
    } finally {
      mode.cleanup();
      vi.useRealTimers();
    }
  });

  it('riavvio a metà game: il checkpoint riprende la difficoltà del game in corso, non HARD', async () => {
    vi.useFakeTimers();
    const first = setup({ loadTennisQuestions: async () => makeBank() });
    const second = setup({ loadTennisQuestions: async () => makeBank() });
    try {
      await first.mode.restore(200, {
        revision: 1,
        state: {
          courts: [court(0, 'Anna', 'Bruno', {
            a: side('Anna', { score: 40, games: 0, shots: 5 }),
            b: side('Bruno', { score: 0, games: 0, shots: 5 }),
          })],
          savedAt: Date.now(),
        },
      });
      (first.mode as any).concede(0, 'b');
      await vi.advanceTimersByTimeAsync(1400);
      const saved = first.saved.at(-1)?.state;
      expect(saved.courts[0].a.shots).toBe(0);
      expect(saved.courts[0].b.shots).toBe(0);
      expect(saved.courts[0].question?.difficulty).toBe('EASY');

      await second.mode.restore(180, { revision: 2, state: saved });
      (second.mode as any).concede(0, 'b');
      await vi.advanceTimersByTimeAsync(1400);
      const campo = (second.mode as any).courts()[0];
      expect(campo.question?.difficulty).toBe('EASY');
      expect(campo.question?.difficulty).not.toBe('HARD');
    } finally {
      first.mode.cleanup();
      second.mode.cleanup();
      vi.useRealTimers();
    }
  });

  it('se una fascia è vuota scala alla vicina senza ripetere e non blocca il gioco', () => {
    const { mode } = setup();
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const q = (text: string, difficulty: 'EASY' | 'MEDIUM' | 'HARD') => ({
      text,
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      difficulty,
    });
    try {
      (mode as any).questions = [q('E1', 'EASY'), q('E2', 'EASY'), q('M1', 'MEDIUM'), q('H1', 'HARD')];
      (mode as any).usedQuestions = new Set<string>();
      const next = (difficulty: string) => (mode as any).nextQuestion(difficulty).text;

      const prime = [next('EASY'), next('EASY')];
      expect(new Set(prime)).toEqual(new Set(['E1', 'E2']));
      expect(next('EASY')).toBe('M1');
      expect(next('MEDIUM')).toBe('H1');
      expect(next('HARD')).toBeTruthy();

      (mode as any).questions = [q('M2', 'MEDIUM'), q('E3', 'EASY'), q('H2', 'HARD')];
      (mode as any).usedQuestions = new Set<string>();
      expect(next('HARD')).toBe('H2');
      expect(next('HARD')).toBe('M2');
      expect(next('HARD')).toBe('E3');
    } finally {
      mode.cleanup();
      spy.mockRestore();
    }
  });

  it('il pool del round copre 3 game su 4 campi senza ripetere domande', async () => {
    const { mode } = setup({ loadTennisQuestions: async () => makeBank() });
    await mode.restore(200, {
      revision: 1,
      state: { courts: [court(0, 'Anna', 'Bruno')], savedAt: Date.now() },
    });
    const seen = new Set<string>();
    for (let index = 0; index < 48; index += 1) {
      const difficulty = index % 3 === 0 ? 'EASY' : index % 3 === 1 ? 'MEDIUM' : 'HARD';
      const picked = (mode as any).nextQuestion(difficulty);
      expect(seen.has(picked.text)).toBe(false);
      seen.add(picked.text);
    }
    expect(seen.size).toBe(48);
    mode.cleanup();
  });
});
