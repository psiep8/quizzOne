import { describe, expect, it } from 'vitest';

import { buildDiagnosticsExport } from './admin-diagnostics';

describe('diagnostica scaricabile', () => {
  it('tiene i campi di sala ma scarta payload, soluzioni e token', () => {
    const json = buildDiagnosticsExport({
      now: new Date('2026-11-30T23:59:01.007Z'),
      gameId: 7,
      round: 27,
      phase: 'ACTIVE',
      mode: 'MUSIC',
      audioLoops: [{ channel: 'loop-gioco', label: 'Battito', owner: 'round:26:MUSIC' }],
      diagnostics: {
        serverTime: 1796000000000,
        status: 'RUNNING',
        stateVersion: 12,
        events: 99,
        roundIndex: 26,
        roundType: 'MUSIC',
        roundOpen: true,
        paused: true,
        inputReady: false,
        inputBlockReason: 'paused',
        recentEvents: [
          {
            seq: 9,
            type: 'ROUND_STARTED',
            createdAt: 1796000000000,
            payload: { correctAnswer: 'SOLUZIONE-SEGRETA', sessionToken: 'token-segreto' },
          },
        ],
        presence: [
          { deviceId: 'dev-1', role: 'REMOTE', playerName: 'Anna', connected: true, reconnections: 2 },
        ],
        devices: { connected: 1 },
      },
    });
    const text = JSON.stringify(json);

    expect(text).not.toContain('SOLUZIONE-SEGRETA');
    expect(text).not.toContain('token-segreto');
    expect(json['inputReady']).toBe(false);
    expect(json['inputBlockReason']).toBe('paused');
    expect(json['audioLoops']).toEqual([
      { channel: 'loop-gioco', label: 'Battito', owner: 'round:26:MUSIC' },
    ]);
    expect(json['recentEvents']).toEqual([
      { seq: 9, type: 'ROUND_STARTED', at: 1796000000000 },
    ]);
  });

  it('limita gli eventi a 20 anche se il server ne manda di più', () => {
    const recentEvents = Array.from({ length: 25 }, (_, index) => ({
      seq: index + 1,
      type: 'TICK',
      createdAt: 1796000000000 + index,
    }));
    const json = buildDiagnosticsExport({
      now: new Date('2026-11-30T23:59:01.007Z'),
      gameId: 1,
      round: 1,
      phase: 'WAITING',
      mode: 'QUIZ',
      audioLoops: [],
      diagnostics: { recentEvents },
    });

    expect((json['recentEvents'] as unknown[]).length).toBe(20);
  });
});
