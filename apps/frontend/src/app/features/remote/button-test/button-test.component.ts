import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ButtonTestService, ButtonTestTeam } from '../../../core/services/button-test.service';
import { latencyTone, type LatencyTone } from '../../../shared/models/connection-quality';
import { iosConInterruttore, vibra, vibrazioneDisponibile } from '../../../core/services/haptics';

export { latencyTone };

/** Elementi sotto un punto, dal più alto al più basso (jsdom non ha elementsFromPoint). */
export function elementsUnder(x: number, y: number): HTMLElement[] {
  if (typeof document === 'undefined') return [];
  if (typeof document.elementsFromPoint === 'function') {
    return document.elementsFromPoint(x, y).filter((element): element is HTMLElement => element instanceof HTMLElement);
  }
  const single = document.elementFromPoint?.(x, y);
  return single instanceof HTMLElement ? [single] : [];
}

const CARD_LABELS = ['A', 'B', 'C'];
const PINGS = 5;
const DRAG_WINDOW_MS = 1_200;

/**
 * Prova del telefono: una sola schermata con i controlli che contano davvero.
 *
 * <p>Il collegamento parte da solo (cinque ping, mediana), la TV chiede
 * «vedi il tuo nome?», il tocco è il pulsante grande, lo schermo prova il wake
 * lock senza bloccare e la vibrazione non supportata vale come superata. Il
 * trascinamento resta perché la Timeline lo usa, ma non tiene ferma la sala:
 * dopo poco più di un secondo la prova va avanti.</p>
 *
 * <p>I passi completati vivono sul server: un telefono ricaricato riprende da
 * dove era, non ricomincia. Il server non riceve mai un nome dal client.</p>
 */
@Component({
  selector: 'app-button-test',
  standalone: true,
  templateUrl: './button-test.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './button-test.component.css',
})
export class ButtonTestComponent implements OnInit, OnDestroy {
  readonly gameId = input.required<number>();
  /** Un telefono ricaricato a metà prova lo dice in testa. */
  readonly resumed = input(false);
  /** `resumed`: la prova era già chiusa sul server, niente riepilogo da guardare. */
  readonly done = output<{ resumed: boolean }>();

  private readonly tests = inject(ButtonTestService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly steps = signal(5);
  readonly doneSteps = signal<boolean[]>([false, false, false, false, false]);
  readonly nextStep = signal(1);
  readonly latency = signal<number | null>(null);
  readonly connection = signal<'pending' | LatencyTone>('pending');
  readonly tvSeen = signal<boolean | null>(null);
  readonly touched = signal(false);
  readonly vibration = signal<'pending' | 'ok' | 'unsupported'>('pending');
  readonly wakeLock = signal<'pending' | 'ok' | 'unsupported'>('pending');
  readonly drag = signal<'pending' | 'ok'>('pending');
  readonly cards = signal([2, 0, 1]);
  readonly dragIndex = signal<number | null>(null);
  readonly dropIndex = signal<number | null>(null);
  readonly dragOffset = signal<{ x: number; y: number } | null>(null);
  readonly message = signal('');
  readonly error = signal<string | null>(null);
  readonly completing = signal(false);
  readonly cardLabels = CARD_LABELS;
  /**
   * Android ha `navigator.vibrate`; iPhone no, ma ha il tick del vero
   * interruttore qui sotto. Entrambi contano come «vibrazione presente».
   */
  readonly vibrationSupported = signal(iosConInterruttore() || vibrazioneDisponibile());
  /** iPhone: sopra TOCCA QUI c'è il vero interruttore che dà il tick. */
  readonly apticaIOS = iosConInterruttore();
  readonly tone = computed(() => latencyTone(this.latency()));
  readonly doneCount = computed(() => this.doneSteps().filter(Boolean).length);
  readonly wakeLockNote = computed(() => {
    const state = this.wakeLock();
    if (state === 'ok') return 'schermo bloccato acceso';
    if (state === 'unsupported') return 'blocco schermo non disponibile (ok)';
    return 'verifica…';
  });
  readonly vibrationNote = computed(() => {
    const state = this.vibration();
    if (state === 'ok') return 'vibra';
    if (state === 'unsupported') return 'niente vibrazione (ok)';
    return 'col primo tocco';
  });
  readonly mandatoryOk = computed(() =>
    this.touched()
    && this.tvSeen() === true
    && this.latency() !== null
    && this.connection() !== 'bad',
  );
  readonly summary = computed(() => {
    const rows: Array<{ label: string; ok: boolean }> = [
      { label: 'Tocco', ok: this.touched() },
      { label: 'La TV ti vede', ok: this.tvSeen() === true },
      { label: 'Collegamento', ok: this.connection() !== 'bad' && this.latency() !== null },
    ];
    return rows;
  });

  private stepInFlight = false;
  private finishing = false;
  private tailStarted = false;
  private dragStart: { x: number; y: number } | null = null;
  private dragTimer?: ReturnType<typeof setTimeout>;
  private summaryTimer?: ReturnType<typeof setTimeout>;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private readonly alive = { value: true };

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      this.alive.value = false;
      this.clearTimers();
    });
    this.loadMe();
    void this.measureConnection();
    void this.requestWakeLock();
  }

  ngOnDestroy(): void {
    this.clearTimers();
  }

  /** Un tocco solo: il primo arma la vibrazione, il server registra il passo. */
  touch(): void {
    if (this.touched()) return;
    this.touched.set(true);
    this.vibrate();
    void this.send(1);
  }

  answerTv(seen: boolean): void {
    this.tvSeen.set(seen);
    if (!seen) {
      this.message.set('Riapri il link dal QR e riprova: se il nome non è in TV, la TV non ti vede.');
      return;
    }
    this.message.set('');
    void this.send(2).then(() => this.tail());
  }

  /** Segnale bocciato: la sala non aspetta, ma il tavolo resta «da controllare». */
  skip(): void {
    void this.forceComplete();
  }

  retryConnection(): void {
    this.message.set('');
    this.connection.set('pending');
    void this.measureConnection();
  }

  continueAnyway(): void {
    this.message.set('Vado avanti con il segnale debole: la regia vedrà «da controllare».');
    void this.forceComplete();
  }

  startDrag(index: number, event?: PointerEvent): void {
    this.dragIndex.set(index);
    this.dropIndex.set(index);
    this.dragStart = event ? { x: event.clientX, y: event.clientY } : null;
    this.dragOffset.set({ x: 0, y: 0 });
    const target = event?.currentTarget as HTMLElement | null | undefined;
    if (event && target?.setPointerCapture) target.setPointerCapture(event.pointerId);
  }

  onDragMove(event: PointerEvent): void {
    if (this.dragIndex() === null) return;
    if (this.dragStart) {
      this.dragOffset.set({
        x: event.clientX - this.dragStart.x,
        y: event.clientY - this.dragStart.y,
      });
    }
    const index = elementsUnder(event.clientX, event.clientY)
      .map((element) => element.dataset['cardIndex'])
      .map((value) => (value === undefined ? NaN : Number(value)))
      .find((candidate) => Number.isInteger(candidate) && candidate !== this.dragIndex());
    if (index !== undefined) this.dropIndex.set(index);
  }

  endDrag(): void {
    const target = this.dropIndex();
    this.dropIndex.set(null);
    this.dragStart = null;
    this.dragOffset.set(null);
    if (target !== null) this.drop(target);
  }

  dragTransform(index: number): string | null {
    const offset = this.dragOffset();
    if (this.dragIndex() !== index || !offset) return null;
    return `translate(${offset.x}px, ${offset.y}px)`;
  }

  drop(index: number): void {
    const from = this.dragIndex();
    this.dragIndex.set(null);
    if (from === null || from === index) return;
    const next = [...this.cards()];
    const [moved] = next.splice(from, 1);
    next.splice(index, 0, moved);
    this.cards.set(next);
    if (next.every((value, position) => value === position)) {
      this.drag.set('ok');
      this.clearDragTimer();
      this.message.set('Trascinamento riuscito');
      void this.tail();
    }
  }

  private loadMe(): void {
    this.tests.me(this.gameId()).subscribe({
      next: (team) => this.applyTeam(team, true),
      error: () => this.error.set('Prova non disponibile: controlla la connessione e riprova.'),
    });
  }

  /** Cinque ping e la mediana: un picco isolato non boccia un telefono buono. */
  private async measureConnection(): Promise<void> {
    const samples: number[] = [];
    for (let index = 0; index < PINGS; index += 1) {
      const at = Date.now();
      try {
        await firstValueFrom(this.tests.ping(this.gameId(), at));
        samples.push(Math.max(0, Date.now() - at));
      } catch {
        this.connection.set('bad');
        this.message.set('Il server non risponde: avvicinati al router o passa ai dati mobili.');
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 60));
      if (!this.alive.value) return;
    }
    samples.sort((left, right) => left - right);
    const median = samples[Math.floor(samples.length / 2)];
    this.latency.set(median);
    this.connection.set(latencyTone(median) ?? 'bad');
    if ((latencyTone(median) ?? 'bad') === 'bad') {
      this.message.set('Il segnale è debole: avvicinati al router o passa ai dati mobili.');
    }
    this.cdr.detectChanges();
    await this.tail();
  }

  /**
   * Il wake lock serve a non far spegnere lo schermo: se il browser non lo
   * offre la prova non si blocca, lo dice e va avanti.
   */
  private async requestWakeLock(): Promise<void> {
    const wakeLock = (navigator as any)?.wakeLock;
    if (!wakeLock?.request) {
      this.wakeLock.set('unsupported');
      return;
    }
    try {
      await wakeLock.request('screen');
      this.wakeLock.set('ok');
    } catch {
      this.wakeLock.set('unsupported');
    }
  }

  private vibrate(): void {
    if (iosConInterruttore()) {
      // Il tick è già partito dal tocco vero sull'interruttore.
      this.vibration.set('ok');
      return;
    }
    if (!this.vibrationSupported()) {
      this.vibration.set('unsupported');
      return;
    }
    this.vibration.set(vibra(160) ? 'ok' : 'unsupported');
  }

  /**
   * Coda automatica dopo i due controlli obbligatori: vibrazione, finestra per
   * il trascinamento (facoltativo) e collegamento. Se il segnale è rosso non
   * chiude da sola: lascia RIPROVA e CONTINUA COMUNQUE.
   */
  private async tail(): Promise<void> {
    if (this.tailStarted || this.finishing || !this.alive.value) return;
    if (!this.touched() || this.tvSeen() !== true) return;
    this.tailStarted = true;

    // Il SÌ può arrivare prima del tocco: il server rifiuta il passo 2 fuori
    // ordine. Appena c'è il tocco si rimanda, o il telefono resta a 1/5.
    if (this.tvSeen() === true && this.nextStep() === 2) {
      await this.send(2);
    }

    // Tocco e SÌ possono essere ancora in volo: si aspetta che il server abbia
    // registrato i primi due passi prima di mandare il terzo.
    for (let wait = 0; this.nextStep() < 3 && wait < 150 && this.alive.value; wait += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    if (this.nextStep() < 3) {
      this.tailStarted = false;
      return;
    }
    // Il collegamento può essere ancora in volo: si aspetta la misura.
    for (let wait = 0; this.latency() === null && wait < 40 && this.alive.value; wait += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    if (this.nextStep() === 3) {
      await this.send(3, { vibrated: this.vibrationSupported() });
    }
    if (this.nextStep() === 4 && this.drag() !== 'ok') {
      await new Promise<void>((resolve) => {
        this.dragTimer = setTimeout(resolve, DRAG_WINDOW_MS);
      });
    }
    if (this.nextStep() === 4) {
      await this.send(4);
    }
    if (this.nextStep() === 5) {
      if (this.connection() === 'bad') {
        this.tailStarted = false;
        this.message.set('Il segnale è debole: avvicinati al router o passa ai dati mobili.');
        this.cdr.detectChanges();
        return;
      }
      await this.send(5, { latencyMs: this.latency() ?? 0 });
    }
    this.cdr.detectChanges();
  }

  /** Riempie i passi rimasti quando la prova va chiusa lo stesso. */
  private async forceComplete(): Promise<void> {
    if (this.finishing) return;
    this.tailStarted = true;
    for (let guard = 0; guard < 8 && this.nextStep() <= this.steps() && this.alive.value; guard += 1) {
      const step = this.nextStep();
      const ok = step === 5
        ? await this.send(5, { latencyMs: this.latency() ?? 0, flagged: true })
        : await this.send(step, step === 3 ? { vibrated: this.vibrationSupported() } : {});
      if (!ok) break;
    }
  }

  private async send(
    step: number,
    extra: { vibrated?: boolean; latencyMs?: number; flagged?: boolean } = {},
  ): Promise<boolean> {
    // Un tocco e un SÌ arrivati insieme non devono superarsi: il server accetta
    // solo il passo successivo, quindi si aspetta che il precedente sia chiuso.
    for (let wait = 0; this.stepInFlight && wait < 150 && this.alive.value; wait += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    if (this.stepInFlight || this.finishing || !this.alive.value) return false;
    if (this.doneSteps()[step - 1]) return true;
    if (step !== this.nextStep()) return false;
    this.stepInFlight = true;
    try {
      const team = await firstValueFrom(this.tests.step(this.gameId(), { step, ...extra }));
      this.applyTeam(team);
      return true;
    } catch {
      this.message.set('Passo non registrato: riprova.');
      return false;
    } finally {
      this.stepInFlight = false;
      this.cdr.detectChanges();
    }
  }

  private applyTeam(team: ButtonTestTeam & { steps?: number }, resumed = false): void {
    this.steps.set(team.steps ?? 5);
    this.doneSteps.set(team.done?.slice(0, this.steps()) ?? this.doneSteps());
    this.nextStep.set(Math.max(1, Math.min(this.steps(), Number(team.nextStep) || 1)));
    if (team.done?.[0]) this.touched.set(true);
    if (team.done?.[1]) this.tvSeen.set(true);
    if (team.done?.[2]) {
      this.vibration.set(this.vibrationSupported() ? 'ok' : 'unsupported');
    }
    if (team.done?.[3]) this.drag.set('ok');
    if (team.latencyMs >= 0) this.latency.set(team.latencyMs);
    if (team.completed) {
      this.finish(resumed);
      return;
    }
    if (this.touched() && this.tvSeen() === true) void this.tail();
  }

  /** Riepilogo per un attimo, poi la schermata Pronto. */
  private finish(resumed = false): void {
    if (this.finishing) return;
    this.finishing = true;
    if (resumed) {
      this.done.emit({ resumed: true });
      return;
    }
    this.completing.set(true);
    this.cdr.detectChanges();
    this.summaryTimer = setTimeout(() => {
      if (this.alive.value) this.done.emit({ resumed: false });
    }, 1_400);
  }

  private clearDragTimer(): void {
    if (this.dragTimer) clearTimeout(this.dragTimer);
    this.dragTimer = undefined;
  }

  private clearTimers(): void {
    this.clearDragTimer();
    if (this.summaryTimer) clearTimeout(this.summaryTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.summaryTimer = undefined;
    this.retryTimer = undefined;
  }
}
