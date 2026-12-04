import { Injectable } from '@angular/core';

/**
 * Diagnostica di sala: poche tracce, con orario e stato.
 *
 * <p>N-07b (tick audio infinito), N-42 (un round non giocato) e N-43 (un
 * telefono che non risponde) non hanno una riproduzione. Il registro non
 * indovina la causa: lascia scritto <b>quando</b> è successo e <b>in che
 * stato</b> si trovava la scena, così la prossima volta in sala si legge il
 * fatto invece di ricostruirlo a memoria.</p>
 *
 * <p>La memoria è un anello di 400 voci: non cresce durante la serata. Con
 * `?diag=1` ogni voce va anche in console; senza, resta leggibile dalla
 * console con `quizzOneDiag()`.</p>
 */

export type DiagnosticArea = 'audio' | 'round' | 'input';
export type DiagnosticCode = 'N-07b' | 'N-42' | 'N-43';

export interface DiagnosticEntry {
  /** Istante della misura, in millisecondi epoch. */
  at: number;
  /** Orario locale leggibile: HH:MM:SS.mmm. */
  clock: string;
  area: DiagnosticArea;
  code: DiagnosticCode;
  message: string;
  state: Record<string, unknown>;
}

export interface DiagnosticLoopRow {
  event?: string;
  label: string;
  owner: string;
  channel?: string;
}

export const DIAGNOSTIC_LIMIT = 400;

/** I loop che devono esistere solo dentro il loro conto alla rovescia. */
const TICK_EVENTS = new Set(['tick', 'countdownTick', 'clock']);

/** Orario locale con millisecondi: due tracce dello stesso secondo restano ordinate. */
export function diagnosticClock(at: number): string {
  const date = new Date(at);
  const pad = (value: number, size = 2) => String(value).padStart(size, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(
    date.getMilliseconds(),
    3,
  )}`;
}

/**
 * N-07b — un tick acceso fuori dal suo conto alla rovescia è il «tick
 * infinito» sentito in sala. `tick` è il ticchettio della classifica e vale
 * solo mentre la classifica è a schermo; `countdownTick` e `clock` solo con la
 * domanda aperta e il tempo che scorre.
 */
export function stuckTickLoops(
  rows: readonly DiagnosticLoopRow[],
  context: { countdownActive: boolean; leaderboardVisible: boolean },
): DiagnosticLoopRow[] {
  return rows.filter((row) => {
    if (!row.event || !TICK_EVENTS.has(row.event)) return false;
    if (row.event === 'tick') return !context.leaderboardVisible;
    return !context.countdownActive;
  });
}

/** Il ticchettio è un colpo singolo, non un loop: si contano i colpi in 5 s. */
export const TICK_STORM_WINDOW_MS = 5000;
export const TICK_STORM_LIMIT = 6;

/**
 * N-07b — il tick non è un loop, quindi `stuckTickLoops` non lo vedeva mai:
 * resta acceso se i colpi continuano senza conto alla rovescia né classifica.
 * Torna il numero di colpi nella finestra, o 0 se sono legittimi.
 */
export function tickStorm(
  tickTimes: readonly number[],
  now: number,
  context: { countdownActive: boolean; leaderboardVisible: boolean },
): number {
  if (context.countdownActive || context.leaderboardVisible) return 0;
  const recent = tickTimes.filter((at) => now - at <= TICK_STORM_WINDOW_MS).length;
  return recent >= TICK_STORM_LIMIT ? recent : 0;
}

@Injectable({ providedIn: 'root' })
export class DiagnosticLog {
  private buffer: DiagnosticEntry[] = [];
  private readonly consoleMirror =
    typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('diag') === '1';

  constructor() {
    if (typeof window === 'undefined') return;
    // Strumento di sala: dalla console di TV o telefono si legge la storia.
    (window as unknown as { quizzOneDiag?: () => string }).quizzOneDiag = () => this.report();
  }

  /** Aggiunge una traccia; l'istante è iniettabile per i test. */
  record(
    area: DiagnosticArea,
    code: DiagnosticCode,
    message: string,
    state: Record<string, unknown> = {},
    at = Date.now(),
  ): DiagnosticEntry {
    const entry: DiagnosticEntry = {
      at,
      clock: diagnosticClock(at),
      area,
      code,
      message,
      state,
    };
    this.buffer.push(entry);
    if (this.buffer.length > DIAGNOSTIC_LIMIT) {
      this.buffer.splice(0, this.buffer.length - DIAGNOSTIC_LIMIT);
    }
    if (this.consoleMirror) {
      console.info(`[diagnostica ${entry.clock}] ${code} ${message}`, state);
    }
    return entry;
  }

  entries(): readonly DiagnosticEntry[] {
    return this.buffer;
  }

  /** Testo unico, una riga per traccia: `quizzOneDiag()` in console. */
  report(): string {
    if (!this.buffer.length) return 'Nessuna traccia diagnostica.';
    return this.buffer
      .map((entry) => `${entry.clock} [${entry.code}] ${entry.message} ${JSON.stringify(entry.state)}`)
      .join('\n');
  }

  clear(): void {
    this.buffer = [];
  }
}
