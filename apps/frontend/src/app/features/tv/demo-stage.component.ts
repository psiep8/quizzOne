import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  signal,
} from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { DemoBeat, DemoScript, demoScriptFor } from './demo-scripts';
import { demoStageFor } from './demo/demo-stages';

/**
 * La demo in TV: una scena, tre battute.
 *
 * GUARDA (la scena del gioco), TOCCA (il telefono), PUNTI (tre cifre). Ogni
 * battuta dura quanto la sua animazione: la scena avvisa quando ha finito e
 * il timer del copione resta solo come rete di sicurezza. Niente copione del
 * presentatore sullo schermo pubblico: compare solo con `regia`.
 */
@Component({
  selector: 'app-demo-stage',
  standalone: true,
  imports: [NgComponentOutlet],
  template: `
    @if (script; as s) {
      <div class="demo-overlay" [class.demo-regia]="regia">
        <div class="demo-frame">
          <header class="demo-head">
            <span class="demo-badge">COME SI GIOCA</span>
            <span class="demo-name">{{ s.icon }} {{ s.title }}</span>
            @if (s.kind !== 'INTRO') {
              <span class="demo-live">{{ beat.kind }}</span>
            }
          </header>

          <div class="demo-stage">
            <div class="demo-safe">
              @if (beat.kind === 'PUNTI') {
                <div class="demo-points">
                  @for (row of s.points; track row.label) {
                    <div class="demo-point" [class.good]="row.tone === 'good'"
                      [class.bad]="row.tone === 'bad'" [class.neutral]="row.tone === 'neutral'">
                      <span>{{ row.label }}</span>
                      <b>{{ row.value }}</b>
                    </div>
                  }
                </div>
              } @else if (beat.kind === 'TOCCA' && stage; as scene) {
                <ng-container *ngComponentOutlet="scene.phone; inputs: { key: key, reduced: reducedMotion }" />
              } @else if (stage; as scene) {
                <ng-container *ngComponentOutlet="scene.watch; inputs: { key: key, reduced: reducedMotion, beat: beatIndex() }" />
              }
            </div>
          </div>

          @if (beat.caption.length) {
            <div class="demo-caption" aria-live="polite">
              @for (line of beat.caption; track line) {
                <span>{{ line }}</span>
              }
            </div>
          }

          <footer class="demo-foot">
            <div class="demo-progress" role="progressbar" aria-label="Avanzamento della demo"
              [attr.aria-valuemin]="1" [attr.aria-valuemax]="s.beats.length" [attr.aria-valuenow]="beatIndex() + 1">
              @for (item of s.beats; track $index; let i = $index) {
                <span class="demo-seg" [class.done]="i < beatIndex()" [class.active]="i === beatIndex()"></span>
              }
            </div>
            @if (regia) {
              <div class="demo-nav-group">
                <button class="demo-nav" type="button" (click)="prev()" aria-label="Battuta precedente">◀</button>
                <button class="demo-nav" type="button" (click)="next()" aria-label="Battuta successiva">▶</button>
                <button class="demo-nav demo-nav-skip" type="button" (click)="closed.emit()">SALTA</button>
              </div>
            }
          </footer>
        </div>

        @if (regia) {
          <aside class="demo-presenter" role="note">
            <b>REGIA</b>
            <p>{{ s.presenter }}</p>
            <p class="demo-note">{{ s.note }}</p>
          </aside>
        }
      </div>
    }
  `,
  styles: [`
    .demo-overlay { position: fixed; inset: 0; z-index: 30000; display: grid; place-items: center; padding: 2vh 2vw; background: var(--bg-0); overflow: hidden; }
    .demo-frame { position: relative; display: grid; grid-template-rows: auto minmax(0, 1fr) auto auto; width: min(96vw, calc(96vh * 16 / 9)); aspect-ratio: 16 / 9; background: var(--paper); color: var(--coal); border: 4px solid var(--coal); box-shadow: 14px 14px 0 var(--tomato); overflow: hidden; }
    .demo-head { display: flex; align-items: center; gap: 16px; padding: 8px 2.2%; border-bottom: 4px solid var(--coal); }
    .demo-badge { padding: 3px 10px; background: var(--tomato); color: var(--paper-hi); font-family: var(--font-mono); font-size: 20px; font-weight: 800; letter-spacing: .14em; white-space: nowrap; }
    .demo-name { font-family: var(--font-display); font-size: 30px; line-height: 1; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: clip; }
    .demo-live { margin-left: auto; padding: 3px 10px; border: 3px solid var(--tomato); color: var(--tomato-ink); font-family: var(--font-mono); font-size: 20px; font-weight: 800; letter-spacing: .12em; }
    .demo-stage { position: relative; min-height: 0; overflow: hidden; }
    .demo-safe { position: absolute; inset: 5%; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); overflow: hidden; }
    .demo-caption { display: flex; flex-direction: column; gap: 2px; padding: 4px 2.2%; background: var(--paper-hi); border-top: 4px solid var(--coal); }
    .demo-caption span { font-family: var(--font-display); font-size: 40px; line-height: 1.02; text-transform: uppercase; }
    .demo-points { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 26px; width: 96%; margin: 0 auto; height: 100%; align-content: center; }
    .demo-point { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 16px 10px; border: 4px solid var(--coal); box-shadow: 10px 10px 0 var(--coal); }
    .demo-point span { font-family: var(--font-mono); font-size: 24px; font-weight: 800; letter-spacing: .1em; }
    .demo-point b { font-family: var(--font-display); font-size: 96px; line-height: .9; font-weight: 400; }
    .demo-point.good { background: var(--mint); }
    .demo-point.bad { background: var(--tomato); color: var(--paper-hi); }
    .demo-point.neutral { background: var(--paper-hi); }
    .demo-foot { display: flex; align-items: center; gap: 16px; padding: 4px 2.2%; border-top: 4px solid var(--coal); min-height: 44px; }
    .demo-progress { display: flex; gap: 6px; flex: 1; }
    .demo-seg { height: 8px; flex: 1; background: color-mix(in srgb, var(--coal) 18%, transparent); }
    .demo-seg.done, .demo-seg.active { background: var(--tomato); }
    .demo-nav-group { display: flex; gap: 8px; }
    .demo-nav { padding: 4px 12px; background: var(--paper); color: var(--coal); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 20px; font-weight: 800; cursor: pointer; }
    .demo-nav:hover { background: var(--paper-hi); }
    .demo-nav-skip { background: var(--tomato); color: var(--paper-hi); }
    .demo-presenter { position: fixed; left: 12px; top: 12px; width: 330px; padding: 12px 14px; background: var(--mustard); color: var(--coal); border: 4px solid var(--coal); box-shadow: 8px 8px 0 var(--coal); font-family: var(--font-mono); font-size: 15px; line-height: 1.25; }
    .demo-presenter b { display: inline-block; margin-bottom: 4px; padding: 1px 6px; background: var(--coal); color: var(--mustard); letter-spacing: .14em; }
    .demo-presenter p { margin: 4px 0; }
    .demo-note { font-size: 13px; opacity: .8; }
    .demo-overlay.demo-regia { padding-left: 370px; }
    .demo-regia .demo-frame { width: min(calc(96vw - 400px), calc(96vh * 16 / 9)); }
    /* Sotto i 1750 px il riquadro REGIA coprirebbe troppo la scena: resta la
       sola navigazione in basso, e la demo usa tutta la larghezza. */
    @media (max-width: 1749px) {
      .demo-presenter { display: none; }
      .demo-overlay.demo-regia { padding-left: 2vw; }
      .demo-regia .demo-frame { width: min(96vw, calc(96vh * 16 / 9)); }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoStageComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) key!: string;
  @Input() regia = false;
  /** Battuta da cui partire (0-based): serve alle foto e alla regia. */
  @Input() startBeat = 0;
  @Output() closed = new EventEmitter<void>();
  @Output() finished = new EventEmitter<void>();

  readonly beatIndex = signal(0);
  readonly reducedMotion = typeof matchMedia === 'function'
    && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Getter, non computed: `key` è un @Input e cambia senza cambiare istanza. */
  get script(): DemoScript | null {
    return demoScriptFor(this.key);
  }

  get stage() {
    return demoStageFor(this.key);
  }

  get beat(): DemoBeat {
    const beats = this.script?.beats ?? [];
    return beats[Math.min(this.beatIndex(), Math.max(0, beats.length - 1))] ?? {
      kind: 'GUARDA',
      caption: [],
      ms: 0,
    };
  }

  private timer?: ReturnType<typeof setTimeout>;

  ngOnChanges(): void {
    const beats = this.script?.beats ?? [];
    this.beatIndex.set(Math.min(this.startBeat, Math.max(0, beats.length - 1)));
    this.schedule();
  }

  ngOnDestroy(): void {
    this.clear();
  }

  @HostListener('animationend', ['$event'])
  onSceneEnd(event: AnimationEvent): void {
    if (event.animationName === 'demoSceneEnd') this.sceneDone();
  }

  next(): void {
    const beats = this.script?.beats ?? [];
    if (this.beatIndex() + 1 >= beats.length) {
      this.clear();
      this.finished.emit();
      return;
    }
    this.beatIndex.update((index) => index + 1);
    this.schedule();
  }

  prev(): void {
    this.beatIndex.update((index) => Math.max(0, index - 1));
    this.schedule();
  }

  /** La scena ha finito la sua animazione: si passa alla battuta dopo. */
  sceneDone(): void {
    if (this.beat.kind === 'PUNTI') return;
    this.next();
  }

  private schedule(): void {
    this.clear();
    const beats = this.script?.beats ?? [];
    if (!beats.length) return;
    // Anche l'ultima battuta ha la sua durata: alla fine la demo si chiude
    // da sola e il round in attesa parte senza aspettare il timer massimo.
    this.timer = setTimeout(() => this.next(), beats[this.beatIndex()]?.ms ?? 0);
  }

  private clear(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
  }
}
