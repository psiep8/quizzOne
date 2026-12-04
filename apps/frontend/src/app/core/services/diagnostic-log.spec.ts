import {
  DIAGNOSTIC_LIMIT,
  DiagnosticLog,
  diagnosticClock,
  stuckTickLoops,
  tickStorm,
} from './diagnostic-log';

describe('diagnosticClock', () => {
  it('scrive orario e millisecondi con zeri fissi', () => {
    const at = new Date(2026, 10, 30, 14, 5, 9, 42).getTime();
    expect(diagnosticClock(at)).toBe('14:05:09.042');
  });
});

describe('DiagnosticLog', () => {
  it('registra area, codice, orario e stato', () => {
    const log = new DiagnosticLog();
    const at = new Date(2026, 10, 30, 23, 59, 1, 7).getTime();

    const entry = log.record('round', 'N-42', 'round aperto', { round: 17, mode: 'QUIZ' }, at);

    expect(entry.clock).toBe('23:59:01.007');
    expect(entry.state).toEqual({ round: 17, mode: 'QUIZ' });
    expect(log.entries()).toHaveLength(1);
    expect(log.report()).toContain('23:59:01.007 [N-42] round aperto');
    expect(log.report()).toContain('"round":17');
  });

  it('non cresce oltre il limite: restano le tracce più recenti', () => {
    const log = new DiagnosticLog();
    for (let index = 0; index < DIAGNOSTIC_LIMIT + 5; index++) {
      log.record('input', 'N-43', `voce ${index}`, { index });
    }

    expect(log.entries()).toHaveLength(DIAGNOSTIC_LIMIT);
    expect(log.entries()[0].message).toBe('voce 5');
    expect(log.entries().at(-1)?.message).toBe(`voce ${DIAGNOSTIC_LIMIT + 4}`);
  });

  it('clear svuota il registro e il report lo dice', () => {
    const log = new DiagnosticLog();
    log.record('audio', 'N-07b', 'tick', {});
    log.clear();
    expect(log.report()).toBe('Nessuna traccia diagnostica.');
  });
});

describe('stuckTickLoops (N-07b)', () => {
  const tick = { event: 'tick', label: 'Tick di classifica', owner: 'round:4:QUIZ' };
  const clock = { event: 'clock', label: 'Orologio', owner: 'round:4:QUIZ' };
  const countdown = { event: 'countdownTick', label: 'Tick del conto alla rovescia', owner: 'round:4:QUIZ' };
  const other = { event: 'loop-bomba', label: 'Miccia', owner: 'round:5:BOMBA' };

  it('segnala il tick di classifica fuori dalla classifica', () => {
    expect(stuckTickLoops([tick, other], { countdownActive: true, leaderboardVisible: false })).toEqual([tick]);
  });

  it('non segnala il tick di classifica mentre la classifica è a schermo', () => {
    expect(stuckTickLoops([tick], { countdownActive: false, leaderboardVisible: true })).toEqual([]);
  });

  it('segnala orologio e countdown quando il tempo non scorre', () => {
    expect(stuckTickLoops([clock, countdown], { countdownActive: false, leaderboardVisible: false }))
      .toEqual([clock, countdown]);
  });

  it('una raffica di ticchettio senza conto alla rovescia è un tick infinito', () => {
    const now = 10_000;
    const ticks = [6500, 7000, 7600, 8200, 9000, 9800];

    expect(tickStorm(ticks, now, { countdownActive: false, leaderboardVisible: false })).toBe(6);
  });

  it('con il conto alla rovescia o la classifica i colpi sono legittimi', () => {
    const now = 10_000;
    const ticks = [6500, 7000, 7600, 8200, 9000, 9800];

    expect(tickStorm(ticks, now, { countdownActive: true, leaderboardVisible: false })).toBe(0);
    expect(tickStorm(ticks, now, { countdownActive: false, leaderboardVisible: true })).toBe(0);
  });

  it('pochi colpi o colpi vecchi non sono una raffica', () => {
    const now = 10_000;

    expect(tickStorm([9000, 9500, 9800], now, { countdownActive: false, leaderboardVisible: false }))
      .toBe(0);
    expect(tickStorm([1000, 2000, 3000, 3500, 4000, 4500], now,
      { countdownActive: false, leaderboardVisible: false })).toBe(0);
  });

  it('lascia stare gli altri loop e le righe senza evento', () => {
    expect(stuckTickLoops([other, { label: 'Sottofondo', owner: 'lobby' }], {
      countdownActive: false,
      leaderboardVisible: false,
    })).toEqual([]);
  });
});
