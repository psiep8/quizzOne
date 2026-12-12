import { ChangeDetectionStrategy, Component, Input, OnChanges, OnDestroy, SimpleChanges, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AudioService } from '../../../core/services/audio.service';
import {
  TIME_BUZZER_PAGE_MS,
  timeBuzzerRevealPages,
  type TimeBuzzerRevealRow,
} from './time-buzzer-reveal';

/**
 * TV di Time Buzzer: cronometro bersaglio in stile carta/inchiostro,
 * tempi dei giocatori al reveal ed eliminati in evidenza.
 */
@Component({
  selector: 'app-time-buzzer',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tb-wrap" [class.is-many]="pageRows().length > 5">
      <header class="tb-head">
        <div class="tb-kicker">⏱️ TIME BUZZER</div>
        <h2 class="tb-title">MANCHE {{ displayData?.manche || 1 }} / {{ displayData?.total || 3 }}</h2>
        @if (displayData?.waitingNext && !displayData?.finished) {
          <div class="tb-next">PROSSIMA MANCHE · TRA POCO</div>
        }
      </header>

      <div class="tb-clock-box">
        @if (phase() === 'spin') {
          <div class="tb-clock tb-clock-spin">{{ spinText() }}</div>
          <div class="tb-clock-label">TEMPO IN ARRIVO…</div>
        } @else {
          <!-- F-20: il bersaglio non sparisce mai; il 3-2-1 gli sta sotto. -->
          <div class="tb-clock">{{ format(displayData?.targetMs) }}</div>
          <div class="tb-clock-label">TEMPO BERSAGLIO</div>
          @if (countdown() > 0) {
            <div class="tb-countdown">{{ countdown() }}</div>
            <div class="tb-clock-label">SI PARTE…</div>
          } @else {
            <div class="tb-clock-note">IL CONTEGGIO PARTE AL VIA!</div>
          }
        }
      </div>

      @if (goFlash()) {
        <div class="tb-go">VIA!</div>
      }

      <p class="tb-hint">Aspetta il via, poi tocca STOP il più vicino possibile a questo tempo.</p>

      @if (displayData?.reveal) {
        <div class="tb-order">DAL PEGGIORE AL MIGLIORE</div>
        <div class="tb-results" [class.is-many]="pageRows().length > 5">
          @for (row of pageRows(); track row.playerName) {
            <div class="tb-row" [class.out]="row.eliminated"
              [class.best]="$last && revealPage() === revealPages().length - 1 && !row.eliminated">
              <span class="tb-name">{{ row.playerName }}</span>
              <span class="tb-value">{{ row.missed ? '—' : format(row.ms) }}</span>
              @if (row.missed) {
                <span class="tb-error tb-missed">TEMPO MANCANTE</span>
              } @else {
                <span class="tb-error">± {{ format(row.error) }}</span>
              }
            </div>
          }
        </div>
        @if (revealPages().length > 1) {
          <div class="tb-pager" aria-live="polite">
            <span>PAGINA {{ revealPage() + 1 }} / {{ revealPages().length }}</span>
            <b>{{ revealPage() === revealPages().length - 1 ? 'IL MIGLIORE' : '…' }}</b>
          </div>
        }
      } @else {
        <div class="tb-count">
          @if ((displayData?.guesses?.length || 0) + (displayData?.remaining?.length || 0) > 0) {
            {{ displayData?.guesses?.length || 0 }} TEMPI REGISTRATI
            @if ((displayData?.remaining?.length || 0) > 0) {
              · {{ displayData?.remaining?.length }} IN ATTESA
            }
          } @else {
            IN ATTESA DEI TAVOLI
          }
        </div>
      }

      @if (displayData?.eliminated?.length) {
        <div class="tb-out">
          <span class="tb-out-label">FUORI</span>
          @for (name of displayData.eliminated; track name) {
            <span class="tb-out-name">{{ name }}</span>
          }
        </div>
      }

      @if (displayData?.reveal && displayData?.eliminated?.length) {
        <div class="tb-pass">
          <span class="tb-pass-label">PASSANO</span>
          @for (name of displayData.remaining; track name) {
            <span class="tb-pass-name">{{ name }}</span>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .tb-wrap { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: clamp(10px, 1.8vh, 20px); padding: clamp(14px, 2vw, 30px); color: var(--ink); }
    /* Con otto o dieci tempi la pagina resta nel 720p: il cronometro si
       stringe e il suggerimento di gioco (ormai inutile) sparisce. */
    .tb-wrap.is-many { gap: 8px; padding-top: 8px; padding-bottom: 8px; }
    .tb-wrap.is-many .tb-hint { display: none; }
    .tb-wrap.is-many .tb-clock-box { padding: 8px 24px; }
    .tb-wrap.is-many .tb-clock { font-size: clamp(3rem, 7.5vw, 6rem); }
    .tb-head { display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; }
    .tb-kicker { display: inline-block; padding: 3px 10px; background: var(--tomato); color: var(--on-tomato); border: 2px solid var(--paper-hi); font-family: var(--font-mono); font-size: clamp(.6rem, .9vw, .8rem); font-weight: 700; letter-spacing: .16em; transform: rotate(-1.2deg); }
    .tb-title { margin: 0; font-family: var(--font-display); font-size: clamp(1.4rem, 2.6vw, 2.2rem); font-weight: 400; line-height: .95; letter-spacing: .04em; text-transform: uppercase; }
    .tb-next { padding: 6px 14px; background: var(--acid); color: var(--on-acid); border: 2px solid var(--coal); box-shadow: 4px 4px 0 var(--tomato); font-family: var(--font-mono); font-size: clamp(.7rem, 1vw, .9rem); font-weight: 700; letter-spacing: .12em; }

    .tb-clock-box { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: clamp(14px, 2.4vh, 26px) clamp(24px, 4vw, 56px); background: var(--paper); color: var(--coal); border: 4px solid var(--coal); box-shadow: 10px 10px 0 var(--tomato); }
    .tb-clock { font-family: var(--font-mono); font-size: clamp(4rem, 11vw, 9rem); font-weight: 700; letter-spacing: -.06em; line-height: 1; font-variant-numeric: tabular-nums; }
    .tb-clock-note { color: var(--coal); font-family: var(--font-mono); font-size: clamp(.55rem, .8vw, .72rem); font-weight: 700; letter-spacing: .18em; opacity: .7; }
    .tb-clock-label { color: var(--tomato); font-family: var(--font-mono); font-size: clamp(.55rem, .8vw, .72rem); font-weight: 700; letter-spacing: .2em; }
    .tb-clock-spin { color: var(--tomato); }
    .tb-countdown { color: var(--tomato); font-size: clamp(2rem, 6vh, 3.6rem); line-height: 1; }
    /* F-20: il timbro VIA sta sotto il cronometro, non lo copre. */
    .tb-go { padding: clamp(4px, .8vh, 10px) clamp(20px, 4vw, 48px); background: var(--acid); color: var(--coal); border: 4px solid var(--coal); box-shadow: 8px 8px 0 var(--tomato); font-family: var(--font-display); font-size: clamp(2rem, 5vw, 4rem); font-weight: 400; line-height: 1; letter-spacing: .1em; text-transform: uppercase; transform: rotate(-2deg); text-align: center; }
    .tb-hint { max-width: 900px; margin: 0; color: var(--ink-dim); font-family: var(--font-mono); font-size: clamp(.66rem, .95vw, .86rem); text-align: center; }

    .tb-results { width: min(900px, 94vw); display: flex; flex-direction: column; gap: 6px; }
    /* Otto e dieci tempi in una pagina devono stare nel 720p: righe più basse,
       senza cambiare la gerarchia della carta. */
    .tb-results.is-many { gap: 3px; }
    .tb-results.is-many .tb-row { padding: 4px 12px; }
    .tb-order { color: var(--ink-dim); font-family: var(--font-mono); font-size: clamp(.58rem, .85vw, .72rem); font-weight: 700; letter-spacing: .16em; }
    .tb-pager { width: min(900px, 94vw); display: flex; justify-content: space-between; color: var(--ink-dim); font-family: var(--font-mono); font-size: clamp(.6rem, .85vw, .74rem); font-weight: 700; letter-spacing: .12em; }
    .tb-pager b { color: var(--acid); }
    .tb-row { display: grid; grid-template-columns: 1fr auto auto; gap: 14px; align-items: center; padding: 8px 14px; background: var(--paper-hi); color: var(--coal); border: 2px solid var(--coal); box-shadow: 4px 4px 0 var(--coal); font-size: clamp(.8rem, 1.1vw, 1rem); }
    .tb-row.best { background: var(--acid); box-shadow: 5px 5px 0 var(--tomato); }
    .tb-row.out { opacity: .5; }
    .tb-name { font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tb-value { font-family: var(--font-mono); font-weight: 700; }
    .tb-error { color: color-mix(in srgb, var(--coal) 55%, transparent); font-family: var(--font-mono); font-size: .82em; }
    .tb-missed { color: var(--tomato); font-weight: 700; letter-spacing: .12em; }
    .tb-count { color: var(--ink-dim); font-family: var(--font-mono); font-size: clamp(.7rem, 1vw, .9rem); letter-spacing: .1em; }
    .tb-out { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .tb-out-label { color: var(--tomato); font-family: var(--font-mono); font-size: .72rem; font-weight: 700; letter-spacing: .16em; }
    .tb-out-name { padding: 3px 9px; background: var(--tomato); color: var(--paper-hi); font-family: var(--font-mono); font-size: .78rem; font-weight: 700; }
    .tb-pass { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .tb-pass-label { color: var(--acid); font-family: var(--font-mono); font-size: .72rem; font-weight: 700; letter-spacing: .16em; }
    .tb-pass-name { padding: 3px 9px; background: var(--acid); color: var(--coal); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: .78rem; font-weight: 700; }
  `]
})
export class TimeBuzzer implements OnChanges, OnDestroy {
  @Input() displayData: any;
  @Input() timer = 0;

  private readonly audio = inject(AudioService);

  /** Timbro VIA! per quattro secondi dopo il via del server. */
  goFlash = signal(false);
  /** Numeri che girano durante lo slot iniziale. */
  spinText = signal('00:00:00');
  /** N-28: pagine del reveal di manche, dal peggiore al migliore. */
  readonly revealPages = signal<TimeBuzzerRevealRow[][]>([]);
  readonly revealPage = signal(0);
  private goTimer?: ReturnType<typeof setTimeout>;
  private spinTimer?: ReturnType<typeof setInterval>;
  private revealTimer?: ReturnType<typeof setInterval>;
  private lastStartedAt = 0;
  private revealKey = '';

  /** Fase della manche: 'spin' | 'reveal' | 'countdown' | 'running'. */
  phase(): string {
    return this.displayData?.phase ?? 'running';
  }

  countdown(): number {
    return Number(this.displayData?.countdown ?? 0) || 0;
  }

  ngOnChanges(_changes: SimpleChanges): void {
    this.syncSpin();
    this.syncRevealPages();

    const startedAt = Number(this.displayData?.startedAt ?? 0);
    if (!startedAt || startedAt === this.lastStartedAt) return;
    this.lastStartedAt = startedAt;
    this.goFlash.set(true);
    // Il gong sancisce il via: da qui i telefoni contano.
    this.audio.playGong();
    if (this.goTimer) clearTimeout(this.goTimer);
    this.goTimer = setTimeout(() => this.goFlash.set(false), 4000);
  }

  ngOnDestroy(): void {
    if (this.goTimer) clearTimeout(this.goTimer);
    if (this.spinTimer) clearInterval(this.spinTimer);
    this.clearRevealTimer();
  }

  /** Righe della pagina corrente: il tabellone cambia da solo ogni tre secondi. */
  pageRows(): TimeBuzzerRevealRow[] {
    return this.revealPages()[this.revealPage()] ?? [];
  }

  /**
   * N-28: una manche nuova riparte dalla prima pagina, cioè dal tempo peggiore.
   * La chiave evita di azzerare la pagina a ogni broadcast dello stesso reveal.
   */
  private syncRevealPages(): void {
    const reveal = this.displayData?.reveal;
    const key = reveal
      ? `${Number(this.displayData?.manche) || 0}:${Number(reveal.target) || 0}:${(reveal.results ?? []).length}`
      : '';
    if (key === this.revealKey) return;
    this.revealKey = key;
    this.clearRevealTimer();
    this.revealPage.set(0);

    const pages = reveal ? timeBuzzerRevealPages(reveal.results) : [];
    this.revealPages.set(pages);
    if (pages.length <= 1) return;

    this.revealTimer = setInterval(() => {
      const next = this.revealPage() + 1;
      if (next >= pages.length) {
        this.clearRevealTimer();
        return;
      }
      this.revealPage.set(next);
    }, TIME_BUZZER_PAGE_MS);
  }

  private clearRevealTimer(): void {
    if (this.revealTimer) clearInterval(this.revealTimer);
    this.revealTimer = undefined;
  }

  /** Slot della preparazione: i numeri scorrono finché il bersaglio non esce. */
  private syncSpin(): void {
    const spinning = this.phase() === 'spin';
    if (spinning && !this.spinTimer) {
      const roll = () => this.spinText.set(this.format(Math.round(Math.random() * 29000)));
      roll();
      this.spinTimer = setInterval(roll, 70);
      return;
    }
    if (!spinning && this.spinTimer) {
      clearInterval(this.spinTimer);
      this.spinTimer = undefined;
    }
  }

  /** Formato mm:ss.cc, es. 00:19.23 = 19 secondi e 23 centesimi. */
  format(ms: number): string {
    const centiseconds = Math.max(0, Math.round((Number(ms) || 0) / 10));
    const cs = centiseconds % 100;
    const totalSeconds = Math.floor(centiseconds / 100);
    const seconds = totalSeconds % 60;
    const minutes = Math.floor(totalSeconds / 60);
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${pad(minutes)}:${pad(seconds)}.${pad(cs)}`;
  }
}
