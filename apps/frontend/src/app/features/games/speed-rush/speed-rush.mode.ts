import { signal } from '@angular/core';
import { GameModeBase } from '../../../shared/models/game-mode-base.class';
import { GameModeResult, GameModeType } from '../../../shared/models/game-mode-type';
import { GAME_TIMINGS } from '../../../shared/models/game-timings';

interface Lane {
  playerName: string;
  progress: number;
  finished: boolean;
  position: number | null;
  streak: number;
  multiplier: number;
  /** Millisecondi dal via, valorizzati solo all'arrivo. */
  finishedAt: number | null;
}

/** NF-03: la corsa non ha più una durata fissa da 90 s. */
export const SPEED_RUSH_SAFETY_SECONDS = GAME_TIMINGS.SPEED_RUSH.safetySeconds;
export const SPEED_RUSH_COUNTDOWN_SECONDS = GAME_TIMINGS.SPEED_RUSH.countdownSeconds;
export const SPEED_RUSH_ROUND_SECONDS = SPEED_RUSH_SAFETY_SECONDS + SPEED_RUSH_COUNTDOWN_SECONDS;

/**
 * Speed Rush: corsie sulla TV, microprove sul telefono.
 *
 * La TV non calcola più avanzamento, arrivi o punti: riceve gli eventi
 * `SPEED_RUSH_PROGRESS` e `SPEED_RUSH_RESULT` dal server e li applica. Anche
 * il cronometro viene dal server: 150 s di rete di sicurezza senza arrivi,
 * poi 20 s di conto alla rovescia al primo arrivo.
 */
export class SpeedRushMode extends GameModeBase {
  readonly type: GameModeType = 'SPEED_RUSH';
  readonly timerDuration = SPEED_RUSH_SAFETY_SECONDS;
  readonly requiresBubbles = false;
  readonly requiresBuzz = false;

  private lanes = signal<Lane[]>([]);
  private results = signal<any[]>([]);
  private pointsApplied = false;
  private finishing = false;
  private clockStarted = false;
  private countdownActive = false;
  private deadlineAt = 0;
  private countdownEndsAt = 0;
  private finishedCount = 0;
  private pausedRemainingMs = 0;
  private lastNotifiedSecond = -1;
  private speedClockInterval?: ReturnType<typeof setInterval>;
  private finishRetry?: ReturnType<typeof setTimeout>;

  protected onInitialize(): void {
    this.stopSpeedClock();
    this.lanes.set(this.emptyLanes());
    this.results.set([]);
    this.pointsApplied = false;
    this.finishing = false;
    this.clockStarted = false;
    this.countdownActive = false;
    this.deadlineAt = 0;
    this.countdownEndsAt = 0;
    this.finishedCount = 0;
    this.pausedRemainingMs = 0;
    this.lastNotifiedSecond = -1;
    this.timer.set(this.timerDuration);
  }

  protected async onStart(): Promise<void> {
    this.stopSpeedClock();
    this.lanes.set(this.emptyLanes());
    this.results.set([]);
    this.pointsApplied = false;
    this.finishing = false;
    this.clockStarted = false;
    this.countdownActive = false;
    this.deadlineAt = 0;
    this.countdownEndsAt = 0;
    this.finishedCount = 0;
    this.pausedRemainingMs = 0;
    this.lastNotifiedSecond = -1;
    // F-32: la corsa è aperta, ma il cronometro parte alla prima risposta.
    this.timer.set(SPEED_RUSH_SAFETY_SECONDS);
    this.config.onTimerTick?.(this.timer());
    try {
      const summary = await this.config.startSpeedRush?.(this.config.activePlayers ?? []);
      this.applySummary(summary);
    } catch (error) {
      console.warn('Speed Rush: sessione server non aperta', error);
    }
    this.isReading.set(false);
    this.isActive.set(true);
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }

  protected onPause(): void {
    if (this.clockStarted && this.deadlineAt > 0) {
      this.pausedRemainingMs = Math.max(0, this.deadlineAt - this.now());
    }
    this.stopSpeedClock();
  }

  protected onResume(): void {
    // La base riaccende il timer a 1 s: qui comanda solo il cronometro server.
    this.stopTimer();
    if (this.clockStarted) {
      const remaining = Math.max(0, this.pausedRemainingMs);
      this.pausedRemainingMs = 0;
      if (this.deadlineAt > 0 || remaining > 0) {
        this.deadlineAt = this.now() + remaining;
      }
      this.startSpeedClock();
    }
  }

  protected onStop(): void {
    this.stopSpeedClock();
  }

  protected onCleanup(): void {
    this.stopSpeedClock();
    this.lanes.set([]);
  }

  protected onTimeout(): void {
    void this.finishRace();
  }

  handlePartyEvent(event: any): void {
    if (event?.action === 'SPEED_RUSH_RESULT') {
      this.applyServerResults(Array.isArray(event.results) ? event.results : []);
      return;
    }
    if (event?.action === 'SPEED_RUSH_PROGRESS') this.applyProgress(event);
  }

  private applyProgress(event: any): void {
    if (!event?.playerName) return;
    const now = this.now();
    const hasServerTiming = this.hasServerTiming(event);
    if (hasServerTiming) {
      this.applyEventTiming(event, now);
    } else if (!this.clockStarted) {
      // Compatibilità con eventi senza campi tempo: rete di sicurezza 150 s.
      this.clockStarted = true;
      this.countdownActive = false;
      this.countdownEndsAt = 0;
      this.deadlineAt = now + SPEED_RUSH_SAFETY_SECONDS * 1000;
      this.timer.set(SPEED_RUSH_SAFETY_SECONDS);
      this.config.onTimerTick?.(this.timer());
    }
    if (!hasServerTiming && event.finished && !this.countdownActive) {
      // Conto alla rovescia solo al primo arrivo e solo se non è già partito.
      this.countdownActive = true;
      this.countdownEndsAt = now + SPEED_RUSH_COUNTDOWN_SECONDS * 1000;
      this.deadlineAt = this.countdownEndsAt;
    }
    if (event.finishedCount != null) {
      this.finishedCount = Math.max(0, Number(event.finishedCount) || 0);
    } else if (event.finished && event.position != null) {
      this.finishedCount = Math.max(this.finishedCount, Number(event.position) || 0);
    }
    const key = String(event.playerName).trim().toLowerCase();
    this.lanes.update((lanes) => lanes.map((lane) => {
      if (lane.playerName.trim().toLowerCase() !== key) return lane;
      return {
        ...lane,
        progress: Math.max(0, Math.min(100, Number(event.progress) || 0)),
        streak: Math.max(0, Number(event.streak) || 0),
        multiplier: Math.max(1, Number(event.multiplier) || 1),
        finished: !!event.finished,
        position: event.position == null ? null : Number(event.position),
        finishedAt: event.finishedAt == null ? null : Number(event.finishedAt),
      };
    }));
    this.syncClock();
    if (this.clockStarted && this.deadlineAt > 0 && !this.pointsApplied) {
      this.startSpeedClock();
    }
  }

  private applyEventTiming(event: any, now: number): void {
    const started = event.clockStarted === undefined
      ? Number(event.deadlineAt) > 0 || !!event.finished || this.clockStarted
      : !!event.clockStarted;
    if (!started) {
      this.clockStarted = false;
      this.countdownActive = false;
      this.countdownEndsAt = 0;
      this.deadlineAt = 0;
      return;
    }
    this.clockStarted = true;
    const eventDeadline = Number(event.deadlineAt);
    const eventCountdownEnds = Number(event.countdownEndsAt);
    if (event.countdownActive === true) {
      if (!this.countdownActive || this.countdownEndsAt <= 0) {
        this.countdownActive = true;
        this.countdownEndsAt = eventCountdownEnds > 0
          ? eventCountdownEnds
          : (eventDeadline > 0 ? eventDeadline : now + SPEED_RUSH_COUNTDOWN_SECONDS * 1000);
      }
      // Il conto parte una volta sola: un secondo arrivato non lo azzera né
      // lo allunga. Dopo una pausa il server manda lo stesso fine spostato.
      this.deadlineAt = this.countdownEndsAt;
      if (eventCountdownEnds > this.countdownEndsAt && this.isPaused()) {
        this.countdownEndsAt = eventCountdownEnds;
        this.deadlineAt = eventCountdownEnds;
      }
    } else if (!this.countdownActive) {
      this.countdownEndsAt = 0;
      if (eventDeadline > 0) {
        this.deadlineAt = eventDeadline;
      } else if (Number(event.remainingMs) > 0) {
        this.deadlineAt = now + Number(event.remainingMs);
      } else if (this.deadlineAt <= 0) {
        this.deadlineAt = now + SPEED_RUSH_SAFETY_SECONDS * 1000;
      }
    }
  }

  private applySummary(summary: any): void {
    if (!summary || typeof summary !== 'object') return;
    const players: any[] = Array.isArray(summary.players) ? summary.players : [];
    if (players.length) {
      const lanes = players
        .filter((row: any) => row && typeof row.playerName === 'string' && row.playerName.trim())
        .map((row: any): Lane => ({
          playerName: String(row.playerName),
          progress: Math.max(0, Math.min(100, Number(row.progress) || 0)),
          finished: !!row.finished,
          position: row.position == null ? null : Number(row.position),
          streak: Math.max(0, Number(row.streak) || 0),
          multiplier: Math.max(1, Number(row.multiplier) || 1),
          finishedAt: row.finishedAt == null ? null : Number(row.finishedAt),
        }));
      this.lanes.set(this.mergeActivePlayers(lanes));
    }
    if (!this.hasServerTiming(summary)) return;
    const now = this.now();
    const started = summary.clockStarted !== undefined
      ? !!summary.clockStarted
      : Number(summary.deadlineAt) > 0;
    if (!started) {
      this.clockStarted = false;
      this.countdownActive = false;
      this.countdownEndsAt = 0;
      this.deadlineAt = 0;
      this.stopSpeedClock();
      this.setTimer(SPEED_RUSH_SAFETY_SECONDS);
      return;
    }
    this.clockStarted = true;
    this.finishedCount = Math.max(0, Number(summary.finishedCount) || this.finishedCount);
    const deadline = Number(summary.deadlineAt);
    if (deadline > 0) {
      this.deadlineAt = deadline;
    } else if (Number(summary.remainingMs) > 0) {
      this.deadlineAt = now + Number(summary.remainingMs);
    }
    const countdownActive = !!summary.countdownActive;
    this.countdownActive = countdownActive;
    if (countdownActive) {
      const ends = Number(summary.countdownEndsAt);
      this.countdownEndsAt = ends > 0 ? ends : (Number(summary.deadlineAt) || now + SPEED_RUSH_COUNTDOWN_SECONDS * 1000);
      this.deadlineAt = this.countdownEndsAt;
    } else {
      this.countdownEndsAt = Number(summary.countdownEndsAt) > 0 ? Number(summary.countdownEndsAt) : 0;
    }
    this.syncClock();
    this.startSpeedClock();
  }

  private hasServerTiming(source: any): boolean {
    if (!source || typeof source !== 'object') return false;
    return ['serverNow', 'clockStarted', 'remainingMs', 'countdownActive', 'countdownEndsAt']
      .some((key) => source[key] !== undefined && source[key] !== null);
  }

  private now(): number {
    return this.config.serverNow?.() ?? Date.now();
  }

  private syncClock(): void {
    if (!this.clockStarted || this.deadlineAt <= 0 || this.pointsApplied) return;
    const remainingMs = this.deadlineAt - this.now();
    const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
    this.setTimer(seconds);
  }

  private setTimer(seconds: number): void {
    if (seconds === this.lastNotifiedSecond) return;
    this.lastNotifiedSecond = seconds;
    this.timer.set(seconds);
    this.config.onTimerTick?.(seconds);
  }

  private startSpeedClock(): void {
    if (this.speedClockInterval) return;
    this.syncClock();
    this.speedClockInterval = setInterval(() => {
      if (!this.clockStarted || this.isPaused() || this.pointsApplied) return;
      if (this.deadlineAt <= 0) return;
      const remainingMs = this.deadlineAt - this.now();
      if (remainingMs <= 0) {
        this.setTimer(0);
        this.stopSpeedClock();
        void this.finishRace();
        return;
      }
      this.setTimer(Math.max(0, Math.ceil(remainingMs / 1000)));
    }, 200);
  }

  private stopSpeedClock(): void {
    if (this.speedClockInterval) {
      clearInterval(this.speedClockInterval);
      this.speedClockInterval = undefined;
    }
    if (this.finishRetry) {
      clearTimeout(this.finishRetry);
      this.finishRetry = undefined;
    }
  }

  /**
   * Chiede al server la graduatoria finale. Il server è l'unica fonte dei
   * punti: se la chiamata fallisce si ritenta, senza ripiegare su un calcolo
   * locale che sarebbe di nuovo falsificabile.
   */
  private async finishRace(): Promise<void> {
    if (this.pointsApplied || this.finishing) return;
    this.finishing = true;

    try {
      const results = await this.config.finishSpeedRush?.();
      if (!results) {
        this.finishing = false;
        this.finishRetry = setTimeout(() => void this.finishRace(), 1000);
        return;
      }
      this.applyServerResults(results);
    } catch {
      this.finishing = false;
      this.finishRetry = setTimeout(() => void this.finishRace(), 1000);
    }
  }

  private applyServerResults(results: any[]): void {
    if (this.pointsApplied) return;
    this.pointsApplied = true;
    this.finishing = true;
    this.stopSpeedClock();
    this.results.set(Array.isArray(results) ? results : []);
    // F-31: il riepilogo sostituisce la pista appena il server chiude la corsa.
    this.revealed.set(true);

    for (const result of Array.isArray(results) ? results : []) {
      const playerName = String(result?.playerName ?? '').trim();
      if (!playerName) continue;
      // I punti negativi dell'ultimo posto sono punti veri: non si azzerano.
      const points = Number(result.points) || 0;
      this.config.onAnswerReceived?.({
        playerName,
        points,
        isCorrect: points > 0,
      });
    }
    // NF-03: se arrivano tutti la gara chiude subito il round TV.
    this.config.onRoundEnded?.();
  }

  /**
   * Riprende la corsa senza checkpoint: il server tiene la sessione, quindi le
   * corsie e il conto alla rovescia si rileggono da lì (`start` è idempotente
   * sullo stesso round).
   */
  restore(secondsLeft: number, _snapshot?: unknown): void {
    this.stopSpeedClock();
    this.pointsApplied = false;
    this.finishing = false;
    this.clockStarted = false;
    this.countdownActive = false;
    this.countdownEndsAt = 0;
    this.deadlineAt = 0;
    this.finishedCount = 0;
    this.pausedRemainingMs = 0;
    this.lastNotifiedSecond = -1;
    this.results.set([]);
    this.revealed.set(false);
    this.lanes.set(this.emptyLanes());

    const seconds = Number.isFinite(Number(secondsLeft))
      ? Math.max(0, Math.min(SPEED_RUSH_ROUND_SECONDS, Math.round(Number(secondsLeft))))
      : SPEED_RUSH_SAFETY_SECONDS;
    this.clockStarted = true;
    this.timer.set(seconds);
    this.lastNotifiedSecond = seconds;
    this.config.onTimerTick?.(seconds);
    this.deadlineAt = this.now() + seconds * 1000;
    this.isActive.set(true);
    this.isPaused.set(false);
    // Se il tempo è già finito il primo tick chiude la corsa chiedendo al server.
    this.startSpeedClock();
    void this.refreshLanes();
  }

  /** Corsie autoritative dal server: dopo un refresh la TV non le ha più in memoria. */
  private async refreshLanes(): Promise<void> {
    try {
      const summary = await this.config.startSpeedRush?.(this.config.activePlayers ?? []);
      this.applySummary(summary);
      if (summary && (summary.active === false || summary.finished === true)) {
        if (Array.isArray(summary.results)) {
          this.applyServerResults(summary.results);
        } else {
          void this.finishRace();
        }
      }
    } catch {
      // Senza server restano le corsie vuote: il primo evento le riempie.
    }
  }

  /** Chi si è unito durante il refresh deve comunque avere la sua corsia. */
  private mergeActivePlayers(lanes: Lane[]): Lane[] {
    const known = new Set(lanes.map((lane) => lane.playerName.trim().toLowerCase()));
    const missing = (this.config.activePlayers ?? [])
      .filter((name) => name && !known.has(name.trim().toLowerCase()))
      .map((playerName) => ({
        playerName,
        progress: 0,
        finished: false,
        position: null,
        streak: 0,
        multiplier: 1,
        finishedAt: null,
      }));
    return [...lanes, ...missing];
  }

  private emptyLanes(): Lane[] {
    return (this.config.activePlayers ?? []).map((playerName) => ({
      playerName,
      progress: 0,
      finished: false,
      position: null,
      streak: 0,
      multiplier: 1,
      finishedAt: null,
    }));
  }

  protected onBuzz(_playerName: string): void {}

  protected onAnswer(_playerName: string, _answer: any, _result: any): void {}

  protected onConfirmCorrect(_result: GameModeResult): void {}

  protected onConfirmWrong(_result: GameModeResult): void {}

  protected validateAnswer(answer: any, _timeMs: number): any {
    return { isCorrect: !!answer, points: 0 };
  }

  protected calculatePoints(_isCorrect: boolean, _elapsedMs: number): number {
    return 0;
  }

  getDisplayData() {
    return {
      question: this.payload?.question ?? 'Speed Rush!',
      lanes: [...this.lanes()].sort((a, b) => {
        if (a.finished !== b.finished) return a.finished ? -1 : 1;
        if (a.finished && b.finished) {
          return (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER);
        }
        return b.progress - a.progress;
      }),
      isReading: this.isReading(),
      revealed: this.revealed(),
      /** N-33: la griglia resta fino alla prima risposta, poi parte la corsa. */
      started: this.clockStarted,
      countdownActive: this.countdownActive,
      clockStarted: this.clockStarted,
      finishedCount: this.finishedCount,
      results: this.results(),
      correctAnswer: null,
    };
  }
}
