import { signal } from '@angular/core';
import { GameModeBase } from '../../../shared/models/game-mode-base.class';
import { GameModeResult, GameModeType } from '../../../shared/models/game-mode-type';
import { environment } from '../../../core/environment/environment';

/**
 * Timeline: tutte le squadre ordinano le stesse carte, dal passato al presente.
 *
 * Gli anni non stanno nel payload (i telefoni lo ricevono): la soluzione resta
 * sul server e arriva alla TV solo al reveal.
 */
import { GAME_TIMINGS } from '../../../shared/models/game-timings';

/** Tetto del reveal: oltre questo tempo il round si chiude anche senza server. */
export const TIMELINE_REVEAL_MAX_WAIT_MS = 4000;

export class TimelineMode extends GameModeBase {
  readonly type: GameModeType = 'TIMELINE';
  readonly timerDuration = GAME_TIMINGS.TIMELINE.seconds;
  /** Un round, un timer. */
  readonly roundSeconds = GAME_TIMINGS.TIMELINE.seconds;
  readonly requiresBubbles = true;
  readonly requiresBuzz = false;

  private cards = signal<Array<{ id: number; label: string }>>([]);
  private ordered = signal<Array<{ label: string; year: number }>>([]);
  private results = signal<any[]>([]);
  private solutionReady = signal(false);
  private pointsApplied = false;
  /** FF-07: prima la linea del tempo, poi il riepilogo dei punti. */
  private recapReady = signal(false);

  protected onInitialize(): void {
    this.cards.set(this.payload?.items ?? []);
    this.ordered.set([]);
    this.results.set([]);
    this.solutionReady.set(false);
    this.pointsApplied = false;
    this.recapReady.set(false);
    this.timer.set(this.timerDuration);
  }

  protected async onStart(): Promise<void> {
    await this.runPreGameSequence(4000);
  }

  /**
   * Ripresa dopo un refresh della TV: le carte sono nel payload del round,
   * quindi si riaprono le stesse e il timer riparte dal tempo rimasto sul
   * server. Il reveal rilegge gli esiti dal backend, perciò i punti delle
   * squadre arrivate mentre la TV era offline non si perdono.
   */
  restore(secondsLeft: number): void {
    this.timer.set(Math.max(0, Math.round(Number(secondsLeft) || 0)));
    this.startTimer();
  }

  protected onPause(): void {}
  protected onResume(): void {}

  protected onStop(): void {}

  protected onCleanup(): void {
    this.cards.set([]);
    this.ordered.set([]);
    this.results.set([]);
  }

  /**
   * N-25: il riepilogo del round deve vedere i punti del reveal.
   *
   * <p>La base chiude il timer e chiama subito `onTimerEnd`: qui il reveal
   * scarica gli esiti dal server e li versa in classifica dopo, quindi il
   * riepilogo trovava tutti i delta a zero e si saltava. La chiusura del round
   * aspetta il reveal, riuscito o no.</p>
   */
  protected override handleTimeout(): void {
    this.stop();
    // FF-07: il reveal mostra prima l'ordine corretto con le date. Solo dopo
    // la pausa di lettura entrano i punti per squadra e si chiude il round.
    void this.reveal()
      .then(() => new Promise((resolve) => setTimeout(resolve, GAME_TIMINGS.TIMELINE.orderSeconds * 1000)))
      .finally(() => {
        this.recapReady.set(true);
        this.config.onTimerEnd?.();
      });
  }

  protected onTimeout(): void {
    void this.reveal();
  }

  /** Esiti dei singoli telefoni, trasmessi dal server appena rispondono. */
  handlePartyEvent(event: any): void {
    if (event?.action !== 'TIMELINE_RESULT' || !event.playerName) return;

    this.results.update((list) => [
      ...list.filter((item) => item.playerName !== event.playerName),
      {
        playerName: event.playerName,
        score: Number(event.score) || 0,
        correctPairs: Number(event.correctPairs) || 0,
        totalPairs: Number(event.totalPairs) || 0,
        correctPositions: Number(event.correctPairs) || 0,
      },
    ].sort((a, b) => b.score - a.score));
  }

  private async reveal(): Promise<void> {
    if (this.solutionReady()) return;
    this.solutionReady.set(true);

    // Mezzo secondo di margine: le ultime risposte possono essere ancora in volo.
    await new Promise((resolve) => setTimeout(resolve, 600));

    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const token = localStorage.getItem(`quizzone.session.${this.config.gameId}.TV`);
      const request = (async () => {
        const response = await fetch(`${environment.apiUrl}/games/${this.config.gameId}/timeline/reveal`, {
          headers: token ? { 'X-Session-Token': token } : {},
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Reveal non disponibile');
        return await response.json();
      })();
      const timedOut = new Promise<null>((resolve) => {
        timeoutId = setTimeout(() => {
          controller.abort();
          resolve(null);
        }, TIMELINE_REVEAL_MAX_WAIT_MS);
      });
      const data = await Promise.race([request, timedOut]);
      if (data) {
        this.ordered.set(data.items ?? []);
        this.results.set(data.results ?? []);
      }
    } catch {
      // Senza rete resta l'ordine locale: la serata non si blocca.
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }

    this.applyPoints();
  }

  /** I punti entrano in classifica una sola volta, al reveal. */
  private applyPoints(): void {
    if (this.pointsApplied) return;
    this.pointsApplied = true;

    for (const result of this.results()) {
      this.config.onAnswerReceived?.({
        playerName: result.playerName,
        points: result.score,
        isCorrect: result.score > 0,
      });
    }
  }

  protected onBuzz(_playerName: string): void {}

  protected onAnswer(_playerName: string, _answer: any, _result: any): void {}

  protected onConfirmCorrect(_result: GameModeResult): void {}

  protected onConfirmWrong(_result: GameModeResult): void {}

  protected validateAnswer(answer: any, _timeMs: number): any {
    return { isCorrect: !!answer, points: 0 };
  }

  protected calculatePoints(isCorrect: boolean, _elapsedMs: number): number {
    return isCorrect ? 0 : 0;
  }

  getDisplayData() {
    return {
      roundId: this.payload?.roundId ?? '',
      question: this.payload?.question ?? 'Metti le carte in ordine',
      items: this.cards(),
      count: this.cards().length,
      isReading: this.isReading(),
      revealed: this.revealed(),
      ordered: this.ordered(),
      results: this.recapReady() ? this.results() : [],
      recapReady: this.recapReady(),
      orderSeconds: GAME_TIMINGS.TIMELINE.orderSeconds,
      correctAnswer: null,
    };
  }
}
