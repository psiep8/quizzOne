/**
 * Cronometro del setup del telefono, acceso solo con `?diag=1`.
 *
 * <p>Registra quattro traguardi — nome, colore, prova, pronto — con i
 * millisecondi dall'apertura della pagina. Non contiene il nome della squadra
 * né altri dati personali: su `window.__quizzoneSetup` finiscono solo passo e
 * tempo, così i test Playwright possono prendere la mediana fino a PRONTO
 * senza leggere nulla di chi gioca.</p>
 */
export type SetupStep = 'nome' | 'colore' | 'prova' | 'pronto';

export interface SetupSample {
  step: SetupStep;
  ms: number;
}

export class SetupTiming {
  private readonly startedAt: number;
  private readonly marks: SetupSample[] = [];

  constructor(
    readonly enabled: boolean,
    private readonly now: () => number = () => Date.now(),
  ) {
    this.startedAt = this.now();
  }

  mark(step: SetupStep): void {
    if (!this.enabled) return;
    this.marks.push({ step, ms: Math.max(0, this.now() - this.startedAt) });
    const target = typeof window === 'undefined' ? null : (window as any);
    if (target) target.__quizzoneSetup = this.snapshot();
  }

  snapshot(): SetupSample[] {
    return this.marks.map((mark) => ({ ...mark }));
  }
}
