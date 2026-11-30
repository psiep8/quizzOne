import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  TreasureHuntCell,
  TreasureHuntGame,
  TreasureHuntPlayer,
} from '../../treasure-hunt/treasure-hunt-game.component';
import { DEFAULT_TREASURE_MAP, TreasureMap } from '../../treasure-hunt/treasure-map';
import { WebSocketService } from '../../../core/websocket/web-socket.service';
import { LeaderboardService } from '../../../core/services/leaderboard.service';
import { WsAction } from '../../../shared/enums/ws-action';
import {
  BONUS_CACCIA_COIN_POINTS,
  BONUS_CACCIA_SECONDS,
} from '../../../shared/models/scoring-rules';
import { coinCountFor, pickCoins } from './caccia-coins';

const TEAM_COLORS = ['#ff4d2e', '#ffc53d', '#2f5bff', '#8be3c4'];
const WALKABLE = new Set(['R', 'G']);

type Phase = 'INTRO' | 'PLAY' | 'FINALE';

interface BonusPlayer {
  readonly name: string;
}

interface PalataGridFile {
  grid: string[];
}

/**
 * Caccia al tesoro di Palata: il bonus vero. La TV tiene lo stato (timer,
 * monete, posizioni), lo pubblica su `CACCIA_STATE` e assegna i punti quando un
 * telefono manda `CACCIA_ACTION` per una moneta; i telefoni si muovono sulla
 * stessa mappa e mandano la loro cella.
 */
@Component({
  selector: 'app-caccia-bonus',
  standalone: true,
  imports: [TreasureHuntGame],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-treasure-hunt-game
      mode="tv"
      [map]="map()"
      [players]="dots()"
      [coins]="coins()"
      [secondsLeft]="secondsLeft()"
      [started]="phase() === 'PLAY'" />
    <div class="cb-hud">
      <span class="cb-tag">CACCIA AL TESORO</span>
      <span class="cb-time">{{ secondsLeft() }}s</span>
      <span class="cb-coins">{{ coins().length }} monete in giro</span>
      @if (phase() === 'FINALE') {
        <span class="cb-end">CACCIA CHIUSA</span>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      position: fixed;
      inset: 0;
      z-index: 99991;
    }
    .cb-hud {
      position: absolute;
      top: 14px;
      left: 16px;
      display: flex;
      align-items: center;
      gap: 8px;
      font-family: var(--font-mono);
      font-size: 0.72rem;
      letter-spacing: 0.08em;
    }
    .cb-tag {
      padding: 4px 10px;
      background: var(--acid);
      color: var(--coal);
      border: 2px solid var(--coal);
      box-shadow: 3px 3px 0 var(--coal);
      font-weight: 700;
    }
    .cb-time,
    .cb-coins,
    .cb-end {
      padding: 4px 10px;
      background: var(--paper);
      color: var(--coal);
      border: 2px solid var(--coal);
      box-shadow: 3px 3px 0 var(--tomato);
    }
    .cb-end {
      background: var(--tomato);
      color: var(--paper);
    }
  `,
})
export class CacciaBonus implements OnInit {
  readonly gameId = input.required<number>();
  /** La mappa da giocare: cambia solo la config, non il componente. */
  readonly map = input<TreasureMap>(DEFAULT_TREASURE_MAP);
  readonly players = input<readonly (string | BonusPlayer)[]>([]);
  readonly paused = input(false);
  readonly seconds = input(BONUS_CACCIA_SECONDS);
  readonly finished = output<void>();

  private readonly ws = inject(WebSocketService);
  private readonly leaderboard = inject(LeaderboardService);
  private readonly destroyRef = inject(DestroyRef);

  readonly phase = signal<Phase>('INTRO');
  readonly secondsLeft = signal(BONUS_CACCIA_SECONDS);
  readonly coins = signal<readonly TreasureHuntCell[]>([]);
  private readonly positions = signal<ReadonlyMap<string, TreasureHuntCell>>(new Map());
  private grid: string[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly colors = new Map<string, string>();

  readonly dots = computed<TreasureHuntPlayer[]>(() => {
    const positions = this.positions();
    return this.names().map((name) => ({
      name,
      color: this.colors.get(name) ?? TEAM_COLORS[0],
      cell: positions.get(name) ?? this.startCell,
    }));
  });

  private startCell: TreasureHuntCell = [0, 0];

  private names(): string[] {
    return this.players().map((player) =>
      typeof player === 'string' ? player : player.name,
    );
  }

  async ngOnInit(): Promise<void> {
    this.names().forEach((name, index) => {
      this.colors.set(name, TEAM_COLORS[index % TEAM_COLORS.length]);
    });

    const base = this.map().assets;
    let phoneGrid: string[] = [];
    try {
      const [tv, phone] = await Promise.all([
        fetch(`${base}/grid.json`).then((response) => response.json() as Promise<PalataGridFile>),
        fetch(`${base}/phone-grid.json`).then((response) =>
          response.json() as Promise<PalataGridFile>,
        ),
      ]);
      this.grid = tv.grid;
      phoneGrid = phone.grid;
    } catch {
      this.grid = [];
    }
    this.startCell = this.randomWalkable();
    // Tre monete ogni quattro partecipanti, solo dove si può camminare.
    this.coins.set(pickCoins(phoneGrid, coinCountFor(this.names().length)));

    this.ws.status$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((status) => this.onStatus(status));

    this.phase.set('PLAY');
    this.secondsLeft.set(this.seconds());
    this.publish();
    this.timer = setInterval(() => this.tick(), 1000);
    this.destroyRef.onDestroy(() => this.stopTimer());
  }

  private tick(): void {
    if (this.paused() || this.phase() !== 'PLAY') {
      return;
    }
    const left = this.secondsLeft() - 1;
    this.secondsLeft.set(Math.max(0, left));
    if (left <= 0) {
      this.phase.set('FINALE');
      this.stopTimer();
      this.publish();
      this.finished.emit();
      return;
    }
    this.publish();
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private onStatus(status: any): void {
    // In pausa il gioco è fermo: nemmeno le monete si incassano.
    if (this.paused() || status?.action !== WsAction.CACCIA_ACTION || this.phase() !== 'PLAY') {
      return;
    }
    const name = String(status.playerName ?? '').trim();
    if (!name || !this.names().includes(name)) {
      return;
    }
    const cell = status.cell as [number, number] | undefined;
    if (!cell || !this.isWalkable(cell[0], cell[1])) {
      return;
    }
    // Il telefono manda celle da 4,5 m: sulla TV si disegna una cella ogni due.
    const next = new Map(this.positions());
    next.set(name, [Math.floor(cell[0] / 2), Math.floor(cell[1] / 2)]);
    this.positions.set(next);

    if (status.type === 'COIN') {
      const key = `${cell[0]},${cell[1]}`;
      const present = this.coins().some(([x, y]) => `${x},${y}` === key);
      if (present) {
        this.coins.set(this.coins().filter(([x, y]) => `${x},${y}` !== key));
        this.leaderboard.addPoints(name, BONUS_CACCIA_COIN_POINTS, true);
      }
    }
    this.publish();
  }

  private publish(): void {
    this.ws.broadcastStatus(this.gameId(), {
      action: WsAction.CACCIA_STATE,
      state: {
        phase: this.phase(),
        secondsLeft: this.secondsLeft(),
        coins: this.coins(),
        players: this.dots(),
      },
    });
  }

  private randomWalkable(): TreasureHuntCell {
    const rows = this.grid.length;
    const columns = this.grid[0]?.length ?? 0;
    if (!rows || !columns) {
      return this.startCell;
    }
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const x = Math.floor(Math.random() * columns);
      const y = Math.floor(Math.random() * rows);
      if (this.isWalkable(x, y)) {
        return [x, y];
      }
    }
    return this.startCell;
  }

  private isWalkable(x: number, y: number): boolean {
    const row = this.grid[y];
    return Boolean(row && WALKABLE.has(row[x]));
  }
}
