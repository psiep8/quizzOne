import { GamePhase } from '../../../shared/enums/game-phase';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of } from 'rxjs';
import { GameService } from '../../../core/services/game.service';
import { WebSocketService } from '../../../core/websocket/web-socket.service';
import { TvPause } from '../../../shared/tv-pause';

/**
 * Fasi del Cavallo di Battaglia. Le fasi comuni arrivano da `GamePhase`.
 */
const Phase = {
  INTRO: GamePhase.INTRO,
  CATEGORY: 'CATEGORY',
  LOADING: 'LOADING',
  QUESTION: 'QUESTION',
  REVEAL: GamePhase.REVEAL,
  FINALE: GamePhase.FINALE,
} as const;
type Phase = (typeof Phase)[keyof typeof Phase];

interface Row {
  playerName: string;
  label: string;
  points: number;
}

interface Reveal {
  heading: string;
  rows: Row[];
}

/** Domanda della sequenza di una squadra: ognuna ha la sua. */
interface RushQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  category: string;
}

interface Category {
  id: number;
  name: string;
  emoji?: string;
  active?: boolean;
}

/** Attesa dedicata prima della votazione: la sala capisce che il bonus è entrato. */
export const CAVALLO_INTRO_SECONDS = 4;
const FLASH_QUESTIONS = 8;
const CATEGORY_SECONDS = 15;
/** Rush unica: tutte le domande dentro un minuto. */
const RUSH_SECONDS = 60;
const REVEAL_MS = 1600;

/** Domande locali per il banco di prova: la preview non dipende dal backend. */
const PREVIEW_QUESTIONS = [
  { question: 'Qual è la capitale del Giappone?', options: ['Pechino', 'Tokyo', 'Seul', 'Hanoi'], correctIndex: 1, category: 'GEOGRAFIA' },
  { question: 'Chi ha dipinto la Gioconda?', options: ['Michelangelo', 'Raffaello', 'Leonardo da Vinci', 'Caravaggio'], correctIndex: 2, category: 'ARTE' },
  { question: 'Quanto fa 12 × 12?', options: ['124', '144', '132', '154'], correctIndex: 1, category: 'MATEMATICA' },
  { question: 'Quale pianeta è conosciuto come pianeta rosso?', options: ['Venere', 'Giove', 'Marte', 'Mercurio'], correctIndex: 2, category: 'SCIENZA' },
  { question: 'In quale anno è caduto il muro di Berlino?', options: ['1987', '1989', '1991', '1993'], correctIndex: 1, category: 'STORIA' },
  { question: 'Chi ha scritto la Divina Commedia?', options: ['Dante Alighieri', 'Petrarca', 'Boccaccio', 'Manzoni'], correctIndex: 0, category: 'LETTERATURA' },
  { question: 'Qual è il fiume più lungo del mondo?', options: ['Nilo', 'Amazzoni', 'Danubio', 'Mississippi'], correctIndex: 0, category: 'GEOGRAFIA' },
  { question: 'Quante corde ha un violino?', options: ['4', '5', '6', '7'], correctIndex: 0, category: 'MUSICA' },
];

/**
 * CAVALLO DI BATTAGLIA — bonus dell'atto.
 *
 * La TV è solo cronometro e tabellone: il testo e le opzioni delle domande
 * vivono sul telefono. Il tabellone resta in scena dall'inizio alla fine e si
 * riordina a ogni reveal, così la classifica del bonus è sempre leggibile.
 */
@Component({
  selector: 'app-cavallo-bonus',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cav-overlay">
      <div class="cav-card">
        @if (phase() === Phase.INTRO) {
          <div class="cav-intro">
            <span class="cav-intro-kicker">BONUS DELL'ATTO</span>
            <h2>IL CAVALLO ENTRA IN PISTA</h2>
            <p>Otto domande flash. La categoria la scegliete dal telefono.</p>
            <div class="cav-intro-clock">
              <b>{{ secondsLeft() }}</b>
              <span>SECONDI</span>
            </div>
            <div class="cav-intro-line"></div>
          </div>
        }

        <header class="cav-head">
          <div class="cav-title">
            <div class="cav-kicker">🐎 BONUS DELL'ATTO</div>
            <h1>CAVALLO DI BATTAGLIA</h1>
            <p class="cav-sub">{{ subtitle() }}</p>
          </div>
          @if (phase() === Phase.QUESTION) {
            <div class="cav-round">
              <span>RUSH</span>
              <b>{{ total() }} DOMANDE</b>
            </div>
          }
        </header>

        <div class="cav-body">
          <section class="cav-clock-panel">
            <div class="cav-clock" [class.hot]="phase() === Phase.QUESTION && secondsLeft() <= 10">
              @if (secondsLeft() > 0) {
                <b>{{ secondsLeft() }}</b>
                <span>SECONDI</span>
              } @else {
                <b class="cav-clock-word">{{ clockWord() }}</b>
              }
            </div>
            <p class="cav-call">{{ call() }}</p>
            <p class="cav-cat">{{ chosenCategory() || 'Categoria da scegliere' }}</p>
          </section>

          <section class="cav-board-panel">
            <div class="cav-board-head">
              <span>TABELLONE BONUS · GIUSTE / TOTALI</span>
              <span class="cav-board-state">{{ boardState() }}</span>
            </div>

            <div class="cav-board-columns" [class.two]="boardColumns().length > 1">
              @for (column of boardColumns(); track $index) {
                <div
                  class="cav-board"
                  [style.height]="'calc(var(--row) * ' + column.length + ' - (var(--row) - var(--row-body)))'"
                >
                  @for (row of column; track row.playerName; let i = $index) {
                    <div
                      class="cav-row"
                      [class.lead]="row.lead"
                      [class.winner]="phase() === Phase.FINALE && row.playerName === winnerName()"
                      [class.gain]="deltaFor(row.playerName) > 0"
                      [style.top]="'calc(var(--row) * ' + i + ')'"
                    >
                      <span class="cav-pos">{{ row.position }}</span>
                      <span class="cav-name">{{ row.playerName }}</span>
                      <span class="cav-cat-row">{{ categoryFor(row.playerName) }}</span>
                      @if (deltaFor(row.playerName) > 0) {
                        <span class="cav-gain">+{{ deltaFor(row.playerName) }}</span>
                      }
                      <b class="cav-score">{{ row.score }}/{{ total() }}</b>
                    </div>
                  }
                </div>
              }
            </div>
          </section>
        </div>

        @if (phase() === Phase.FINALE) {
          <footer class="cav-finale">
            <span>BONUS CHIUSO</span>
            @if (winnerName()) {
              <p class="cav-winner"><b>VINCITORE: {{ winnerName() }}</b> · {{ winnerNote() }}</p>
            } @else {
              <p class="cav-winner">Nessuna risposta giusta: premio non assegnato.</p>
            }
            @if (message()) {
              <p>{{ message() }}</p>
            }
          </footer>
        }
      </div>
    </div>
  `,
  styles: [`
    .cav-overlay {
      position: fixed;
      inset: 0;
      z-index: 70;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: clamp(12px, 2vw, 28px);
      overflow: auto;
      background: var(--coal);
      color: var(--paper);
    }
    .cav-card {
      position: relative;
      display: flex;
      flex-direction: column;
      width: min(1500px, 97vw);
      max-height: 94vh;
      overflow: hidden;
      padding: clamp(16px, 2.2vw, 32px);
      border: 4px solid var(--paper-hi);
      background: var(--paper);
      color: var(--coal);
      box-shadow: 14px 14px 0 var(--tomato);
    }
    .cav-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; }
    .cav-kicker {
      display: inline-block;
      padding: 3px 10px;
      border: 2px solid var(--coal);
      background: var(--tomato);
      color: var(--paper-hi);
      font-family: var(--font-mono);
      font-size: clamp(.6rem, .9vw, .78rem);
      font-weight: 800;
      letter-spacing: .18em;
      transform: rotate(-1deg);
    }
    .cav-head h1 {
      margin: 8px 0 4px;
      font-family: var(--font-display);
      font-size: clamp(1.5rem, 3vw, 2.5rem);
      font-weight: 400;
      line-height: .95;
      letter-spacing: .03em;
      text-transform: uppercase;
    }
    .cav-sub {
      min-height: 1.2em;
      margin: 0;
      color: color-mix(in srgb, var(--coal) 68%, transparent);
      font-family: var(--font-mono);
      font-size: clamp(.72rem, 1vw, .9rem);
    }
    .cav-round {
      flex: 0 0 auto;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      padding: 8px 14px;
      border: 3px solid var(--coal);
      background: var(--paper-hi);
    }
    .cav-round span { color: color-mix(in srgb, var(--coal) 65%, transparent); font-family: var(--font-mono); font-size: .62rem; letter-spacing: .18em; }
    .cav-round b { font-family: var(--font-mono); font-size: clamp(1.1rem, 1.8vw, 1.5rem); font-variant-numeric: tabular-nums; }
    .cav-body {
      flex: 1;
      display: grid;
      grid-template-columns: minmax(0, .85fr) minmax(0, 1.15fr);
      gap: clamp(16px, 2.4vw, 36px);
      margin-top: clamp(12px, 2vw, 24px);
      min-height: 0;
    }
    .cav-clock-panel {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      min-height: 0;
    }
    .cav-clock {
      display: grid;
      place-content: center;
      gap: 2px;
      width: min(44vh, 400px);
      max-width: 100%;
      aspect-ratio: 1;
      border: 4px solid var(--coal);
      border-radius: 50%;
      background: var(--acid);
      color: var(--coal);
      box-shadow: 10px 10px 0 var(--coal);
      text-align: center;
    }
    .cav-clock b {
      font-family: var(--font-mono);
      font-size: clamp(5rem, 15vh, 12rem);
      font-weight: 800;
      line-height: .92;
      font-variant-numeric: tabular-nums;
    }
    .cav-clock span { font-family: var(--font-mono); font-size: clamp(.6rem, 1vw, .82rem); letter-spacing: .26em; }
    .cav-clock-word { font-size: clamp(2rem, 5.4vh, 3.4rem) !important; letter-spacing: .12em; }
    .cav-clock.hot { background: var(--tomato); color: var(--paper-hi); animation: cavPulse .8s steps(2, end) infinite; }
    .cav-clock.hot b { color: var(--paper-hi); }
    @keyframes cavPulse { 50% { transform: scale(1.025); } }
    .cav-call {
      margin: 0;
      font-family: var(--font-display);
      font-size: clamp(1rem, 1.8vw, 1.6rem);
      font-weight: 400;
      letter-spacing: .1em;
      text-align: center;
      text-transform: uppercase;
    }
    .cav-cat {
      margin: 0;
      padding: 4px 10px;
      border: 2px solid var(--coal);
      background: var(--mustard);
      font-family: var(--font-mono);
      font-size: clamp(.68rem, .95vw, .85rem);
      font-weight: 800;
      letter-spacing: .12em;
      text-align: center;
      text-transform: uppercase;
    }
    .cav-board-panel { display: flex; flex-direction: column; min-height: 0; }
    .cav-board-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 4px 10px;
      border-bottom: 3px solid var(--coal);
      font-family: var(--font-mono);
      font-size: clamp(.58rem, .85vw, .72rem);
      font-weight: 800;
      letter-spacing: .16em;
      text-transform: uppercase;
    }
    .cav-board-state { color: var(--tomato); }
    .cav-board-columns { display: grid; grid-template-columns: 1fr; gap: 10px 18px; align-content: start; }
    .cav-board-columns.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .cav-board-columns.two .cav-board {
      --row: clamp(40px, 5.7vh, 66px);
      --row-body: calc(var(--row) - 8px);
    }
    .cav-board {
      --row: clamp(52px, 7.4vh, 84px);
      --row-body: calc(var(--row) - 14px);
      position: relative;
      width: 100%;
    }
    .cav-board-columns.two .cav-row {
      grid-template-columns: 34px minmax(0, 1fr) auto auto;
      grid-template-rows: auto auto;
      grid-template-areas:
        "pos name gain score"
        "pos cat gain score";
      align-content: center;
      gap: 0 8px;
      padding: 0 10px;
    }
    .cav-board-columns.two .cav-pos { grid-area: pos; width: 26px; height: 26px; font-size: .76rem; }
    .cav-board-columns.two .cav-name {
      grid-area: name;
      align-self: end;
      font-size: clamp(.9rem, 1.25vw, 1.2rem);
    }
    .cav-board-columns.two .cav-cat-row {
      grid-area: cat;
      align-self: start;
      font-size: clamp(.44rem, .58vw, .56rem);
      letter-spacing: .04em;
      text-align: left;
    }
    .cav-board-columns.two .cav-gain { grid-area: gain; font-size: .8rem; }
    .cav-board-columns.two .cav-score { grid-area: score; font-size: clamp(1rem, 1.6vw, 1.5rem); }
    .cav-row {
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      display: grid;
      grid-template-columns: 44px minmax(0, 1fr) minmax(0, .72fr) auto auto;
      align-items: center;
      gap: 12px;
      height: var(--row-body);
      padding: 0 clamp(10px, 1.4vw, 18px);
      border: 2px solid var(--coal);
      background: var(--paper-hi);
      /* Il riordino cambia top: animarlo faceva incrociare due righe
         assolute e per un frame una spariva dietro l'altra. */
      transition: background .2s steps(2, end);
    }
    .cav-row.lead { background: var(--acid); box-shadow: 5px 5px 0 var(--coal); }
    .cav-row.winner { border-width: 4px; box-shadow: 6px 6px 0 var(--tomato); }
    .cav-row.gain { animation: cavGain .8s steps(3, end); }
    @keyframes cavGain {
      0% { background: var(--tomato); color: var(--paper-hi); }
      100% { background: var(--paper-hi); }
    }
    .cav-pos {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border: 2px solid var(--coal);
      background: var(--paper);
      font-family: var(--font-mono);
      font-size: .9rem;
      font-weight: 800;
    }
    .cav-row.lead .cav-pos { background: var(--coal); color: var(--paper-hi); }
    .cav-name {
      overflow: hidden;
      font-family: var(--font-display);
      font-size: clamp(1rem, 1.6vw, 1.45rem);
      font-weight: 400;
      text-overflow: ellipsis;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .cav-cat-row {
      overflow: hidden;
      color: color-mix(in srgb, var(--coal) 62%, transparent);
      font-family: var(--font-mono);
      font-size: clamp(.56rem, .78vw, .7rem);
      font-weight: 800;
      letter-spacing: .08em;
      text-align: right;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cav-gain { color: var(--tomato); font-family: var(--font-mono); font-size: clamp(.8rem, 1.1vw, 1rem); font-weight: 800; }
    .cav-score { font-family: var(--font-mono); font-size: clamp(1.3rem, 2.2vw, 2rem); font-variant-numeric: tabular-nums; }
    .cav-intro {
      position: absolute;
      inset: 0;
      z-index: 3;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: clamp(12px, 2vh, 22px);
      padding: clamp(20px, 4vw, 48px);
      background: var(--paper);
      text-align: center;
      animation: cavIntroIn .32s steps(2, end);
    }
    .cav-intro-kicker {
      padding: 3px 10px;
      border: 2px solid var(--coal);
      background: var(--tomato);
      color: var(--paper-hi);
      font-family: var(--font-mono);
      font-size: clamp(.6rem, .9vw, .78rem);
      font-weight: 800;
      letter-spacing: .18em;
      transform: rotate(-1deg);
    }
    .cav-intro h2 {
      margin: 0;
      font-family: var(--font-display);
      font-size: clamp(1.8rem, 4.6vw, 3.4rem);
      font-weight: 400;
      letter-spacing: .04em;
      text-transform: uppercase;
    }
    .cav-intro p {
      margin: 0;
      max-width: 34em;
      color: color-mix(in srgb, var(--coal) 70%, transparent);
      font-family: var(--font-mono);
      font-size: clamp(.8rem, 1.1vw, 1rem);
    }
    .cav-intro-clock {
      display: grid;
      place-items: center;
      min-width: clamp(110px, 14vw, 170px);
      padding: 10px 18px;
      border: 4px solid var(--coal);
      background: var(--acid);
      box-shadow: 8px 8px 0 var(--coal);
    }
    .cav-intro-clock b {
      font-family: var(--font-mono);
      font-size: clamp(2.8rem, 7vw, 5rem);
      font-weight: 800;
      line-height: .9;
      font-variant-numeric: tabular-nums;
    }
    .cav-intro-clock span {
      font-family: var(--font-mono);
      font-size: .66rem;
      letter-spacing: .24em;
    }
    .cav-intro-line {
      width: min(520px, 80%);
      height: 6px;
      border: 2px solid var(--coal);
      background: var(--tomato);
    }
    @keyframes cavIntroIn {
      from { transform: translateY(10px); opacity: .35; }
      to { transform: translateY(0); opacity: 1; }
    }
    .cav-finale {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-top: 16px;
      padding-top: 12px;
      border-top: 3px solid var(--coal);
    }
    .cav-finale span {
      padding: 3px 8px;
      border: 2px solid var(--coal);
      background: var(--tomato);
      color: var(--paper-hi);
      font-family: var(--font-mono);
      font-size: .7rem;
      font-weight: 800;
      letter-spacing: .16em;
    }
    .cav-finale p { margin: 0; font-family: var(--font-mono); font-size: .86rem; }
    .cav-finale .cav-winner { flex: 1; min-width: 0; }
    .cav-finale .cav-winner b { padding: 2px 6px; background: var(--acid); border: 2px solid var(--coal); }
    @media (max-width: 900px) {
      .cav-body { grid-template-columns: 1fr; }
      .cav-clock { width: min(30vh, 240px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .cav-row { transition: none; }
      .cav-row.gain, .cav-clock.hot, .cav-intro { animation: none; }
    }
  `],
})
export class CavalloBonus implements OnInit, OnDestroy {
  @Input({ required: true }) gameId = 1;
  @Input() players: string[] = [];
  @Input() categories: Category[] = [];
  /** Banco di prova: domande locali, voti demo e tempi ridotti. */
  @Input() preview = false;
  /** Bonus interrotto da un refresh: si riparte dallo stato salvato. */
  @Input() resume: any | null = null;
  /**
   * Pausa della TV: ferma votazione, domanda e podio senza toccare punti e
   * regole. Lo stato arriva dalla TV, come per le Biglie.
   */
  @Input()
  set paused(value: boolean) {
    const was = this.pause.isPaused;
    const pausing = value === true && !was;
    const resuming = value === false && was;
    if (pausing) this.freezeFinaleClock();
    this.pause.setPaused(value);
    if (resuming) this.resumeFinaleClock();
    // La pausa è uno stato del bonus: senza checkpoint, un refresh della TV
    // riaprirebbe la votazione già in corsa.
    if (this.pausedReady && was !== this.pause.isPaused) this.saveCheckpoint();
  }
  get paused(): boolean {
    return this.pause.isPaused;
  }
  @Output() finished = new EventEmitter<void>();
  /** Stato della rush, da salvare sul server a ogni cambio di fase. */
  @Output() checkpoint = new EventEmitter<any>();

  private ws = inject(WebSocketService);
  private gameService = inject(GameService);
  private destroyRef = inject(DestroyRef);

  readonly phase = signal<Phase>(Phase.INTRO);

  /** Fasi del gioco, disponibili anche nel template. */
  readonly Phase = Phase;
  readonly secondsLeft = signal(0);
  readonly chosenCategory = signal('');
  /** Categoria scelta da ogni squadra: ognuna gioca la propria. */
  readonly categoriesByTeam = signal<Record<string, string>>({});
  /** Massimo passo raggiunto, solo per compatibilità con i checkpoint vecchi. */
  readonly index = signal(0);
  readonly total = signal(FLASH_QUESTIONS);
  /** Una domanda per squadra: ogni squadra ha la sua sequenza e il suo passo. */
  private readonly sequences = new Map<string, RushQuestion[]>();
  private readonly indices = new Map<string, number>();
  private readonly done = new Set<string>();
  readonly reveals = signal<Record<string, Reveal>>({});
  readonly totals = signal<Array<{ playerName: string; score: number }>>([]);
  /**
   * Righe del tabellone in ordine crescente con la posizione di gara: chi è a
   * pari merito condivide il posto e il successivo salta (1, 1, 3). Il primo
   * posto resta in fondo, dove il tabellone lo evidenzia.
   */
  readonly boardRows = computed(() => {
    const rows = this.totals();
    const best = rows.reduce((max, row) => Math.max(max, row.score), 0);
    return rows.map((row) => ({
      ...row,
      position: rows.filter((other) => other.score > row.score).length + 1,
      lead: row.score > 0 && row.score === best,
    }));
  });
  /** Oltre dieci squadre il tabellone si divide in due colonne. */
  readonly boardColumns = computed(() => {
    const rows = this.boardRows();
    if (rows.length <= 10) return [rows];
    const size = Math.ceil(rows.length / 2);
    return [rows.slice(0, size), rows.slice(size)];
  });
  /** Ordine di chiusura delle otto domande: decide il premio a pari punti. */
  readonly finishOrder = signal<string[]>([]);
  /** Un solo vincitore: miglior punteggio; a pari punti chi chiude prima. */
  readonly winnerName = computed(() => {
    const rows = this.boardRows();
    const best = rows.reduce((max, row) => Math.max(max, row.score), 0);
    if (best <= 0) return '';
    const leaders = rows.filter((row) => row.score === best).map((row) => row.playerName);
    if (leaders.length === 1) return leaders[0];
    const order = this.finishOrder();
    const finished = leaders.filter((name) => order.includes(name));
    if (finished.length) {
      finished.sort((a, b) => order.indexOf(a) - order.indexOf(b));
      return finished[0];
    }
    return this.players.find((name) => leaders.includes(name)) ?? leaders[0];
  });
  readonly winnerTie = computed(() => {
    const rows = this.boardRows();
    const best = rows.reduce((max, row) => Math.max(max, row.score), 0);
    return best > 0 && rows.filter((row) => row.score === best).length > 1;
  });
  readonly deltas = signal<Record<string, number>>({});
  readonly message = signal('');

  private readonly categoryPicks = new Map<string, string>();
  private readonly categoryVotesView = signal<Array<{ playerName: string; category: string }>>([]);
  private readonly answers = new Map<string, { index: number; at: number; questionIndex: number }>();
  private readonly scoreMap = new Map<string, number>();
  private readonly questionTimers = new Map<string, () => void>();
  private readonly advanceTimers = new Map<string, () => void>();
  /** Pausa, cronometro e attese: un solo posto per fermarli e riarmarli. */
  /** Input iniziale applicato: da lì in poi ogni cambio di pausa va nel checkpoint. */
  private pausedReady = false;
  private readonly pause = new TvPause();
  private rushExpired = false;
  /** Tempo rimasto della finale al checkpoint: si riprende da lì. */
  private finaleDelayMs = 0;
  /** Inizio del conto della finale; 0 quando è fermo in pausa. */
  private finaleClockAt = 0;

  readonly categoryVoteCounts = signal<Record<string, number>>({});

  ngOnInit(): void {
    this.pausedReady = true;
    this.players.forEach((playerName) => {
      if (!this.scoreMap.has(playerName)) this.scoreMap.set(playerName, 0);
    });
    this.refreshTotals();

    this.ws.status$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((status: any) => {
      this.onStatus(status);
    });
    if (this.resume) {
      this.applyResume(this.resume);
      return;
    }
    this.startIntro();
  }

  /**
   * Riprende il bonus dopo un refresh: voti, domande, tabellone e fase tornano
   * come li aveva lasciati la TV. I punti del bonus si pagano solo alla fine,
   * quindi rimettere il tabellone non paga nulla due volte.
   */
  private applyResume(state: any): void {
    const phase = String(state?.phase ?? '');

    this.sequences.clear();
    const savedByTeam = state?.questionsByTeam;
    if (savedByTeam && typeof savedByTeam === 'object') {
      for (const playerName of this.players) {
        this.sequences.set(playerName, this.readQuestions(savedByTeam[playerName]));
      }
    } else {
      // Checkpoint precedente a N-04: una domanda per tutti. Si riusa per
      // ogni squadra, così una TV aggiornata a metà serata non si blocca.
      const legacy = this.readQuestions(state?.questions);
      for (const playerName of this.players) {
        this.sequences.set(playerName, legacy.map((question) => ({ ...question, options: [...question.options] })));
      }
    }

    const savedTotal = Number(state?.total);
    this.total.set(savedTotal > 0 ? Math.round(savedTotal) : FLASH_QUESTIONS);
    const savedIndex = Number(state?.index);
    this.indices.clear();
    this.players.forEach((playerName) => {
      const own = Number(state?.indices?.[playerName]);
      const value = Number.isFinite(own) ? own : savedIndex;
      this.indices.set(playerName, Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0);
    });
    this.index.set(Math.max(0, ...[...this.indices.values()]));
    this.done.clear();
    if (Array.isArray(state?.done)) {
      for (const name of state.done) {
        const playerName = String(name ?? '').trim();
        if (playerName && this.players.includes(playerName)) this.done.add(playerName);
      }
    }
    const savedOrder = Array.isArray(state?.finishOrder) ? state.finishOrder : [...this.done];
    const finishOrder: string[] = [...new Set<string>(
      (savedOrder as unknown[])
        .map((name) => String(name ?? '').trim())
        .filter((name) => Boolean(name) && this.players.includes(name)),
    )];
    this.done.forEach((name) => {
      if (!finishOrder.includes(name)) finishOrder.push(name);
    });
    this.finishOrder.set(finishOrder);

    this.scoreMap.clear();
    this.players.forEach((playerName) => this.scoreMap.set(playerName, 0));
    if (Array.isArray(state?.scores)) {
      for (const row of state.scores) {
        const name = String(row?.playerName ?? '').trim();
        if (!name) continue;
        this.scoreMap.set(name, Number(row?.score) || 0);
      }
    }
    this.refreshTotals();

    this.categoryPicks.clear();
    if (Array.isArray(state?.votes)) {
      for (const vote of state.votes) {
        const name = String(vote?.playerName ?? '').trim();
        const category = String(vote?.category ?? '').trim();
        if (!name || !category || !this.categoryNames().includes(category)) continue;
        this.categoryPicks.set(name, category);
      }
    }
    this.refreshCategoryVotes();

    const byTeam: Record<string, string> = {};
    const savedCategories = state?.categoriesByTeam;
    if (savedCategories && typeof savedCategories === 'object') {
      this.players.forEach((playerName) => {
        const category = String(savedCategories[playerName] ?? '').trim();
        if (category && this.categoryNames().includes(category)) byTeam[playerName] = category;
      });
    }
    const savedCategory = String(state?.chosenCategory ?? '').trim();
    this.players.forEach((playerName) => {
      if (byTeam[playerName]) return;
      const voted = this.categoryPicks.get(playerName) ?? '';
      const fallback = voted || (savedCategory !== 'SCELTA LIBERA' ? savedCategory : '');
      const category = fallback || this.sequences.get(playerName)?.[0]?.category || '';
      if (category && this.categoryNames().includes(category)) byTeam[playerName] = category;
    });
    this.categoriesByTeam.set(byTeam);
    const distinct = [...new Set(Object.values(byTeam))];
    if (distinct.length) {
      this.chosenCategory.set(distinct.length === 1 ? distinct[0] : 'SCELTA LIBERA');
    } else {
      this.chosenCategory.set(savedCategory);
    }

    this.answers.clear();
    if (Array.isArray(state?.answers)) {
      for (const answer of state.answers) {
        const name = String(answer?.playerName ?? '').trim();
        const index = Number(answer?.index);
        if (!name || !Number.isInteger(index)) continue;
        const current = this.indices.get(name) ?? 0;
        const savedQuestion = Number(answer?.questionIndex);
        const questionIndex = Number.isFinite(savedQuestion) ? Math.floor(savedQuestion) : current;
        if (questionIndex !== current) continue;
        this.answers.set(name, { index, at: 0, questionIndex });
      }
    }

    this.message.set(String(state?.message ?? ''));
    this.rushExpired = state?.rushExpired === true;
    if (state?.reveals && typeof state.reveals === 'object') {
      this.reveals.set(state.reveals);
    } else if (state?.reveal && Array.isArray(state.reveal.rows)) {
      // Checkpoint precedente a N-04: un solo reveal per tutte le squadre. Si
      // spezza per squadra, così la ripresa resta leggibile.
      const legacy: Record<string, Reveal> = {};
      for (const playerName of this.players) {
        const row = state.reveal.rows.find((entry: any) => entry?.playerName === playerName);
        legacy[playerName] = {
          heading: String(state.reveal.heading ?? ''),
          rows: row ? [{ ...row }] : [],
        };
      }
      this.reveals.set(legacy);
    } else {
      this.reveals.set({});
    }
    this.deltas.set(state?.deltas && typeof state.deltas === 'object' ? state.deltas : {});

    this.players.forEach((playerName) => {
      if (this.done.has(playerName)) return;
      const index = this.indices.get(playerName) ?? 0;
      if (index >= this.total() || !this.sequences.get(playerName)?.[index]) this.done.add(playerName);
    });

    const savedSeconds = Number(state?.secondsLeft);
    const savedAt = Number(state?.savedAt);
    // In pausa il tempo trascorso prima del ricaricamento non consuma il conto.
    const savedPaused = state?.paused === true;
    const elapsed = savedPaused || !(Number.isFinite(savedAt) && savedAt > 0)
      ? 0
      : Math.max(0, Math.floor((Date.now() - savedAt) / 1000));
    const seconds = Number.isFinite(savedSeconds) ? Math.max(0, Math.round(savedSeconds) - elapsed) : 0;

    if (phase === Phase.FINALE) {
      this.phase.set(Phase.FINALE);
      this.secondsLeft.set(0);
      const savedFinale = Number(state?.finaleDelayMs);
      let finaleMs: number;
      if (Number.isFinite(savedFinale) && savedFinale > 0) {
        const elapsedMs = savedPaused || !(Number.isFinite(savedAt) && savedAt > 0)
          ? 0
          : Math.max(0, Date.now() - savedAt);
        finaleMs = Math.max(0, savedFinale - elapsedMs);
      } else {
        finaleMs = (seconds > 0 ? seconds : 3) * 1000;
      }
      this.finaleDelayMs = finaleMs;
      this.finaleClockAt = this.paused ? 0 : Date.now();
      this.publish();
      this.later(finaleMs, () => this.finished.emit());
      return;
    }

    if (phase === Phase.INTRO) {
      // N-51: l'ingresso è una fase vera, con il suo tempo residuo.
      this.phase.set(Phase.INTRO);
      this.startClock(seconds > 0 ? seconds : CAVALLO_INTRO_SECONDS, () => this.startCategoryVote());
      return;
    }

    if (phase === Phase.LOADING) {
      const categories = this.categoriesByTeam();
      if (Object.keys(categories).length) {
        this.loadRushQuestionsByTeam(categories);
      } else if (this.chosenCategory()) {
        const all: Record<string, string> = {};
        this.players.forEach((playerName) => (all[playerName] = this.chosenCategory()));
        this.loadRushQuestionsByTeam(all);
      } else {
        this.startCategoryVote();
      }
      return;
    }

    if (phase === Phase.REVEAL) {
      // Checkpoint vecchio: il reveal era unico. Ora ogni squadra ha il suo.
      this.phase.set(Phase.QUESTION);
      this.startClock(seconds, () => this.expireRush());
      this.players.forEach((playerName) => {
        if (this.done.has(playerName)) return;
        if (this.reveals()[playerName]) this.scheduleAdvance(playerName);
        else if (this.answers.has(playerName)) this.revealPlayer(playerName);
        else this.startPlayerQuestion(playerName);
      });
      this.publish();
      this.saveCheckpoint();
      return;
    }

    if (phase === Phase.QUESTION) {
      this.phase.set(Phase.QUESTION);
      this.startClock(seconds, () => this.expireRush());
      this.players.forEach((playerName) => {
        if (this.done.has(playerName)) return;
        if (this.reveals()[playerName]) this.scheduleAdvance(playerName);
        else if (this.answers.has(playerName)) this.revealPlayer(playerName);
        else this.startPlayerQuestion(playerName);
      });
      this.publish();
      this.saveCheckpoint();
      return;
    }

    // Votazione della categoria: si riprendono i voti già arrivati.
    this.phase.set(Phase.CATEGORY);
    this.startClock(seconds > 0 ? seconds : CATEGORY_SECONDS, () => this.closeCategoryVote());
    this.finishCategoryEarly();
  }

  private saveCheckpoint(): void {
    this.checkpoint.emit({
      phase: this.phase(),
      secondsLeft: this.secondsLeft(),
      paused: this.paused,
      savedAt: Date.now(),
      chosenCategory: this.chosenCategory(),
      categoriesByTeam: { ...this.categoriesByTeam() },
      // Le sequenze sono per squadra: il checkpoint le conserva tutte.
      questionsByTeam: Object.fromEntries(
        [...this.sequences].map(([playerName, questions]) => [
          playerName,
          questions.map((question) => ({ ...question, options: [...question.options] })),
        ]),
      ),
      index: this.index(),
      indices: Object.fromEntries([...this.indices]),
      done: [...this.done],
      finishOrder: this.finishOrder(),
      total: this.total(),
      scores: this.totals(),
      votes: this.categoryVotesView(),
      answers: [...this.answers].map(([playerName, answer]) => ({
        playerName,
        index: answer.index,
        questionIndex: answer.questionIndex,
      })),
      deltas: { ...this.deltas() },
      reveals: this.reveals(),
      message: this.message(),
      rushExpired: this.rushExpired,
      finaleDelayMs: this.phase() === Phase.FINALE ? this.finaleLeftMs() : 0,
    });
  }

  /** Tempo residuo della finale: fermo in pausa, riparte dalla pausa. */
  private finaleLeftMs(): number {
    if (this.phase() !== Phase.FINALE) return 0;
    if (!this.finaleClockAt) return Math.max(0, this.finaleDelayMs);
    return Math.max(0, this.finaleDelayMs - (Date.now() - this.finaleClockAt));
  }

  private freezeFinaleClock(): void {
    if (this.phase() !== Phase.FINALE || !this.finaleClockAt) return;
    this.finaleDelayMs = this.finaleLeftMs();
    this.finaleClockAt = 0;
  }

  private resumeFinaleClock(): void {
    if (this.phase() !== Phase.FINALE || this.finaleClockAt) return;
    this.finaleClockAt = Date.now();
  }

  ngOnDestroy(): void {
    this.clearAllPlayerTimers();
    this.pause.dispose();
  }

  letter(index: number): string {
    return String.fromCharCode(65 + index);
  }

  categoryNames(): string[] {
    const active = this.categories.filter((category) => category.active !== false);
    const names = active.map((category) => category.name).filter(Boolean);
    return names.length ? names : ['CULTURA GENERALE'];
  }

  categoryVotes(category: string): number {
    return this.categoryVoteCounts()[category] ?? 0;
  }

  /** Riga del tabellone per il tavolo, 0 se non ha guadagnato nell'ultimo reveal. */
  deltaFor(playerName: string): number {
    return this.deltas()[playerName] ?? 0;
  }


  subtitle(): string {
    const category = this.chosenCategory();
    switch (this.phase()) {
      case Phase.INTRO:
        return 'Otto domande flash, una categoria per squadra.';
      case Phase.CATEGORY:
        return 'Ogni squadra sceglie la sua categoria dal telefono.';
      case Phase.LOADING:
        return 'Preparo le domande per ogni categoria.';
      case Phase.QUESTION:
        return category === 'SCELTA LIBERA'
          ? 'Categorie scelte dalle squadre · rush da un minuto.'
          : category ? 'Categoria ' + category + ' · rush da un minuto.' : 'Rush da un minuto.';
      case Phase.REVEAL:
        return 'Risposta esatta, si riparte subito.';
      case Phase.FINALE:
        return 'Classifica del bonus: giuste su totali.';
      default:
        return 'Otto domande flash, una dopo l\'altra.';
    }
  }

  call(): string {
    switch (this.phase()) {
      case Phase.INTRO:
        return 'PREPARATE I TELEFONI';
      case Phase.CATEGORY:
        return 'VOTATE SUL TELEFONO';
      case Phase.LOADING:
        return 'PREPARO LE DOMANDE';
      case Phase.QUESTION:
        return 'RISPONDETE';
      case Phase.REVEAL:
        return 'GIUSTE';
      case Phase.FINALE:
        return 'BONUS CHIUSO';
      default:
        return 'SI PARTE';
    }
  }

  clockWord(): string {
    switch (this.phase()) {
      case Phase.LOADING:
        return '···';
      case Phase.REVEAL:
        return 'PUNTI';
      case Phase.FINALE:
        return 'FINE';
      default:
        return 'VIA';
    }
  }

  boardState(): string {
    switch (this.phase()) {
      case Phase.REVEAL:
        return 'AGGIORNATO';
      case Phase.FINALE:
        return Phase.FINALE;
      default:
        return 'IN DIRETTA';
    }
  }

  /** Spiega il premio unico quando il tabellone ha più primi. */
  winnerNote(): string {
    if (!this.winnerName()) return 'Nessuna risposta giusta: premio non assegnato.';
    if (!this.winnerTie()) return 'Miglior punteggio della rush.';
    const rows = this.boardRows();
    const best = rows.reduce((max, row) => Math.max(max, row.score), 0);
    const leaders = rows.filter((row) => row.score === best).map((row) => row.playerName);
    const order = this.finishOrder();
    return leaders.some((name) => order.includes(name))
      ? 'Pari punti: vince chi ha chiuso prima le otto domande.'
      : 'Pari punti e nessuna ha chiuso: vince la prima in elenco.';
  }

  private onStatus(status: any): void {
    if (status?.action !== 'CAVALLO_ACTION') return;
    // Pausa della TV: scelta e risposta arrivate dal telefono non contano.
    if (this.pause.isSuspended) return;

    const playerName = String(status.playerName ?? '').trim();
    if (!playerName || !this.players.includes(playerName)) return;

    if (status.kind === Phase.CATEGORY) {
      if (this.phase() !== Phase.CATEGORY) return;
      const category = String(status.value ?? '').trim();
      if (!this.categoryNames().includes(category)) return;
      if (this.categoryPicks.has(playerName)) return;

      this.categoryPicks.set(playerName, category);
      this.refreshCategoryVotes();
      this.publish();
      this.saveCheckpoint();
      this.finishCategoryEarly();
      return;
    }

    if (status.kind === 'ANSWER') {
      if (this.phase() !== Phase.QUESTION || this.rushExpired) return;
      const index = Number(status.value);
      const current = this.stepQuestion(playerName);
      const questionIndex = this.indices.get(playerName) ?? 0;
      const requested = Number(status.questionIndex);
      if (!current || !Number.isInteger(index) || index < 0 || index >= current.options.length) return;
      if (Number.isInteger(requested) && requested !== questionIndex) return;
      if (this.answers.has(playerName) || this.reveals()[playerName]) return;

      this.answers.set(playerName, { index, at: Date.now(), questionIndex });
      this.clearQuestionTimer(playerName);
      // La risposta di una squadra non aspetta le altre: si rivela subito e
      // la sua prossima domanda parte dopo il proprio tempo di lettura.
      this.revealPlayer(playerName);
    }
  }

  /** N-51: attesa e ingresso dedicati, poi la votazione della categoria. */
  private startIntro(): void {
    this.phase.set(Phase.INTRO);
    this.secondsLeft.set(CAVALLO_INTRO_SECONDS);
    this.publish();
    this.saveCheckpoint();
    this.startClock(CAVALLO_INTRO_SECONDS, () => this.startCategoryVote());
  }

  private startCategoryVote(): void {
    console.info('[CAVALLO][TV] votazione categoria', {
      players: this.players.length,
      categorie: this.categoryNames().length,
    });
    this.phase.set(Phase.CATEGORY);
    this.clearAllPlayerTimers();
    this.categoryPicks.clear();
    this.answers.clear();
    this.indices.clear();
    this.done.clear();
    this.finishOrder.set([]);
    this.categoriesByTeam.set({});
    this.reveals.set({});
    this.deltas.set({});
    this.index.set(0);
    this.rushExpired = false;
    this.scoreMap.forEach((_, name) => this.scoreMap.set(name, 0));
    this.refreshTotals();
    this.refreshCategoryVotes();
    this.chosenCategory.set('');
    this.message.set('');
    if (this.preview) this.seedPreviewCategoryVotes();
    this.startClock(this.preview ? 2 : CATEGORY_SECONDS, () => this.closeCategoryVote());
    this.saveCheckpoint();
  }

  private seedPreviewCategoryVotes(): void {
    const names = this.categoryNames();
    if (!names.length) return;
    this.later(500, () => {
      if (this.phase() !== Phase.CATEGORY) return;
      for (const playerName of this.players) {
        this.categoryPicks.set(playerName, names[Math.floor(Math.random() * names.length)]);
      }
      this.refreshCategoryVotes();
      this.publish();
    });
  }

  private refreshCategoryVotes(): void {
    this.categoryVotesView.set(
      [...this.categoryPicks.entries()].map(([playerName, category]) => ({ playerName, category })),
    );
    const counts: Record<string, number> = {};
    this.categoryPicks.forEach((category) => {
      counts[category] = (counts[category] ?? 0) + 1;
    });
    this.categoryVoteCounts.set(counts);
  }

  private finishCategoryEarly(): void {
    if (this.phase() !== Phase.CATEGORY) return;
    if (this.players.length === 0) return;
    if (!this.players.every((playerName) => this.categoryPicks.has(playerName))) return;
    this.pause.clearClock();
    this.closeCategoryVote();
  }

  private closeCategoryVote(): void {
    if (this.phase() !== Phase.CATEGORY) return;
    console.info('[CAVALLO][TV] categoria chiusa', {
      voti: this.categoryVoteCounts(),
    });

    // Non vince una categoria sola: ogni squadra porta la propria scelta.
    const fallback = this.categoryNames()[0] ?? 'CULTURA GENERALE';
    const byTeam: Record<string, string> = {};
    this.players.forEach((playerName) => {
      byTeam[playerName] = this.categoryPicks.get(playerName) ?? fallback;
    });
    this.loadRushQuestionsByTeam(byTeam);
  }

  /** Categorie decise: ogni squadra riceve le otto domande della sua. */
  private loadRushQuestionsByTeam(byTeam: Record<string, string>): void {
    this.categoriesByTeam.set({ ...byTeam });
    const categories = [...new Set(this.players.map((playerName) => byTeam[playerName]).filter(Boolean))];
    this.chosenCategory.set(categories.length === 1 ? categories[0] : 'SCELTA LIBERA');
    this.phase.set(Phase.LOADING);
    this.secondsLeft.set(0);
    this.publish();
    this.saveCheckpoint();

    if (this.preview) {
      this.sequences.clear();
      this.assignGroupSequences(this.players, this.readQuestions(PREVIEW_QUESTIONS));
      this.later(350, () => this.startRush());
      return;
    }

    // Un blocco per categoria: chi ha scelto la stessa categoria non ripete
    // le domande, chi ha scelto un'altra gioca il proprio blocco.
    const groups = new Map<string, string[]>();
    this.players.forEach((playerName) => {
      const category = byTeam[playerName] ?? this.categoryNames()[0] ?? 'CULTURA GENERALE';
      const names = groups.get(category) ?? [];
      names.push(playerName);
      groups.set(category, names);
    });

    const requests = [...groups.entries()].map(([category, names]) =>
      this.gameService
        .getCavalloQuestions(this.gameId, category, FLASH_QUESTIONS * names.length)
        .pipe(
          map((rows) => ({ names, pool: this.readQuestions(rows) })),
          catchError(() => of({ names, pool: [] as RushQuestion[] })),
        ),
    );

    forkJoin(requests).subscribe({
      next: (results) => {
        if (results.some((result) => !result.pool.length)) {
          this.message.set('Nessuna domanda disponibile per una delle categorie scelte.');
          this.finale(true);
          return;
        }
        this.sequences.clear();
        results.forEach((result) => this.assignGroupSequences(result.names, result.pool));
        this.startRush();
      },
      error: () => {
        this.message.set('Domande non disponibili: riprova dal bonus.');
        this.finale(true);
      },
    });
  }

  /** Un solo cronometro per la rush; ogni squadra ha il suo passo. */
  private startRush(): void {
    this.pause.clearClock();
    this.clearAllPlayerTimers();
    this.rushExpired = false;
    this.indices.clear();
    this.done.clear();
    this.answers.clear();
    this.reveals.set({});
    this.deltas.set({});
    this.players.forEach((playerName) => this.indices.set(playerName, 0));
    this.index.set(0);
    this.phase.set(Phase.QUESTION);
    this.startClock(this.preview ? 8 : RUSH_SECONDS, () => this.expireRush());
    this.players.forEach((playerName) => this.startPlayerQuestion(playerName));
    if (this.preview) this.seedPreviewAnswers();
    this.publish();
    this.saveCheckpoint();
    if (this.players.length && this.players.every((playerName) => this.done.has(playerName))) {
      this.finale(false);
    }
  }

  /** Ogni squadra parte dalla sua domanda e ha il suo tempo di risposta. */
  private startPlayerQuestion(playerName: string): void {
    if (this.phase() !== Phase.QUESTION || this.rushExpired) return;
    this.clearQuestionTimer(playerName);
    this.clearAdvanceTimer(playerName);
    const current = this.stepQuestion(playerName);
    if (!current) {
      this.markDone(playerName);
      return;
    }
    this.answers.delete(playerName);
    this.reveals.update((reveals) => {
      const next = { ...reveals };
      delete next[playerName];
      return next;
    });
    this.deltas.update((deltas) => {
      const next = { ...deltas };
      delete next[playerName];
      return next;
    });
    this.scheduleQuestionReveal(playerName);
  }

  /**
   * FF-08: la domanda non ha scadenza. Resta aperta finché la squadra risponde
   * o finisce la rush: nessun timer, nessuna auto-chiusura a 7 s.
   */
  private scheduleQuestionReveal(_playerName: string): void {
    this.clearQuestionTimer(_playerName);
  }

  private scheduleAdvance(playerName: string): void {
    this.clearAdvanceTimer(playerName);
    const cancel = this.pause.later(this.preview ? 700 : REVEAL_MS, () => {
      this.advanceTimers.delete(playerName);
      this.advancePlayer(playerName);
    });
    this.advanceTimers.set(playerName, cancel);
  }

  private expireRush(): void {
    this.rushExpired = true;
    this.pause.clearClock();
    this.clearAllPlayerTimers();
    if (this.phase() === Phase.QUESTION) {
      this.players.forEach((playerName) => {
        if (!this.done.has(playerName) && !this.reveals()[playerName]) {
          this.revealPlayer(playerName, false);
        }
      });
    }
    this.publish();
    this.saveCheckpoint();
    this.later(this.preview ? 700 : REVEAL_MS, () => this.finale(false));
  }

  private seedPreviewAnswers(): void {
    if (!this.players.length) return;
    this.later(650, () => {
      if (this.phase() !== Phase.QUESTION) return;
      for (const playerName of this.players) {
        if (this.done.has(playerName) || this.reveals()[playerName] || this.answers.has(playerName)) continue;
        const current = this.stepQuestion(playerName);
        if (!current) continue;
        const index =
          Math.random() < 0.45
            ? current.correctIndex
            : Math.floor(Math.random() * current.options.length);
        this.answers.set(playerName, {
          index,
          at: Date.now(),
          questionIndex: this.indices.get(playerName) ?? 0,
        });
        this.clearQuestionTimer(playerName);
        this.revealPlayer(playerName);
      }
    });
  }

  /** Risposta esatta e risposta data: solo per la squadra che ha giocato. */
  private revealPlayer(playerName: string, advance = true): void {
    if (this.phase() !== Phase.QUESTION) return;
    const current = this.stepQuestion(playerName);
    if (!current || this.reveals()[playerName]) return;
    this.clearQuestionTimer(playerName);

    const answer = this.answers.get(playerName);
    const correct = !!answer && answer.index === current.correctIndex;
    if (correct) this.addCorrect(playerName);
    const reveal: Reveal = {
      heading: `RISPOSTA ESATTA: ${current.options[current.correctIndex] ?? '—'}`,
      rows: [{
        playerName,
        label: answer ? current.options[answer.index] ?? '—' : '—',
        points: correct ? 1 : 0,
      }],
    };
    this.reveals.update((reveals) => ({ ...reveals, [playerName]: reveal }));
    this.deltas.update((deltas) => ({ ...deltas, [playerName]: correct ? 1 : 0 }));
    this.answers.delete(playerName);
    // L'ottava risposta chiude la squadra: l'ordine vale già da qui, non
    // dopo l'attesa del reveal. Così la scadenza della rush non cancella il
    // criterio del premio a pari punti.
    if ((this.indices.get(playerName) ?? 0) + 1 >= this.total()) {
      this.finishOrder.update((order) => (order.includes(playerName) ? order : [...order, playerName]));
    }
    this.publish();
    this.saveCheckpoint();

    if (advance && !this.rushExpired) this.scheduleAdvance(playerName);
  }

  /** Avanza solo questa squadra: le altre restano sul loro passo. */
  private advancePlayer(playerName: string): void {
    if (this.phase() !== Phase.QUESTION) return;
    const next = (this.indices.get(playerName) ?? 0) + 1;
    this.indices.set(playerName, next);
    this.index.set(Math.max(this.index(), next));
    this.reveals.update((reveals) => {
      const copy = { ...reveals };
      delete copy[playerName];
      return copy;
    });
    this.deltas.update((deltas) => {
      const copy = { ...deltas };
      delete copy[playerName];
      return copy;
    });

    const question = this.stepQuestion(playerName);
    if (!question || next >= this.total()) {
      this.markDone(playerName);
      this.publish();
      this.saveCheckpoint();
      if (this.players.length && this.players.every((name) => this.done.has(name))) {
        this.finale(false);
      }
      return;
    }

    this.startPlayerQuestion(playerName);
    this.publish();
    this.saveCheckpoint();
  }

  private markDone(playerName: string): void {
    this.done.add(playerName);
    this.finishOrder.update((order) => (order.includes(playerName) ? order : [...order, playerName]));
    this.clearQuestionTimer(playerName);
    this.clearAdvanceTimer(playerName);
    this.reveals.update((reveals) => {
      const copy = { ...reveals };
      delete copy[playerName];
      return copy;
    });
    this.deltas.update((deltas) => {
      const copy = { ...deltas };
      delete copy[playerName];
      return copy;
    });
  }

  private finale(empty: boolean): void {
    if (this.phase() === Phase.FINALE) return;
    this.pause.clearClock();
    this.clearAllPlayerTimers();
    this.phase.set(Phase.FINALE);
    this.secondsLeft.set(0);
    this.deltas.set({});
    if (empty) {
      this.total.set(0);
    }
    this.finaleDelayMs = this.preview ? 4000 : empty ? 5000 : 7000;
    this.finaleClockAt = this.paused ? 0 : Date.now();
    this.publish();
    this.saveCheckpoint();
    this.later(this.finaleDelayMs, () => this.finished.emit());
  }

  private startClock(seconds: number, onEnd: () => void): void {
    this.pause.clearClock();
    this.secondsLeft.set(seconds);
    this.publish();
    this.pause.startClock(() => {
      const next = Math.max(0, this.secondsLeft() - 1);
      this.secondsLeft.set(next);
      this.publish();
      if (next > 0) return true;
      onEnd();
      return false;
    });
  }

  private addCorrect(playerName: string): void {
    this.scoreMap.set(playerName, (this.scoreMap.get(playerName) ?? 0) + 1);
    this.refreshTotals();
  }

  /** Categoria della squadra, mostrata sul tabellone della TV. */
  categoryFor(playerName: string): string {
    return this.categoriesByTeam()[playerName] ?? this.stepQuestion(playerName)?.category ?? '';
  }

  private refreshTotals(): void {
    // La TV parte dalla squadra peggiore: l'ordine è crescente per giuste e
    // il primo posto resta in fondo, dove il tabellone lo evidenzia.
    this.totals.set(
      [...this.scoreMap.entries()]
        .map(([playerName, score]) => ({ playerName, score }))
        .sort((a, b) => a.score - b.score),
    );
  }

  /** Domanda della squadra al passo corrente: la legge anche la TV. */
  questionFor(playerName: string): { text: string; options: string[] } | null {
    const current = this.stepQuestion(playerName);
    return current ? { text: current.question, options: current.options } : null;
  }

  private stepQuestion(playerName: string): RushQuestion | undefined {
    return this.sequences.get(playerName)?.[this.indices.get(playerName) ?? 0];
  }

  private readQuestions(rows: any): RushQuestion[] {
    return Array.isArray(rows)
      ? rows
        .filter((row: any) => row && typeof row.question === 'string'
          && Array.isArray(row.options) && row.options.length > 0)
        .map((row: any) => ({
          question: String(row.question),
          options: row.options.map((option: any) => String(option)),
          correctIndex: Number(row.correctIndex) || 0,
          category: String(row.category ?? ''),
        }))
      : [];
  }

  /** Otto domande a testa dentro il blocco della propria categoria. */
  private assignGroupSequences(playerNames: string[], pool: RushQuestion[]): void {
    this.total.set(FLASH_QUESTIONS);
    if (!pool.length) return;
    playerNames.forEach((playerName, teamIndex) => {
      const sequence: RushQuestion[] = [];
      for (let step = 0; step < FLASH_QUESTIONS; step += 1) {
        const source = pool[(teamIndex * FLASH_QUESTIONS + step) % pool.length];
        if (!source) break;
        sequence.push({ ...source, options: [...source.options] });
      }
      this.sequences.set(playerName, sequence);
    });
  }

  private publish(): void {
    // Ogni telefono legge la propria domanda e la propria categoria dalla
    // mappa; la risposta esatta resta in TV e non esce mai nello stato.
    const categoriesByTeam = this.categoriesByTeam();
    const questions: Record<string, { index: number; total: number; text: string; options: string[]; category: string }> = {};
    const done: Record<string, boolean> = {};
    for (const playerName of this.players) {
      const current = this.stepQuestion(playerName);
      if (current) {
        questions[playerName] = {
          index: (this.indices.get(playerName) ?? 0) + 1,
          total: this.total(),
          text: current.question,
          options: current.options,
          category: current.category || categoriesByTeam[playerName] || this.chosenCategory(),
        };
      }
      if (this.done.has(playerName)) done[playerName] = true;
    }
    this.ws.broadcastStatus(this.gameId, {
      action: 'CAVALLO_STATE',
      state: {
        phase: this.phase(),
        secondsLeft: this.secondsLeft(),
        categories: this.categoryNames(),
        categoriesByTeam,
        votes: this.categoryVotesView(),
        chosenCategory: this.chosenCategory(),
        questions,
        reveals: this.reveals(),
        done,
        scores: this.totals(),
        message: this.message(),
      },
    });
  }

  private later(ms: number, action: () => void): void {
    this.pause.later(ms, action);
  }

  private clearQuestionTimer(playerName: string): void {
    const cancel = this.questionTimers.get(playerName);
    cancel?.();
    this.questionTimers.delete(playerName);
  }

  private clearAdvanceTimer(playerName: string): void {
    const cancel = this.advanceTimers.get(playerName);
    cancel?.();
    this.advanceTimers.delete(playerName);
  }

  private clearAllPlayerTimers(): void {
    [...this.questionTimers.values()].forEach((cancel) => cancel());
    [...this.advanceTimers.values()].forEach((cancel) => cancel());
    this.questionTimers.clear();
    this.advanceTimers.clear();
  }
}
