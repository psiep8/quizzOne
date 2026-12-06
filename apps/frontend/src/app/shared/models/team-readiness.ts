import { latencyTone } from './connection-quality';

export type TeamTone = 'ready' | 'testing' | 'problem';

export interface TeamReadinessInput {
  completed?: boolean;
  flagged?: boolean;
  skipped?: boolean;
  latencyMs?: number;
}

/**
 * Il semaforo di una squadra, uguale in lobby e in regia.
 *
 * <p>Un telefono è pronto quando ha finito la prova e nessuno l'ha segnalato.
 * Un segnale oltre 400 ms o una prova saltata lo rendono «da controllare»:
 * non blocca la sala, ma il presentatore lo vede. La vibrazione non entra:
 * un iPhone che non vibra è comunque pronto.</p>
 */
export function teamReadiness(team: TeamReadinessInput): TeamTone {
  if (team.flagged || team.skipped) return 'problem';
  if (!team.completed) return 'testing';
  if (team.latencyMs !== undefined && team.latencyMs >= 0 && latencyTone(team.latencyMs) === 'bad') {
    return 'problem';
  }
  return 'ready';
}
