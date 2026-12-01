import {
  EDGE_START_DISTANCE,
  movementFor,
  simulateArena,
} from './arena-simulation';

describe('Arena — simulazione N-47', () => {
  it('confronta fissa e proporzionale su 10 000 partite per livello', () => {
    for (const accuracy of [0.5, 0.6, 0.7]) {
      const fixed = simulateArena({ accuracy, rule: 'fixed' });
      const proportional = simulateArena({ accuracy, rule: 'proportional' });
      expect(fixed.games).toBe(10_000);
      expect(proportional.games).toBe(10_000);
      // Più difficile restare e arrivare al centro con i salti proporzionali.
      expect(proportional.centerRate).toBeLessThan(fixed.centerRate);
      expect(proportional.survivalRate).toBeLessThan(fixed.survivalRate);
    }
  });

  it('con più risposte giuste si arriva al centro più spesso e si resta più a lungo', () => {
    const rates = [0.5, 0.6, 0.7].map((accuracy) => simulateArena({ accuracy }));
    expect(rates[0].centerRate).toBeLessThanOrEqual(rates[1].centerRate);
    expect(rates[1].centerRate).toBeLessThan(rates[2].centerRate);
    expect(rates[0].survivalRate).toBeLessThan(rates[1].survivalRate);
    expect(rates[1].survivalRate).toBeLessThan(rates[2].survivalRate);
    expect(rates[0].averageSurvivalSeconds).toBeLessThan(rates[2].averageSurvivalSeconds);
  });

  it('chi parte dal bordo recupera più in fretta con la regola proporzionale', () => {
    const fixed = simulateArena({ accuracy: 0.6, rule: 'fixed', startDistance: EDGE_START_DISTANCE });
    const proportional = simulateArena({ accuracy: 0.6, rule: 'proportional', startDistance: EDGE_START_DISTANCE });
    expect(proportional.averageSurvivalSeconds).toBeGreaterThan(fixed.averageSurvivalSeconds);
    // Tre risposte giuste di fila avvicinano di più al centro.
    expect(movementFor(80, true, 'proportional')).toBeLessThan(movementFor(80, true, 'fixed'));
  });
});
