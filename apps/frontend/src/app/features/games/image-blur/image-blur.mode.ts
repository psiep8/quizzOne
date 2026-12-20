

import {signal} from '@angular/core';
import {GameModeBase} from '../../../shared/models/game-mode-base.class';
import {GAME_TIMINGS} from '../../../shared/models/game-timings';
import {GameModeResult, GameModeType} from '../../../shared/models/game-mode-type';
import {IMAGE_BLUR_MANCHE_POINTS} from '../../../shared/models/scoring-rules';

interface ImageBlurManche {
  manche?: number;
  imageUrl?: string;
  fallbackImageUrl?: string;
  imageFallback?: boolean;
  correctAnswer?: string;
  clues?: string[];
  points?: number;
  ambito?: number;
  ambitoNome?: string;
  categoryLabel?: string;
}

export class ImageBlurMode extends GameModeBase {
  readonly type: GameModeType = 'IMAGE_BLUR';
  /** Ogni manche dura 45 secondi: un indizio ogni 15. */
  readonly timerDuration = GAME_TIMINGS.IMAGE_BLUR.seconds;
  /** Quattro manche da 45 s più 8 s di reveal ciascuna. */
  readonly roundSeconds = GAME_TIMINGS.IMAGE_BLUR.manches
    * (GAME_TIMINGS.IMAGE_BLUR.seconds + GAME_TIMINGS.IMAGE_BLUR.revealSeconds);
  readonly requiresBubbles = false;
  readonly requiresBuzz = true;

  private currentBlur = signal<number>(40);
  private blurInterval?: any;
  private blurElapsedSeconds = 0;

  /** Indizi biografici: uno ogni dieci secondi, senza svelare il nome. */
  private clues: string[] = [];
  private clueIndex = signal(0);
  private clueInterval?: any;

  private basePayload: any = {};
  private manches: ImageBlurManche[] = [];
  private mancheIndex = signal(0);
  /** Chi ha indovinato la manche: la TV lo mostra accanto alla soluzione. */
  private lastWinner = signal<string | null>(null);

  protected onInitialize(): void {
    this.basePayload = { ...(this.payload ?? {}) };
    const raw = Array.isArray(this.payload?.manches) ? this.payload.manches : [];
    this.manches = raw.length ? raw : [this.basePayload];
    this.lastWinner.set(null);
    this.applyManche(0);
  }

  /** Attiva una manche: foto, indizi e tetto punti cambiano insieme. */
  private applyManche(index: number): void {
    const safe = Math.max(0, Math.min(this.manches.length - 1, index));
    this.mancheIndex.set(safe);
    const manche = this.manches[safe] ?? {};
    this.payload = { ...this.basePayload, ...manche };
    this.currentBlur.set(40);
    this.blurElapsedSeconds = 0;
    this.clues = Array.isArray(manche.clues)
      ? manche.clues.map((clue: any) => String(clue)).filter((clue: string) => clue.length > 0)
      : [];
    this.clueIndex.set(0);
  }

  /** Scalda la foto della manche dopo: al cambio non si vede il segnaposto. */
  private preloadNext(index: number): void {
    const next = this.manches[index + 1];
    const url = String(next?.imageUrl || next?.fallbackImageUrl || '');
    if (!url || typeof Image === 'undefined') return;
    const img = new Image();
    img.src = url;
  }

  /**
   * Soluzione della manche in corso. Il payload del round resta fermo alla
   * prima: la TV la usa per il giudizio della regia, non per i telefoni.
   */
  currentSolution(): string {
    return String(this.payload?.correctAnswer ?? '');
  }

  /** True finché ci sono altre manche dopo quella corrente. */
  hasNextManche(): boolean {
    return this.mancheIndex() + 1 < this.manches.length;
  }

  /** Passa alla manche successiva senza chiudere il round. */
  nextManche(): void {
    if (!this.hasNextManche()) return;
    this.stopBlurEffect();
    this.stopClueEffect();
    this.applyManche(this.mancheIndex() + 1);
    this.preloadNext(this.mancheIndex());
    this.lastWinner.set(null);
    this.revealed.set(false);
    this.buzzedPlayer.set(null);
    this.isActive.set(true);
    this.isPaused.set(false);
    this.timer.set(this.timerDuration);
    this.startTimer();
    this.startBlurEffect();
    this.startClueEffect();
    this.setQuestionOpen(true);
    this.saveCheckpoint();
  }

  protected async onStart(): Promise<void> {
    
    await this.runPreGameSequence(10000);
    // La foto dopo si scalda a round avviato: durante l'ingresso in scena la
    // decodifica della foto corrente basta e avanza per il budget frame.
    this.preloadNext(this.mancheIndex());
    this.startBlurEffect();
    this.startClueEffect();
    this.saveCheckpoint();
    this.setQuestionOpen(true);
  }

  /**
   * Riprende il round dopo un refresh: la foto e gli indizi sono nel payload,
   * quindi bastano il punto della sfocatura e l'indizio raggiunto. Il tempo
   * passato dal salvataggio si toglie dal punto salvato, non dal cronometro.
   */
  restore(secondsLeft: number, snapshot?: unknown): void {
    const checkpoint = snapshot as { revision?: number; state?: any } | null | undefined;
    const state = checkpoint?.state ?? {};
    const savedManche = Number(state.mancheIndex);
    const savedIndex = Number.isInteger(savedManche) && savedManche >= 0 ? savedManche : 0;

    // Reveal già iniziato (conferma giusta o tempo scaduto): si torna sulla
    // manche chiusa con foto nitida e nome, senza riaprire timer o prenotazioni.
    if (String(state.phase ?? '') === 'reveal') {
      this.applyManche(savedIndex);
      this.preloadNext(this.mancheIndex());
      const winner = typeof state.revealedBy === 'string' && state.revealedBy.trim()
        ? state.revealedBy.trim()
        : null;
      this.lastWinner.set(winner);
      this.revealed.set(true);
      this.currentBlur.set(0);
      this.blurElapsedSeconds = this.timerDuration;
      this.buzzedPlayer.set(null);
      this.isActive.set(false);
      this.isPaused.set(false);
      this.timer.set(0);
      this.stopTimer();
      this.stopBlurEffect();
      this.stopClueEffect();
      this.setQuestionOpen(false);
      this.saveCheckpoint();
      return;
    }

    const savedElapsed = Number(state.blurElapsedSeconds);
    const savedAt = Number(state.savedAt);
    const elapsed = Number.isFinite(savedElapsed) && savedElapsed >= 0
      ? savedElapsed
        + (Number.isFinite(savedAt) && savedAt > 0 ? Math.max(0, (Date.now() - savedAt) / 1000) : 0)
      : 0;

    this.blurElapsedSeconds = Math.min(this.timerDuration, Math.floor(elapsed));
    this.currentBlur.set(this.blurFor(this.blurElapsedSeconds));

    // Senza indice salvato si ricava dal tempo: un checkpoint vecchio non
    // riporta indietro gli indizi già letti.
    const rawClue = Number(state.clueIndex);
    const derived = Math.floor(this.blurElapsedSeconds / GAME_TIMINGS.IMAGE_BLUR.clueEverySeconds);
    const clue = Math.max(Number.isInteger(rawClue) && rawClue >= 0 ? rawClue : 0, derived);
    this.clueIndex.set(this.clues.length ? Math.min(this.clues.length - 1, clue) : 0);

    if (savedIndex > 0) {
      this.applyManche(savedIndex);
      this.preloadNext(this.mancheIndex());
      this.blurElapsedSeconds = Math.min(this.timerDuration, Math.floor(elapsed));
      this.currentBlur.set(this.blurFor(this.blurElapsedSeconds));
      this.clueIndex.set(this.clues.length ? Math.min(this.clues.length - 1, clue) : 0);
    }

    this.lastWinner.set(null);
    this.revealed.set(false);
    this.buzzedPlayer.set(null);
    this.isActive.set(true);
    this.isPaused.set(false);
    this.timer.set(Math.max(0, Math.round(Number(secondsLeft) || 0)));
    this.startTimer();
    this.startBlurEffect();
    this.startClueEffect();
    this.setQuestionOpen(true);
  }

  /** Sfocatura per secondi trascorsi: curva non lineare, 40 → 0. */
  private blurFor(seconds: number): number {
    const progress = Math.min(1, Math.max(0, seconds / this.timerDuration));
    return Math.max(0, 40 * (1 - Math.pow(progress, 0.55)));
  }

  /** Il punto raggiunto (sfocatura, indizio e fase) per la ripresa dopo un refresh. */
  private saveCheckpoint(): void {
    this.config.onTvCheckpoint?.({
      type: this.type,
      revision: Date.now(),
      state: {
        mancheIndex: this.mancheIndex(),
        blurElapsedSeconds: this.blurElapsedSeconds,
        clueIndex: this.clueIndex(),
        phase: this.revealed() ? 'reveal' : 'play',
        revealedBy: this.revealed() ? this.lastWinner() : null,
        savedAt: Date.now(),
      },
    });
  }

  /** Durante il reveal pausa e ripresa non riaprono timer né effetti. */
  override resume(): void {
    if (this.revealed()) {
      this.isPaused.set(false);
      return;
    }
    super.resume();
  }

  protected onPause(): void {
    this.stopBlurEffect();
    this.stopClueEffect();
  }

  protected onResume(): void {
    if (this.revealed()) return;
    this.startBlurEffect();
    this.startClueEffect();
    // Risposta sbagliata o pausa finita: si torna a guardare la foto. La
    // modalità torna attiva, altrimenti dopo una pausa fra due manche il
    // telefono non può più prenotarsi.
    if (!this.buzzedPlayer() && !this.revealed()) {
      this.isActive.set(true);
      this.setQuestionOpen(true);
    }
  }

  protected onStop(): void {
    this.stopBlurEffect();
    this.stopClueEffect();
    this.currentBlur.set(0); 
    this.setQuestionOpen(false);
  }

  protected onCleanup(): void {
    this.stopBlurEffect();
    this.stopClueEffect();
    this.setQuestionOpen(false);
  }

  protected onTimeout(): void {
    // Nessuno ha indovinato: la base ha già fermato la manche; si salva il
    // reveal (senza vincitore) perché una ricarica TV lo ritrovi.
    this.lastWinner.set(null);
    this.saveCheckpoint();
  }

  protected onBuzz(_playerName: string): void {
    // Chi si prenota ha già la foto: gli indizi si fermano sul punto raggiunto.
    this.stopClueEffect();
    // Da qui si risponde: la base d'atto torna piena.
    this.setQuestionOpen(false);
    this.saveCheckpoint();
  }

  protected onAnswer(_playerName: string, _answer: any, _result: any): void {

  }

  protected onConfirmCorrect(result: GameModeResult): void {
    this.lastWinner.set(result.playerName);
    this.saveCheckpoint();
  }

  protected onConfirmWrong(_result: GameModeResult): void {
    this.lastWinner.set(null);
    this.saveCheckpoint();
  }

  protected validateAnswer(_answer: any, _timeMs: number): any {
    return {isCorrect: false};
  }

  protected calculatePoints(isCorrect: boolean, elapsedMs: number): number {
    const maxTimeMs = this.timerDuration * 1000;

    
    
    const decayRatio = Math.max(0, 1 - (elapsedMs / maxTimeMs));

    const maxPoints = Number(this.payload?.points ?? this.manches[this.mancheIndex()]?.points
      ?? IMAGE_BLUR_MANCHE_POINTS[this.mancheIndex()] ?? IMAGE_BLUR_MANCHE_POINTS[0]);
    // Stesso arrotondamento in positivo e in negativo: una risposta sbagliata
    // toglie esattamente quanto avrebbe dato quella giusta.
    const points = Math.round(maxPoints * decayRatio);
    return isCorrect ? points : -points;
  }

  

  /** Apre o chiude la domanda: la TV abbassa o rialza la base d'atto. */
  private setQuestionOpen(open: boolean): void {
    this.config.onQuestionOpenChange?.(open);
  }

  private startBlurEffect(): void {
    if (this.blurInterval) clearInterval(this.blurInterval);

    // Curva non lineare: i primi secondi tolgono più sfocatura, così la foto
    // diventa leggibile prima, ma resta velata fino agli ultimi indizi.
    this.blurInterval = setInterval(() => {
      if (this.buzzedPlayer()) return;

      this.blurElapsedSeconds = Math.min(this.timerDuration, this.blurElapsedSeconds + 1);
      this.currentBlur.set(this.blurFor(this.blurElapsedSeconds));
      if (this.blurElapsedSeconds >= this.timerDuration) this.stopBlurEffect();
    }, 1000);
  }

  private stopBlurEffect(): void {
    if (this.blurInterval) {
      clearInterval(this.blurInterval);
      this.blurInterval = undefined;
    }
  }

  private startClueEffect(): void {
    this.stopClueEffect();
    if (this.clues.length <= 1) return;

    this.clueInterval = setInterval(() => {
      if (this.buzzedPlayer()) {
        this.stopClueEffect();
        return;
      }

      const next = Math.min(this.clues.length - 1, this.clueIndex() + 1);
      if (next === this.clueIndex()) {
        this.stopClueEffect();
        return;
      }
      this.clueIndex.set(next);
      this.saveCheckpoint();
    }, GAME_TIMINGS.IMAGE_BLUR.clueEverySeconds * 1000);
  }

  private stopClueEffect(): void {
    if (this.clueInterval) {
      clearInterval(this.clueInterval);
      this.clueInterval = undefined;
    }
  }

  getDisplayData() {
    return {
      imageUrl: this.payload.imageUrl,
      // Misure della foto dal round: la TV dimensiona la cornice prima del
      // caricamento, così l'immagine non sposta la scena quando arriva.
      imageWidth: Number(this.payload.imageWidth ?? 0),
      imageHeight: Number(this.payload.imageHeight ?? 0),
      blurAmount: this.currentBlur(),
      buzzedPlayer: this.buzzedPlayer(),
      clue: this.clues[this.clueIndex()] ?? null,
      clueIndex: this.clueIndex() + 1,
      clueTotal: this.clues.length,
      manche: this.mancheIndex() + 1,
      mancheTotal: this.manches.length,
      categoryLabel: this.payload.categoryLabel ?? this.payload.ambitoNome ?? this.payload.category ?? '',
      manchePoints: Number(this.payload.points ?? IMAGE_BLUR_MANCHE_POINTS[this.mancheIndex()] ?? 0),
      correctAnswer: this.revealed() ? this.payload.correctAnswer : null,
      revealedBy: this.revealed() ? this.lastWinner() : null
    };
  }
}
