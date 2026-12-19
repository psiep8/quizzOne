import { vi } from 'vitest';
import { GameModeConfig } from '../../../shared/models/game-mode-type';
import { AzzardoMode, AzzardoPhase } from './azzardo.mode';

const PAYLOAD = {
  level: 2,
  questions: [
    { question: 'Quanti abitanti?', category: 'Geografia', unit: 'abitanti', value: 300, options: [100, 200, 300, 400], answerIndex: 2 },
    { question: 'Quanto è alto?', category: 'Monumenti', unit: 'metri', value: 80, options: [40, 60, 80, 100], answerIndex: 2 },
    { question: 'Quanti anni ha?', category: 'Storia', unit: 'anni', value: 50, options: [10, 20, 50, 90], answerIndex: 2 },
    { question: 'Quanto pesa?', category: 'Scienza', unit: 'chili', value: 7, options: [1, 3, 7, 9], answerIndex: 2 },
    { question: 'Quanti km?', category: 'Geografia', unit: 'chilometri', value: 120, options: [80, 100, 120, 140], answerIndex: 2 },
    { question: 'Quanti metri?', category: 'Monumenti', unit: 'metri', value: 45, options: [25, 35, 45, 55], answerIndex: 2 },
    { question: 'Quanti secoli?', category: 'Storia', unit: 'secoli', value: 3, options: [1, 2, 3, 4], answerIndex: 2 },
    { question: 'Quanti litri?', category: 'Scienza', unit: 'litri', value: 9, options: [5, 7, 9, 11], answerIndex: 2 },
  ],
};

function setup(players = ['Anna', 'Bruno']) {
  const saved: Array<{ type: string; revision: number; state: any }> = [];
  const points: any[] = [];
  const mode = new AzzardoMode();
  const config: GameModeConfig = {
    type: 'AZZARDO',
    payload: PAYLOAD,
    gameId: 1,
    activePlayers: players,
    playerPoints: () => 1000,
    onTvCheckpoint: (checkpoint) => saved.push(checkpoint as any),
    onAnswerReceived: (result) => points.push(result),
  };

  mode.setConfig(config);
  mode.initialize(PAYLOAD);

  return { mode, saved, points };
}

describe('AzzardoMode — F-25, puntata e penalità', () => {
  it('la puntata dura trenta secondi e chi non punta perde 500', async () => {
    vi.useFakeTimers();
    const { mode } = setup();

    const started = mode.start();
    await vi.advanceTimersByTimeAsync(1300);
    await started;
    expect(mode.getDisplayData().secondsLeft).toBeGreaterThanOrEqual(29);

    await vi.advanceTimersByTimeAsync(30000);
    const data = mode.getDisplayData();
    expect(data.phase).toBe(AzzardoPhase.REVEAL);
    const anna = data.rows.find((row: any) => row.playerName === 'Anna')!;
    expect(anna.points).toBe(-500);
    expect(anna.total).toBe(-500);

    mode.cleanup();
    vi.useRealTimers();
  });
});

describe('AzzardoMode — F-27, niente indizio', () => {
  it('la celebrità non porta indizi su TV e telefono', async () => {
    const mode = new AzzardoMode();
    const payload = {
      level: 2,
      questions: [{
        ...PAYLOAD.questions[0],
        media: { kind: 'celebrity', name: 'Sophia Loren', clues: ['indizio segreto'] },
      }],
    };
    mode.setConfig({ type: 'AZZARDO', payload, gameId: 1, activePlayers: ['Anna'], playerPoints: () => 1000 });
    mode.initialize(payload);
    await mode.start();

    const data = mode.getDisplayData();
    expect(data.clue).toBeNull();
    expect(data.clueTotal).toBe(0);

    mode.cleanup();
  });
});

describe('AzzardoMode — PP-04, dodici fiche obbligatorie e duplicati idempotenti', () => {
  it('accetta solo dodici fiches: parziali e zero non contano, il duplicato non cambia la puntata', async () => {
    vi.useFakeTimers();
    const { mode } = setup();

    const started = mode.start();
    await vi.advanceTimersByTimeAsync(1300);
    await started;

    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [1, 0, 0, 0] } });
    expect(mode.getDisplayData().ready.find((row: any) => row.playerName === 'Anna')).toMatchObject({
      chips: [], ready: false,
    });

    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [0, 0, 0, 12] } });
    expect(mode.getDisplayData().ready.find((row: any) => row.playerName === 'Anna')!.chips)
      .toEqual([0, 0, 0, 12]);

    // Puntata già inviata: un duplicato o una seconda distribuzione non la cambiano.
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [0, 0, 0, 12] } });
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [12, 0, 0, 0] } });
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [0, 0, 0, 0] } });
    expect(mode.getDisplayData().ready.find((row: any) => row.playerName === 'Anna')!.chips)
      .toEqual([0, 0, 0, 12]);

    mode.cleanup();
    vi.useRealTimers();
  });
});

describe('AzzardoMode — ripresa dopo un refresh della TV', () => {
  it('salva la puntata appena una squadra invia tutte le fiches', async () => {
    const { mode, saved } = setup();

    await mode.start();
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [0, 0, 12, 0] } });

    const state = saved.at(-1)?.state;
    expect(state.phase).toBe(AzzardoPhase.BET);
    expect(state.stakes).toEqual([{ playerName: 'Anna', chips: [0, 0, 12, 0] }]);
    expect(state.secondsLeft).toBeGreaterThan(0);

    mode.cleanup();
  });

  it('la pausa respinge la puntata arrivata dal telefono', async () => {
    const { mode, saved } = setup();
    await mode.start();

    mode.pause();
    // La pausa stessa salva il tempo congelato, senza la puntata rifiutata.
    const frozen = saved.at(-1);
    expect(frozen?.state.stakes).toEqual([]);
    expect(frozen?.state.pausedAt).toBeGreaterThan(0);

    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [0, 0, 12, 0] } });

    // A sala ferma la puntata non entra nel tavolo né in un nuovo checkpoint.
    expect(saved.at(-1)).toBe(frozen);

    mode.resume();
    // Alla ripresa il tempo torna a scorrere e la stessa puntata vale come sempre.
    expect(saved.at(-1)?.state.pausedAt).toBeNull();
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [0, 0, 12, 0] } });
    expect(saved.at(-1)?.state.stakes).toEqual([{ playerName: 'Anna', chips: [0, 0, 12, 0] }]);

    mode.cleanup();
  });

  it('il refresh durante la pausa non scala il tempo fermo', async () => {
    const first = setup();
    await first.mode.start();
    first.mode.pause();

    const checkpoint = first.saved.at(-1)!;
    const frozen = checkpoint.state.secondsLeft;
    // La TV resta ferma trenta secondi prima del refresh.
    checkpoint.state.savedAt = Date.now() - 30_000;
    checkpoint.state.pausedAt = checkpoint.state.savedAt;
    first.mode.cleanup();

    const second = setup();
    second.mode.restore(15, checkpoint);

    // Il countdown riparte dai secondi congelati, non da quelli trascorsi.
    expect(second.mode.getDisplayData().secondsLeft).toBe(frozen);
    expect(second.mode.getDisplayData().phase).toBe(AzzardoPhase.BET);

    second.mode.cleanup();
  });

  it('riprende il reveal già avvenuto senza ripagare i punti', () => {
    const { mode, points } = setup();
    const stakes = [{ playerName: 'Anna', chips: [0, 0, 3, 0] }];

    mode.restore(7, {
      revision: 3,
      state: {
        manche: 0,
        phase: AzzardoPhase.REVEAL,
        secondsLeft: 7,
        savedAt: Date.now(),
        stakes,
        points: [['Anna', 600]],
        totals: [['Anna', 600]],
        breakdowns: [['Anna', { points: 600, win: 600, loss: 0, odds: 3, lossPercent: 100 }]],
      },
    });

    const data = mode.getDisplayData();
    expect(data.phase).toBe(AzzardoPhase.REVEAL);
    expect(data.rows[0]).toMatchObject({ playerName: 'Anna', points: 600, total: 600 });
    expect(data.value).toBe(300);
    // I punti del reveal non vengono ricalcolati al refresh.
    expect(points).toEqual([]);

    mode.cleanup();
  });

  it('un refresh subito dopo una puntata non regala un secondo', () => {
    const { mode } = setup();

    mode.restore(15, {
      revision: 5,
      state: {
        manche: 0,
        phase: AzzardoPhase.BET,
        secondsLeft: 30,
        savedAt: Date.now() - 400,
        stakes: [{ playerName: 'Anna', chips: [0, 0, 3, 0] }],
      },
    });

    expect(mode.getDisplayData().secondsLeft).toBe(29);
    mode.cleanup();
  });

  it('riprende la puntata in corso con le fiches già sul tavolo', () => {
    const { mode } = setup();

    mode.restore(15, {
      revision: 4,
      state: {
        manche: 0,
        phase: AzzardoPhase.BET,
        secondsLeft: 15,
        savedAt: Date.now() - 6000,
        stakes: [{ playerName: 'Anna', chips: [0, 0, 12, 0] }],
      },
    });

    const data = mode.getDisplayData();
    expect(data.phase).toBe(AzzardoPhase.BET);
    expect(data.secondsLeft).toBe(9);
    expect(data.ready.find((row: any) => row.playerName === 'Anna')).toMatchObject({
      ready: true,
      chips: [0, 0, 12, 0],
    });
    expect(data.ready.find((row: any) => row.playerName === 'Bruno')).toMatchObject({ ready: false });

    mode.cleanup();
  });

  it('con la puntata già scaduta va al reveal una volta sola', () => {
    const { mode, points } = setup();

    mode.restore(0, {
      revision: 5,
      state: {
        manche: 0,
        phase: AzzardoPhase.BET,
        secondsLeft: 15,
        savedAt: Date.now() - 60_000,
        stakes: [{ playerName: 'Anna', chips: [0, 0, 12, 0] }],
      },
    });

    expect(mode.getDisplayData().phase).toBe(AzzardoPhase.REVEAL);
    expect(points.filter((row) => row.playerName === 'Anna')).toHaveLength(1);

    mode.cleanup();
  });

  it('non si rompe con un checkpoint senza stato utile', () => {
    const { mode } = setup();

    mode.restore(15, { revision: 6, state: { stakes: 'x', points: null, chipBank: 5 } });

    const data = mode.getDisplayData();
    expect(data.phase).toBe(AzzardoPhase.BET);
    expect(data.rows).toEqual([]);

    mode.cleanup();
  });
});

describe('AzzardoMode — N-38/PP-04, dodici fiches obbligatorie e copertura', () => {
  it('con meno di dodici fiches a scadenza la squadra non gioca la manche e non si riempie da sola', async () => {
    vi.useFakeTimers();
    const { mode } = setup();

    const started = mode.start();
    await vi.advanceTimersByTimeAsync(1300);
    await started;

    // Undici fiches non formano una puntata: nessuna parziale sul tavolo.
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [11, 0, 0, 0] } });
    const betting = mode.getDisplayData();
    expect(betting.chipCap).toBe(12);
    expect(betting.ready.find((row: any) => row.playerName === 'Anna')).toMatchObject({
      chips: [], ready: false, chipsBank: 12, chipsRemaining: 12, chipsCap: 12,
    });

    await vi.advanceTimersByTimeAsync(30_000);
    const reveal = mode.getDisplayData();
    expect(reveal.phase).toBe(AzzardoPhase.REVEAL);
    expect(reveal.rows.find((row: any) => row.playerName === 'Anna')).toMatchObject({
      played: false,
      points: -500,
    });
    expect(reveal.rows.find((row: any) => row.playerName === 'Anna')?.chips).toEqual([]);

    // Respiro e nuova manche: dodici fiches di nuovo disponibili.
    await vi.advanceTimersByTimeAsync(7_000);
    await vi.advanceTimersByTimeAsync(9_000);
    const next = mode.getDisplayData();
    expect(next.phase).toBe(AzzardoPhase.BET);
    expect(next.ready.find((row: any) => row.playerName === 'Anna')).toMatchObject({
      chips: [], ready: false, chipsBank: 12, chipsRemaining: 12, chipsCap: 12,
    });
    // Con tutte e dodici la puntata entra: sbagliata paga il tetto di 500.
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [12, 0, 0, 0] } });
    expect(mode.getDisplayData().ready.find((row: any) => row.playerName === 'Anna')).toMatchObject({
      chips: [12, 0, 0, 0], chipsBank: 0, chipsRemaining: 0,
    });
    await vi.advanceTimersByTimeAsync(30_000);
    // Seconda manche: la scala della perdita è già scesa all’80% (12 × 50 × 0,8 = 480).
    expect(mode.getDisplayData().rows.find((row: any) => row.playerName === 'Anna')).toMatchObject({
      played: true, win: 0, loss: 480, points: -480,
    });

    mode.cleanup();
    vi.useRealTimers();
  });

  it('3+3+3+3 copre quattro risposte: vince 300 e perde 400', async () => {
    vi.useFakeTimers();
    const { mode, points } = setup();

    const started = mode.start();
    await vi.advanceTimersByTimeAsync(1300);
    await started;

    mode.handlePartyEvent({
      action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [3, 3, 3, 3] },
    });
    await vi.advanceTimersByTimeAsync(30_000);

    const anna = mode.getDisplayData().rows.find((row: any) => row.playerName === 'Anna')!;
    expect(anna).toMatchObject({
      played: true,
      win: 300,
      loss: 400,
      points: -100,
    });
    expect(points.find((row) => row.playerName === 'Anna')).toMatchObject({ points: -100 });

    mode.cleanup();
    vi.useRealTimers();
  });

  it('dodici fiches tutte sulla risposta giusta valgono il tetto di 500', async () => {
    vi.useFakeTimers();
    const { mode } = setup();

    const started = mode.start();
    await vi.advanceTimersByTimeAsync(1300);
    await started;

    mode.handlePartyEvent({
      action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [0, 0, 12, 0] },
    });
    await vi.advanceTimersByTimeAsync(30_000);

    expect(mode.getDisplayData().rows.find((row: any) => row.playerName === 'Anna')).toMatchObject({
      win: 500,
      loss: 0,
      points: 500,
    });

    mode.cleanup();
    vi.useRealTimers();
  });

  it('zero fiches non fanno la puntata e lasciano tutte e dodici da giocare', async () => {
    vi.useFakeTimers();
    const { mode } = setup();

    const started = mode.start();
    await vi.advanceTimersByTimeAsync(1300);
    await started;

    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [5, 0, 0, 0] } });
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [0, 0, 0, 0] } });

    expect(mode.getDisplayData().ready.find((row: any) => row.playerName === 'Anna')).toMatchObject({
      chips: [],
      ready: false,
    });
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [12, 0, 0, 0] } });
    expect(mode.getDisplayData().ready.find((row: any) => row.playerName === 'Anna')?.chips)
      .toEqual([12, 0, 0, 0]);

    mode.cleanup();
    vi.useRealTimers();
  });

  it('rifiuta più di dodici fiches e le parziali: solo dodici fiches fanno la puntata', async () => {
    vi.useFakeTimers();
    const { mode } = setup();

    const started = mode.start();
    await vi.advanceTimersByTimeAsync(1300);
    await started;

    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [12, 0, 0, 0] } });
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [13, 0, 0, 0] } });
    expect(mode.getDisplayData().ready.find((row: any) => row.playerName === 'Anna')?.chips)
      .toEqual([12, 0, 0, 0]);

    // Una parziale arrivata dopo non sostituisce la puntata già inviata.
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [1, 0, 0, 0] } });
    expect(mode.getDisplayData().ready.find((row: any) => row.playerName === 'Anna')?.chips)
      .toEqual([12, 0, 0, 0]);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(mode.getDisplayData().rows.find((row: any) => row.playerName === 'Anna')).toMatchObject({
      played: true,
      win: 0,
      loss: 500,
      points: -500,
    });

    mode.cleanup();
    vi.useRealTimers();
  });
});

describe('AzzardoMode — N-12, respiro fra le manche', () => {
  it('dopo il reveal la domanda dopo è a schermo con la puntata chiusa', async () => {
    vi.useFakeTimers();
    const { mode } = setup();
    const started = mode.start();
    await vi.advanceTimersByTimeAsync(1300);
    await started;
    expect(mode.getDisplayData().phase).toBe(AzzardoPhase.BET);

    // Prima manche: puntata, scadenza, reveal.
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [0, 0, 3, 0] } });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(mode.getDisplayData().phase).toBe(AzzardoPhase.REVEAL);
    await vi.advanceTimersByTimeAsync(7_000);

    const reading = mode.getDisplayData();
    expect(reading.phase).toBe(AzzardoPhase.READ);
    expect(reading.question).toBe('Quanto è alto?');
    expect(reading.manche).toBe(2);
    // Il conto alla rovescia del respiro è partito: otto secondi o meno.
    expect(reading.secondsLeft).toBeGreaterThan(0);
    expect(reading.secondsLeft).toBeLessThanOrEqual(8);

    // La puntata è chiusa: una fiche arrivata adesso non entra sul tavolo.
    const before = mode.getDisplayData().rows.map((row: any) => row.stake);
    mode.handlePartyEvent({ action: 'AZZARDO_ACTION', playerName: 'Anna', value: { chips: [0, 0, 0, 4] } });
    expect(mode.getDisplayData().rows.map((row: any) => row.stake)).toEqual(before);

    // Passato il respiro si riapre la puntata da trenta secondi.
    await vi.advanceTimersByTimeAsync(9_000);
    const betting = mode.getDisplayData();
    expect(betting.phase).toBe(AzzardoPhase.BET);
    // Puntata riaperta da trenta secondi, meno il secondo già trascorso.
    expect(betting.secondsLeft).toBeGreaterThanOrEqual(28);
    expect(betting.secondsLeft).toBeLessThanOrEqual(30);

    mode.cleanup();
    vi.useRealTimers();
  });
});
