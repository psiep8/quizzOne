import { signal } from '@angular/core';
import { GameModeBase } from '../../../shared/models/game-mode-base.class';
import { BombaApi, GameModeResult, GameModeType } from '../../../shared/models/game-mode-type';

const TURN_SECONDS = 20;
/** Ogni squadra gioca un turno: il round dura quanto le squadre in tavola. */
export const BOMBA_TURN_SECONDS = TURN_SECONDS;
/** Lettura iniziale del tabellone; il backend usa `quizzone.bomba.reading-seconds` (default 30). */
export const BOMBA_READING_SECONDS = 30;
/** Malus della prima bomba: il server manda quello vero con l'evento. */
const BOMB_PENALTY_FALLBACK = 500;
/** Quanto resta acceso lo scoppio: il tempo di vederlo, non un minuto. */
const BOOM_MS = 1600;
type ResumeOutcome = 'resumed' | 'paused' | 'cancelled' | 'failed';

/** Stato iniziale: la TV ha qualcosa da mostrare già prima del primo poll. */
function emptyState(): any {
  return {
    type: 'BOMBA',
    active: true,
    phase: 'TURN',
    prompt: '',
    cells: [],
    players: [],
    eliminated: [],
    penalties: {},
    turn: '',
    turnSeconds: TURN_SECONDS,
    secondsLeft: TURN_SECONDS,
    lastEvent: null,
  };
}

/**
 * Bomba: tabellone a turni, solo a malus.
 *
 * Il server tiene il tabellone, il turno corrente e la posizione delle bombe;
 * la TV fa polling e applica la penalità quando una squadra pesca una casella
 * falsa. La modalità non usa il timer della classe base: il tempo che conta è
 * quello del turno, deciso dal server.
 */
export class BombaMode extends GameModeBase {
  readonly type: GameModeType = 'BOMBA';
  readonly timerDuration = TURN_SECONDS;
  readonly requiresBubbles = false;
  readonly requiresBuzz = false;

  private readonly state = signal<any>(emptyState());
  private players: string[] = [];
  private act = 1;
  private pollHandle?: ReturnType<typeof setInterval>;
  private pollBusy = false;
  private startedOnce = false;
  private ended = false;
  private lastEventSeq = 0;
  /**
   * Scoppio acceso in TV. Vive da quando l'evento arriva qui e non si confronta
   * con `event.at`: l'orologio della TV può essere avanti o indietro di ore.
   */
  private readonly boom = signal<{ player: string; label: string } | null>(null);
  private boomHandle?: ReturnType<typeof setTimeout>;
  /** Cresce a ogni salvataggio: una scrittura vecchia non deve tornare indietro. */
  private revision = 0;
  /** Tabellone chiesto durante l'intro TV: il server resta in pausa. */
  private preloadPromise?: Promise<void>;
  private preloaded = false;
  /** L'apertura è stata annullata mentre il tabellone arrivava. */
  private preloadCancelled = false;

  /**
   * Prepara il tabellone mentre la TV fa l'intro. Il server parte in pausa,
   * così la lettura dei 30 secondi comincia solo al vero via del round.
   */
  preload(): Promise<void> {
    if (this.preloadCancelled) return Promise.resolve();
    if (!this.preloadPromise) this.preloadPromise = this.runPreload();
    return this.preloadPromise;
  }

  private async runPreload(): Promise<void> {
    this.players = [...(this.config.activePlayers ?? [])];
    this.act = Number(this.payload?.act) || 1;
    const api = this.config.bomba;
    if (!api) return;

    this.timer.set(TURN_SECONDS);
    try {
      const initial = await api.start(this.players, this.act, this.config.roundIndex);
      if (this.preloadCancelled) return;
      this.applyState(initial);
      await api.pause();
      if (this.preloadCancelled) return;
      this.preloaded = true;
      this.emitCheckpoint();
    } catch (error) {
      // L'apertura normale riprova: il preload non deve fermare il round.
      console.error('Bomba: tabellone non preriscaldato', error);
      this.preloaded = false;
      this.startedOnce = false;
    }
  }

  protected onInitialize(): void {
    this.preloadPromise = undefined;
    this.preloaded = false;
    this.preloadCancelled = false;
    // La factory chiama initialize() prima di setConfig(): i giocatori veri
    // vanno letti in onStart, quando la configurazione è già disponibile.
    this.players = [];
    this.act = 1;
    this.startedOnce = false;
    this.ended = false;
    this.pollBusy = false;
    this.lastEventSeq = 0;
    this.revision = 0;
    this.clearBoom();
    this.stopPolling();
    this.state.set(emptyState());
    this.timer.set(TURN_SECONDS);
  }

  protected async onStart(): Promise<void> {
    if (this.preloadCancelled) return;
    this.players = [...(this.config.activePlayers ?? [])];
    this.act = Number(this.payload?.act) || 1;

    const api = this.config.bomba;
    if (!api) {
      console.error('Bomba: API non configurata');
      return;
    }

    if (this.preloadPromise) {
      await this.preloadPromise;
      if (this.preloadCancelled) return;
      if (this.preloaded) {
        this.preloaded = false;
        if (!this.isPaused()) {
          const outcome = await this.resumeWithRetry(api);
          if (outcome === 'cancelled') return;
          if (outcome === 'paused') {
            // Pausa della sala durante il retry: il poll aspetta onResume().
            this.startedOnce = true;
            this.startPolling();
            return;
          }
          if (outcome === 'failed') {
            // Rete ancora giù: non lasciare il round in pausa. Un nuovo start
            // sostituisce il tabellone preparato e riparte dalla lettura.
            console.warn('Bomba: il via riparte da un tabellone nuovo');
            await this.startFreshRound(api);
            if (this.preloadCancelled) return;
            this.startPolling();
            return;
          }
        }
        this.startedOnce = true;
        this.startPolling();
        return;
      }
    }

    await this.startFreshRound(api);
    if (!this.preloadCancelled) this.startPolling();
  }

  /** Un solo start del round, con lo stesso messaggio d'errore in ogni percorso. */
  private async startFreshRound(api: BombaApi): Promise<void> {
    this.timer.set(TURN_SECONDS);
    this.startedOnce = false;
    try {
      const initial = await api.start(this.players, this.act, this.config.roundIndex);
      if (this.preloadCancelled) return;
      this.startedOnce = true;
      this.applyState(initial);
      this.emitCheckpoint();
    } catch (error) {
      console.error('Bomba: impossibile avviare il round', error);
      this.state.set({
        ...this.state(),
        active: false,
        error: 'Impossibile avviare Bomba: servono almeno 2 squadre collegate.',
      });
    }
  }

  /** Un errore di rete al via non deve lasciare il server in pausa. */
  private async resumeWithRetry(api: BombaApi): Promise<ResumeOutcome> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (this.preloadCancelled) return 'cancelled';
      if (this.isPaused()) return 'paused';
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
        if (this.preloadCancelled) return 'cancelled';
        if (this.isPaused()) return 'paused';
      }
      try {
        await api.resume();
        if (this.preloadCancelled) return 'cancelled';
        if (this.isPaused()) {
          // La pausa è arrivata mentre il resume era in volo: il server deve
          // restare fermo come la sala.
          try {
            await api.pause();
          } catch (error) {
            console.warn('Bomba: pausa non confermata dopo il resume', error);
          }
          return 'paused';
        }
        return 'resumed';
      } catch (error) {
        lastError = error;
      }
    }
    console.error('Bomba: il via non ha ripreso il round', lastError);
    return 'failed';
  }

  /**
   * Riprende il round Bomba senza ripartire da zero.
   *
   * <p>Il tabellone, il turno e la scadenza sono già sul server: qui si adotta
   * solo la sequenza di eventi che la TV precedente aveva applicato, così la
   * penalità di una bomba non viene addebitata due volte. Un evento con
   * sequenza più alta (arrivato durante il refresh) viene invece applicato.</p>
   */
  restore(secondsLeft: number, snapshot?: unknown): void {
    if (!this.config.bomba) {
      throw new Error('Stato Bomba non ripristinabile');
    }
    const checkpoint = snapshot as { revision?: number; state?: { lastEventSeq?: number } } | null | undefined;
    const revision = checkpoint ? Number(checkpoint.revision) : 0;
    const applied = checkpoint ? Number(checkpoint.state?.lastEventSeq) : 0;
    // Senza checkpoint si riparte da zero eventi: al massimo la penalità
    // dell'ultima bomba viene riaddebitata una volta, ma il round non si perde.
    if (checkpoint && (!Number.isSafeInteger(revision) || revision <= 0)) {
      throw new Error('Stato Bomba non ripristinabile');
    }
    if (!Number.isSafeInteger(applied) || applied < 0) {
      throw new Error('Stato Bomba non ripristinabile');
    }

    this.players = [...(this.config.activePlayers ?? [])];
    this.act = Number(this.payload?.act) || 1;
    this.revision = revision;
    this.lastEventSeq = applied;
    this.startedOnce = true;
    this.ended = false;
    this.revealed.set(false);
    this.isActive.set(true);
    this.isPaused.set(false);

    this.clearBoom();

    const remaining = Math.max(0, Math.round(Number(secondsLeft) || 0));
    this.timer.set(remaining);
    this.config.onTimerTick?.(remaining);
    this.startPolling();
  }

  /** Salva la sequenza applicata: serve a non raddoppiare una penalità al refresh. */
  private emitCheckpoint(): void {
    const save = this.config.onTvCheckpoint;
    if (!save || this.ended) return;
    this.revision++;
    save({ type: this.type, revision: this.revision, state: { lastEventSeq: this.lastEventSeq } });
  }

  protected override startTimer(): void {
    // Il timer del turno è quello del server: niente setInterval locale.
  }

  protected onPause(): void {
    void this.config.bomba?.pause();
  }

  protected onResume(): void {
    void this.config.bomba?.resume();
    void this.poll();
  }

  protected onStop(): void {
    this.stopPolling();
    this.clearBoom();
    this.preloadCancelled = true;
    this.preloaded = false;
    // Niente reset da qui: una chiamata asincrona potrebbe arrivare dopo lo
    // start del round successivo e cancellarlo. Anche runPreload non resetta:
    // se la risposta arriva dopo l'annullamento, la ignora. Il prossimo start
    // sostituisce il tabellone preparato.
  }

  protected onCleanup(): void {
    this.stopPolling();
    // Una modalità chiusa deve ignorare anche un preload ancora in volo.
    this.preloadCancelled = true;
    // Non resettare da qui: un reset HTTP potrebbe arrivare dopo lo start del
    // round successivo e cancellarlo. Il prossimo start rimpiazza lo stato.
    this.state.set(emptyState());
    this.revision = 0;
  }

  protected onTimeout(): void {
    // La fine arriva dallo stato del backend, non dal timer locale.
  }

  private startPolling(): void {
    this.stopPolling();
    this.pollHandle = setInterval(() => void this.poll(), 400);
    void this.poll();
  }

  private stopPolling(): void {
    if (this.pollHandle) {
      clearInterval(this.pollHandle);
      this.pollHandle = undefined;
    }
  }

  private async poll(): Promise<void> {
    if (this.pollBusy || this.ended || this.isPaused() || !this.startedOnce) {
      return;
    }

    const api = this.config.bomba;
    if (!api) return;

    this.pollBusy = true;
    try {
      this.applyState(await api.state());
    } catch (error) {
      // Un poll perso non deve fermare la partita: il prossimo recupera.
      console.warn('Bomba: stato non disponibile', error);
    } finally {
      this.pollBusy = false;
    }
  }

  private applyState(next: any): void {
    if (!next) return;

    this.state.set(next);
    const seconds = Math.max(0, Math.round(Number(next.secondsLeft) || 0));
    this.timer.set(seconds);
    this.config.onTimerTick?.(seconds);

    const event = next.lastEvent;
    const seq = Number(event?.seq) || 0;
    if (seq > this.lastEventSeq) {
      this.lastEventSeq = seq;
      // Bomba scelta o turno scaduto: la penalità arriva subito con l'evento e
      // si scala dal totale anche sotto zero. Gli esiti restano nascosti.
      if (event?.kind === 'bomb') {
        this.config.playBombExplosion?.();
        this.showBoom(event);
      }
      if ((event?.kind === 'bomb' || event?.kind === 'eliminated') && event?.player) {
        this.config.onAnswerReceived?.({
          playerName: String(event.player),
          points: -(Number(event.penalty) || BOMB_PENALTY_FALLBACK),
          isCorrect: false,
        });
      }
      // Anche un evento senza punti avanza la sequenza: il checkpoint resta
      // allineato e al refresh non si riapplica nulla.
      this.emitCheckpoint();
    }

    if (next.active === false && !this.ended) {
      this.ended = true;
      this.stopPolling();
      this.revealed.set(true);
      this.config.onTimerEnd?.();
    }
  }

  /**
   * N-30: lo scoppio resta acceso 1,6 s da quando l'evento arriva alla TV.
   * L'istante del server non entra nel conto: l'orologio della TV non è
   * affidabile e poteva spegnere lo scoppio subito o non spegnerlo mai.
   */
  private showBoom(event: any): void {
    this.clearBoom();
    this.boom.set({ player: String(event.player ?? ''), label: String(event.label ?? '') });
    this.boomHandle = setTimeout(() => {
      this.boomHandle = undefined;
      this.boom.set(null);
    }, BOOM_MS);
  }

  private clearBoom(): void {
    if (this.boomHandle) {
      clearTimeout(this.boomHandle);
      this.boomHandle = undefined;
    }
    this.boom.set(null);
  }

  getDisplayData(): any {
    return {
      ...this.state(),
      type: 'BOMBA',
      isReading: this.isReading(),
      revealed: this.revealed(),
      correctAnswer: null,
      boom: this.boom(),
    };
  }

  protected onBuzz(_playerName: string): void {}

  protected onAnswer(_playerName: string, _answer: any, _result: any): void {}

  protected onConfirmCorrect(_result: GameModeResult): void {}

  protected onConfirmWrong(_result: GameModeResult): void {}

  protected validateAnswer(answer: any): any {
    return { isCorrect: false, points: 0, answer };
  }

  protected calculatePoints(): number {
    return 0;
  }
}
