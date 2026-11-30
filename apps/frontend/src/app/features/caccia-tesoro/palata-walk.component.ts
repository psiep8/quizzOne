import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';

type Dir = 'up' | 'down' | 'left' | 'right';

const TILE = 16;
const STEP_MS = 140;
const WALKABLE = new Set(['R', 'G']);

const DIR_VECTORS: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

/** Riga dello sprite: down, left, right, up (2 frame ciascuna). */
const DIR_ROW: Record<Dir, number> = { down: 0, left: 1, right: 2, up: 3 };

const DIR_LABEL: Record<Dir, string> = {
  up: 'su',
  down: 'giù',
  left: 'sinistra',
  right: 'destra',
};

const KEY_DIR: Record<string, Dir> = {
  arrowup: 'up',
  w: 'up',
  arrowdown: 'down',
  s: 'down',
  arrowleft: 'left',
  a: 'left',
  arrowright: 'right',
  d: 'right',
};

/** Colori delle squadre: sono gli accenti del tema, non tinte inventate. */
const TEAMS = [
  { name: 'ROSSI', color: '#ff4d2e' },
  { name: 'GIALLI', color: '#ffc53d' },
  { name: 'BLU', color: '#2f5bff' },
  { name: 'VERDI', color: '#8be3c4' },
];
const BOT_MS = 340;
const COIN_CHANCE = 0.35;

interface PalataGrid {
  grid: string[];
  start?: { cell: [number, number] };
  pois?: { id: string; name: string; cell: [number, number] }[];
  tile_counts?: Record<string, number>;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`immagine non caricata: ${src}`));
    image.src = src;
  });
}

/**
 * Bonus "Caccia al tesoro": la mappa pre-renderizzata di Palata con l'omino che
 * cammina una cella alla volta. Gli asset stanno in `public/assets/palata` e
 * sono derivati OSM: finché la licenza non è decisa restano fuori da Git.
 */
@Component({
  selector: 'app-palata-walk',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="pw">
      <header class="pw-head">
        <div class="pw-top">
          <span class="pw-stamp">BONUS · CACCIA AL TESORO</span>
          <h1>Palata</h1>
        </div>
        <p class="pw-readout">{{ readout() }}</p>
      </header>

      <div class="pw-stage">
        <canvas #canvas width="1280" height="720" aria-label="Mappa di Palata con l'omino"></canvas>
      </div>

      @if (!tv) {
      <div class="pw-pad" role="group" aria-label="Comandi di movimento">
        <button
          type="button"
          class="pw-up"
          aria-label="Su"
          (pointerdown)="press('up', $event)"
          (pointerup)="release('up', $event)"
          (pointercancel)="release('up', $event)"
          (pointerleave)="release('up', $event)"
        >▲</button>
        <button
          type="button"
          class="pw-left"
          aria-label="Sinistra"
          (pointerdown)="press('left', $event)"
          (pointerup)="release('left', $event)"
          (pointercancel)="release('left', $event)"
          (pointerleave)="release('left', $event)"
        >◀</button>
        <button
          type="button"
          class="pw-down"
          aria-label="Giù"
          (pointerdown)="press('down', $event)"
          (pointerup)="release('down', $event)"
          (pointercancel)="release('down', $event)"
          (pointerleave)="release('down', $event)"
        >▼</button>
        <button
          type="button"
          class="pw-right"
          aria-label="Destra"
          (pointerdown)="press('right', $event)"
          (pointerup)="release('right', $event)"
          (pointercancel)="release('right', $event)"
          (pointerleave)="release('right', $event)"
        >▶</button>
      </div>
      }

      <footer class="pw-foot">
        <span>{{ tv ? 'TV · SOLO MAPPA E SQUADRE' : 'FRECCE O WASD · SI ENTRA SOLO SU STRADE E PIAZZE' }}</span>
        <span class="pw-credits">© OpenStreetMap contributors · dati ODbL</span>
      </footer>
    </main>
  `,
  styles: `
    :host {
      display: block;
      height: 100dvh;
      background-color: var(--bg-0);
      background-image: radial-gradient(
        color-mix(in srgb, var(--paper) 8%, transparent) 1px,
        transparent 1px
      );
      background-size: 16px 16px;
      color: var(--paper);
      font-family: var(--font);
    }
    .pw {
      display: flex;
      flex-direction: column;
      gap: 12px;
      height: 100%;
      max-width: 1440px;
      margin: 0 auto;
      padding: 14px clamp(12px, 2vw, 24px) 16px;
    }
    .pw-head {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 8px 14px 10px;
      background: var(--paper);
      color: var(--coal);
      border: 4px solid var(--coal);
      box-shadow: 8px 8px 0 var(--tomato);
    }
    .pw-top {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px 14px;
    }
    .pw-stamp {
      padding: 3px 8px;
      background: var(--acid);
      color: var(--coal);
      border: 2px solid var(--coal);
      box-shadow: 3px 3px 0 var(--coal);
      font-family: var(--font-mono);
      font-size: 0.6rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      white-space: nowrap;
      transform: rotate(-1.4deg);
    }
    h1 {
      margin: 0;
      color: var(--coal);
      font-family: var(--font-display);
      font-size: clamp(1.1rem, 2.1vw, 1.85rem);
      font-weight: 400;
      line-height: 0.92;
      text-transform: uppercase;
      text-shadow: 3px 3px 0 var(--tomato);
    }
    .pw-readout {
      margin: 0;
      font-family: var(--font-mono);
      font-size: clamp(0.6rem, 0.9vw, 0.72rem);
      font-weight: 700;
      letter-spacing: 0.02em;
    }
    .pw-stage {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 4px solid var(--paper);
      box-shadow: 10px 10px 0 var(--acid);
      background: var(--coal);
    }
    canvas {
      display: block;
      max-width: 100%;
      max-height: 100%;
      height: 100%;
      width: auto;
      image-rendering: pixelated;
    }
    .pw-pad {
      display: grid;
      grid-template-columns: repeat(3, 54px);
      grid-template-rows: repeat(2, 46px);
      gap: 6px;
      justify-content: center;
    }
    .pw-pad button {
      border: 3px solid var(--coal);
      background: var(--paper);
      color: var(--coal);
      font-family: var(--font-mono);
      font-size: 1rem;
      font-weight: 700;
      box-shadow: 3px 3px 0 var(--coal);
      touch-action: none;
      cursor: pointer;
    }
    .pw-pad button:active {
      background: var(--acid);
      transform: translate(2px, 2px);
      box-shadow: 1px 1px 0 var(--coal);
    }
    .pw-up { grid-column: 2; grid-row: 1; }
    .pw-left { grid-column: 1; grid-row: 2; }
    .pw-down { grid-column: 2; grid-row: 2; }
    .pw-right { grid-column: 3; grid-row: 2; }
    .pw-foot {
      display: flex;
      justify-content: space-between;
      gap: 8px 18px;
      flex-wrap: wrap;
      padding-top: 8px;
      border-top: 2px dashed color-mix(in srgb, var(--paper) 35%, transparent);
      font-family: var(--font-mono);
      font-size: 0.64rem;
      letter-spacing: 0.1em;
    }
    .pw-credits { color: var(--mint); }
    @media (max-width: 720px) {
      .pw { gap: 8px; padding: 8px 8px 10px; }
      .pw-head { box-shadow: 5px 5px 0 var(--tomato); padding: 6px 8px 8px; }
      .pw-stage { box-shadow: 5px 5px 0 var(--acid); }
      h1 { text-shadow: 2px 2px 0 var(--tomato); }
      .pw-foot { font-size: 0.58rem; }
    }
  `,
})
export class PalataWalkComponent {
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly route = inject(ActivatedRoute);

  /** `/caccia/tv` non ha comandi: mostra solo mappa, squadre e monete prese. */
  readonly tv = this.route.snapshot.data['mode'] === 'tv';
  readonly readout = signal('carico la mappa…');

  private grid: string[] = [];
  private walkableCells = 0;
  private mapImage: HTMLImageElement | null = null;
  private spriteImage: HTMLImageElement | null = null;
  private cell = { x: 0, y: 0 };
  private dir: Dir = 'down';
  private frame = 0;
  private readonly held = new Set<Dir>();
  private stepTimer: ReturnType<typeof setInterval> | null = null;
  private bots: { x: number; y: number; color: string }[] = [];
  private readonly coins = new Set<string>();
  private botTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    afterNextRender(() => {
      this.zone.runOutsideAngular(() => {
        this.listen();
        void this.load();
      });
    });
    this.destroyRef.onDestroy(() => {
      this.stopStepping();
      if (this.botTimer !== null) {
        clearInterval(this.botTimer);
      }
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.onBlur);
    });
  }

  press(dir: Dir, event: PointerEvent): void {
    event.preventDefault();
    this.held.add(dir);
    this.syncStepping();
  }

  release(dir: Dir, event: PointerEvent): void {
    event.preventDefault();
    this.held.delete(dir);
    this.syncStepping();
  }

  private async load(): Promise<void> {
    try {
      const [grid, map, sprite] = await Promise.all([
        fetch('/assets/palata/palata-grid.json').then((response) => {
          if (!response.ok) {
            throw new Error(`griglia ${response.status}`);
          }
          return response.json() as Promise<PalataGrid>;
        }),
        loadImage('/assets/palata/palata-map.png'),
        loadImage('/assets/palata/palata-characters.png'),
      ]);
      this.grid = grid.grid;
      this.walkableCells = (grid.tile_counts?.['R'] ?? 0) + (grid.tile_counts?.['G'] ?? 0);
      this.mapImage = map;
      this.spriteImage = sprite;
      const start = grid.start?.cell ?? [0, 0];
      this.cell = { x: start[0], y: start[1] };
      if (this.tv) {
        this.spawnBots(start[0], start[1]);
        this.botTimer = setInterval(() => this.moveBots(), BOT_MS);
      }
      this.updateReadout();
      this.draw();
    } catch (error) {
      this.readout.set(`mappa non caricata: ${String(error)}`);
    }
  }

  private listen(): void {
    if (this.tv) {
      return;
    }
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  private spawnBots(startX: number, startY: number): void {
    const offsets = [
      [0, 0],
      [2, 0],
      [0, 2],
      [-2, 0],
    ];
    this.bots = TEAMS.map((team, index) => {
      const [dx, dy] = offsets[index % offsets.length];
      const cell = this.nearestWalkable(startX + dx, startY + dy) ?? { x: startX, y: startY };
      return { x: cell.x, y: cell.y, color: team.color };
    });
  }

  private moveBots(): void {
    if (!this.grid.length) {
      return;
    }
    for (const bot of this.bots) {
      const options = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].filter(([dx, dy]) => this.isWalkable(bot.x + dx, bot.y + dy));
      if (options.length === 0) {
        continue;
      }
      const [dx, dy] = options[Math.floor(Math.random() * options.length)];
      bot.x += dx;
      bot.y += dy;
      if (Math.random() < COIN_CHANCE) {
        this.coins.add(`${bot.x},${bot.y}`);
      }
    }
    this.updateReadout();
    this.draw();
  }

  private isWalkable(x: number, y: number): boolean {
    const row = this.grid[y];
    return Boolean(row && WALKABLE.has(row[x]));
  }

  private nearestWalkable(x: number, y: number): { x: number; y: number } | null {
    for (let radius = 0; radius <= 4; radius += 1) {
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) {
            continue;
          }
          if (this.isWalkable(x + dx, y + dy)) {
            return { x: x + dx, y: y + dy };
          }
        }
      }
    }
    return null;
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const dir = KEY_DIR[event.key.toLowerCase()];
    if (!dir) {
      return;
    }
    event.preventDefault();
    this.held.add(dir);
    this.syncStepping();
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    const dir = KEY_DIR[event.key.toLowerCase()];
    if (dir) {
      this.held.delete(dir);
      this.syncStepping();
    }
  };

  private readonly onBlur = (): void => {
    this.held.clear();
    this.stopStepping();
  };

  /** Un passo subito, poi uno ogni STEP_MS finché il tasto resta premuto. */
  private syncStepping(): void {
    if (this.held.size > 0) {
      if (this.stepTimer === null) {
        this.step();
        this.stepTimer = setInterval(() => this.step(), STEP_MS);
      }
      return;
    }
    this.stopStepping();
  }

  private stopStepping(): void {
    if (this.stepTimer !== null) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  private step(): void {
    const dir = Array.from(this.held).at(-1);
    if (!dir) {
      return;
    }
    this.dir = dir;
    const [dx, dy] = DIR_VECTORS[dir];
    const x = this.cell.x + dx;
    const y = this.cell.y + dy;
    const row = this.grid[y];
    if (row && WALKABLE.has(row[x])) {
      this.cell = { x, y };
      this.frame = this.frame === 0 ? 1 : 0;
      this.updateReadout();
    }
    this.draw();
  }

  private draw(): void {
    const canvas = this.canvasRef().nativeElement;
    const context = canvas.getContext('2d');
    if (!context || !this.mapImage || !this.spriteImage) {
      return;
    }
    context.imageSmoothingEnabled = false;
    context.drawImage(this.mapImage, 0, 0, canvas.width, canvas.height);
    if (this.tv) {
      // Monete già raccolte: pallino mustard con anello scuro.
      for (const key of this.coins) {
        const [x, y] = key.split(',').map(Number);
        this.dot(context, x * TILE + 8, y * TILE + 8, 5, '#15150f');
        this.dot(context, x * TILE + 8, y * TILE + 8, 3.5, '#ffc53d');
      }
      for (const bot of this.bots) {
        this.dot(context, bot.x * TILE + 8, bot.y * TILE + 8, 7, '#15150f');
        this.dot(context, bot.x * TILE + 8, bot.y * TILE + 8, 5, bot.color);
      }
      return;
    }
    const frame = DIR_ROW[this.dir] * 2 + this.frame;
    context.drawImage(
      this.spriteImage,
      frame * TILE,
      0,
      TILE,
      TILE,
      this.cell.x * TILE,
      this.cell.y * TILE,
      TILE,
      TILE,
    );
  }

  private dot(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string,
  ): void {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  private updateReadout(): void {
    if (this.tv) {
      this.readout.set(
        `${this.bots.length} squadre in campo · ${this.coins.size} monete raccolte · ${this.walkableCells} celle camminabili`,
      );
      return;
    }
    this.readout.set(
      `cella ${this.cell.x},${this.cell.y} · direzione ${DIR_LABEL[this.dir]} · ${this.walkableCells} celle camminabili`,
    );
  }
}
