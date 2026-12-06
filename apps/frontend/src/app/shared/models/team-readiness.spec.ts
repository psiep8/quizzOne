import { describe, expect, it } from 'vitest';
import { teamReadiness } from './team-readiness';

describe('teamReadiness — semaforo per squadra', () => {
  it('pronta quando la prova è completa e nessuno l’ha segnalata', () => {
    expect(teamReadiness({ completed: true, latencyMs: 40 })).toBe('ready');
    expect(teamReadiness({ completed: true, latencyMs: -1 })).toBe('ready');
    expect(teamReadiness({ completed: true, latencyMs: 399 })).toBe('ready');
  });

  it('in prova finché non ha finito', () => {
    expect(teamReadiness({ completed: false })).toBe('testing');
    expect(teamReadiness({})).toBe('testing');
  });

  it('da controllare se segnalata o con segnale rosso', () => {
    expect(teamReadiness({ completed: true, flagged: true })).toBe('problem');
    expect(teamReadiness({ completed: true, skipped: true })).toBe('problem');
    expect(teamReadiness({ completed: true, latencyMs: 400 })).toBe('problem');
    expect(teamReadiness({ completed: true, latencyMs: 1_200 })).toBe('problem');
  });

  it('la vibrazione non supportata non rende la squadra un problema', () => {
    expect(teamReadiness({ completed: true, latencyMs: 30 })).toBe('ready');
  });
});
