import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { DEFAULT_TREASURE_MAP, TreasureMap } from './treasure-map';

type Dir = 'up' | 'down' | 'left' | 'right';

export type TreasureHuntCell = readonly [number, number];

export interface TreasureHuntPlayer {
  readonly name: string;
  readonly color: string;
  readonly cell: TreasureHuntCell;
}

/** Pixel di una cella nella mappa della TV. */
const TV_CELL = 16;
const STEP_MS_REMOTE = 200;
const WALKABLE = new Set(['R', 'G']);

/** Remoto: telefono di traverso, celle da 32 px quante ne stanno nello schermo. */
const REMOTE_COLS = 23;
const REMOTE_ROWS = 13;
const PAD_CELL = 32;
/** Il personaggio è più grande della cella: si vede da lontano. */
const SPRITE_FRAME = 32;
const SPRITE_SCALE = 1.45;

const PHONE_TILE: Record<string, number> = {
  '.': 0,
  R: 1,
  B: 2,
  G: 3,
  T: 4,
  W: 5,
  F: 6,
  D: 7,
  V: 8,
};

/** La griglia del telefono è più fine di quella della TV: due celle per una. */
const PHONE_SCALE = 2;

const DIR_VECTORS: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};
const DIR_ROW: Record<Dir, number> = { down: 0, left: 1, right: 2, up: 3 };
const DIR_LABEL: Record<Dir, string> = { up: 'su', down: 'giù', left: 'sinistra', right: 'destra' };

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

const GENDERS = [
  { id: 'donna', label: 'DONNA' },
  { id: 'uomo', label: 'UOMO' },
] as const;
type Gender = (typeof GENDERS)[number]['id'];

const TEAMS = [
  { name: 'ROSSI', color: '#ff4d2e' },
  { name: 'GIALLI', color: '#ffc53d' },
  { name: 'BLU', color: '#2f5bff' },
  { name: 'VERDI', color: '#8be3c4' },
];

function spriteRow(gender: Gender, teamIndex: number): number {
  return (gender === 'donna' ? TEAMS.length : 0) + teamIndex;
}

interface TreasureGrid {
  grid: string[];
  start?: { cell: [number, number] };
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
 * Caccia al tesoro: il gioco vero, sulla mappa scelta in `map`.
 *
 * Lo monta il bonus sulla TV (mappa intera, puntini e monete dallo stato del
 * bonus) e il remote sul telefono (finestra 23x13 di traverso, joystick,
 * monete da raccogliere). Le misure della mappa arrivano da `TreasureMap`:
 * stessa classe per Palata o per un altro paese, cambia solo la cartella.
 */
@Component({
  selector: 'app-treasure-hunt-game',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="th" [class.th-tv]="tv()">
      <div class="th-stage">
        <canvas #canvas width="736" height="416" [attr.aria-label]="canvasLabel()"></canvas>

        @if (!tv()) {
          <div class="th-hud">
            <span class="th-badge" [style.--team]="teamColor()">{{ teamName() }}</span>
            <span class="th-cell">{{ readout() }}</span>
            @if (secondsLeft() !== null) {
              <span class="th-cell">{{ secondsLeft() }}s</span>
            }
            <span class="th-cell">{{ collectedCount() }} monete</span>
          </div>

          <div
            class="th-stick"
            role="application"
            aria-label="Joystick: trascina col pollice per camminare"
            (pointerdown)="stickDown($event)"
            (pointermove)="stickMove($event)"
            (pointerup)="stickUp($event)"
            (pointercancel)="stickUp($event)"
          >
            <span class="th-stick-ring" aria-hidden="true"></span>
            <span
              class="th-stick-knob"
              aria-hidden="true"
              [style.transform]="'translate(' + knob().x + 'px, ' + knob().y + 'px)'"
            ></span>
          </div>
        }

        @if (!tv() && !playing()) {
          <div class="th-pick" role="dialog" aria-label="Scelta del personaggio">
            <p class="th-kicker">CACCIA AL TESORO · {{ map().name }}</p>
            <p class="th-title">CHI SEI?</p>
            <div class="th-row">
              @for (gender of genders; track gender.id) {
                <button
                  type="button"
                  class="th-chip"
                  [class.on]="choice() === gender.id"
                  (click)="chooseGender(gender.id)"
                >{{ gender.label }}</button>
              }
            </div>
            <p class="th-title">COLORE SQUADRA</p>
            <div class="th-row">
              @for (team of teams; track team.name; let index = $index) {
                <button
                  type="button"
                  class="th-team"
                  [class.on]="teamIndex() === index"
                  [style.--team]="team.color"
                  (click)="chooseTeam(index)"
                >{{ team.name }}</button>
              }
            </div>
            <button type="button" class="th-start" (click)="begin()">ENTRA IN MAPPA ▶</button>
          </div>
        }

        @if (tv() && !started()) {
          <div class="th-wait">IN ATTESA DEL VIA</div>
        }

        <div class="th-rotate" role="status">
          <b>GIRA IL TELEFONO</b>
          <span>La caccia si gioca in orizzontale</span>
        </div>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      position: fixed;
      inset: 0;
      /* sopra la lobby della TV (9999) e il resto del palco */
      z-index: 99990;
      background: var(--bg-0);
      color: var(--paper);
      font-family: var(--font);
    }
    .th {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: var(--coal);
    }
    .th-stage {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
      image-rendering: pixelated;
    }
    .th-hud {
      position: absolute;
      top: 44px;
      left: 14px;
      display: flex;
      align-items: center;
      gap: 6px;
      font-family: var(--font-mono);
      font-size: 0.58rem;
      letter-spacing: 0.05em;
    }
    .th-badge {
      --team: var(--paper);
      padding: 3px 8px;
      border: 2px solid var(--coal);
      background: var(--team);
      color: var(--coal);
      font-weight: 700;
      box-shadow: 2px 2px 0 var(--coal);
    }
    .th-cell {
      padding: 3px 8px;
      background: color-mix(in srgb, var(--coal) 78%, transparent);
      border: 2px solid var(--paper);
    }
    .th-pick {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 16px;
      text-align: center;
      background: color-mix(in srgb, var(--coal) 88%, transparent);
    }
    .th-kicker {
      margin: 0;
      font-family: var(--font-mono);
      font-size: 0.6rem;
      letter-spacing: 0.18em;
      color: var(--mint);
    }
    .th-title {
      margin: 4px 0 0;
      font-family: var(--font-mono);
      font-size: 0.66rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      color: var(--acid);
    }
    .th-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
    }
    .th-chip,
    .th-start {
      border: 3px solid var(--paper);
      background: var(--coal);
      color: var(--paper);
      font-family: var(--font-mono);
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      padding: 6px 14px;
      box-shadow: 3px 3px 0 var(--paper);
      cursor: pointer;
    }
    .th-chip.on {
      background: var(--acid);
      color: var(--coal);
    }
    .th-team {
      --team: var(--paper);
      border: 3px solid var(--coal);
      background: var(--team);
      color: var(--coal);
      font-family: var(--font-mono);
      font-size: 0.62rem;
      font-weight: 700;
      padding: 6px 10px;
      box-shadow: 3px 3px 0 var(--coal);
      outline: 3px solid transparent;
      cursor: pointer;
    }
    .th-team.on {
      outline-color: var(--paper);
    }
    .th-start {
      margin-top: 6px;
      background: var(--acid);
      color: var(--coal);
      border-color: var(--coal);
      box-shadow: 3px 3px 0 var(--tomato);
    }
    /* Joystick: cerchio lecito, è un oggetto fisico. */
    .th-stick {
      position: absolute;
      left: 18px;
      bottom: 18px;
      width: 124px;
      height: 124px;
      border-radius: 50%;
      border: 3px solid var(--paper);
      background: color-mix(in srgb, var(--coal) 62%, transparent);
      touch-action: none;
      user-select: none;
      cursor: grab;
    }
    .th-stick-ring {
      position: absolute;
      inset: 20px;
      border-radius: 50%;
      border: 2px dashed color-mix(in srgb, var(--paper) 40%, transparent);
    }
    .th-stick-knob {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 52px;
      height: 52px;
      margin: -26px 0 0 -26px;
      border-radius: 50%;
      border: 3px solid var(--coal);
      background: var(--acid);
      pointer-events: none;
    }
    .th-wait {
      position: absolute;
      bottom: 18px;
      right: 18px;
      padding: 6px 12px;
      border: 2px solid var(--paper);
      background: var(--coal);
      font-family: var(--font-mono);
      font-size: 0.7rem;
      letter-spacing: 0.16em;
      color: var(--acid);
    }
    .th-rotate {
      display: none;
      position: absolute;
      inset: 0;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      background: var(--coal);
      color: var(--paper);
      font-family: var(--font-mono);
      text-align: center;
    }
    .th-rotate b {
      font-size: 1rem;
      letter-spacing: 0.12em;
      color: var(--acid);
    }
    .th-rotate span {
      font-size: 0.7rem;
    }
    @media (orientation: portrait) {
      .th-stage canvas,
      .th-stick,
      .th-hud {
        display: none;
      }
      .th-rotate {
        display: flex;
      }
    }
  `,
})
export class TreasureHuntGame {
  /** La mappa da giocare: Palata o un altro paese, cambia solo la config. */
  readonly map = input<TreasureMap>(DEFAULT_TREASURE_MAP);
  readonly mode = input<'remote' | 'tv'>('remote');
  /** Puntini della TV: stato del bonus, non più demo. */
  readonly players = input<readonly TreasureHuntPlayer[]>([]);
  /** Monete da raccogliere, in celle della mappa TV. */
  readonly coins = input<readonly TreasureHuntCell[]>([]);
  readonly secondsLeft = input<number | null>(null);
  readonly started = input(false);
  readonly playerName = input('');

  /** Il telefono segnala dove si trova e quale moneta ha preso. */
  readonly moved = output<TreasureHuntCell>();
  readonly collected = output<TreasureHuntCell>();

  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  readonly tv = computed(() => this.mode() === 'tv');
  readonly genders = GENDERS;
  readonly teams = TEAMS;

  readonly choice = signal<Gender>('donna');
  readonly teamIndex = signal(0);
  readonly playing = signal(false);
  readonly readout = signal('carica la mappa');
  readonly teamName = computed(() => TEAMS[this.teamIndex()].name);
  readonly teamColor = computed(() => TEAMS[this.teamIndex()].color);
  readonly knob = signal({ x: 0, y: 0 });
  readonly collectedCount = signal(0);
  readonly canvasLabel = computed(() =>
    this.tv()
      ? `Mappa di ${this.map().name} con i puntini delle squadre e le monete`
      : `Mappa di ${this.map().name} con il personaggio`,
  );

  private grid: string[] = [];
  private mapImage: HTMLImageElement | null = null;
  private spriteImage: HTMLImageElement | null = null;
  private cell = { x: 0, y: 0 };
  private viewCols = REMOTE_COLS;
  private viewRows = REMOTE_ROWS;
  private dir: Dir = 'down';
  private frame = 0;
  private readonly taken = new Set<string>();
  private readonly held = new Set<Dir>();
  private stepTimer: ReturnType<typeof setInterval> | null = null;
  private stickOrigin: { x: number; y: number } | null = null;

  constructor() {
    this.playing.set(this.tv());

    effect(() => {
      // Ogni stato nuovo del bonus ridisegna: nessun bottone da premere in TV.
      this.players();
      this.coins();
      this.draw();
    });

    afterNextRender(() => {
      this.zone.runOutsideAngular(() => {
        this.listen();
        void this.load();
      });
    });

    this.destroyRef.onDestroy(() => {
      this.stopStepping();
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.onBlur);
      window.removeEventListener('resize', this.onResize);
    });
  }

  chooseGender(gender: Gender): void {
    this.choice.set(gender);
    this.draw();
  }

  chooseTeam(index: number): void {
    this.teamIndex.set(index);
    this.draw();
  }

  begin(): void {
    this.playing.set(true);
    this.updateReadout();
    this.draw();
  }

  stickDown(event: PointerEvent): void {
    event.preventDefault();
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture?.(event.pointerId);
    const rect = target.getBoundingClientRect();
    this.stickOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    this.stickMove(event);
  }

  stickMove(event: PointerEvent): void {
    if (!this.stickOrigin) {
      return;
    }
    const dx = event.clientX - this.stickOrigin.x;
    const dy = event.clientY - this.stickOrigin.y;
    const distance = Math.hypot(dx, dy) || 1;
    const scale = Math.min(1, 38 / distance);
    this.knob.set({ x: Math.round(dx * scale), y: Math.round(dy * scale) });
    if (distance < 10) {
      this.held.clear();
      this.stopStepping();
      return;
    }
    const dir: Dir =
      Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    this.held.clear();
    this.held.add(dir);
    this.syncStepping();
  }

  stickUp(event: PointerEvent): void {
    (event.currentTarget as HTMLElement)?.releasePointerCapture?.(event.pointerId);
    this.stickOrigin = null;
    this.knob.set({ x: 0, y: 0 });
    this.held.clear();
    this.stopStepping();
  }

  private async load(): Promise<void> {
    const base = this.map().assets;
    try {
      const [grid, art, sprite] = await Promise.all([
        fetch(this.tv() ? `${base}/grid.json` : `${base}/phone-grid.json`).then((response) => {
          if (!response.ok) {
            throw new Error(`griglia ${response.status}`);
          }
          return response.json() as Promise<TreasureGrid>;
        }),
        loadImage(this.tv() ? `${base}/map.png` : `${base}/phone-atlas.png`),
        loadImage(`${base}/characters.png`),
      ]);
      this.grid = grid.grid;
      this.mapImage = art;
      this.spriteImage = sprite;

      const canvas = this.canvasRef()?.nativeElement;
      if (canvas) {
        if (this.tv()) {
          canvas.width = art.width;
          canvas.height = art.height;
        } else {
          this.fitView();
        }
      }

      const start = grid.start?.cell ?? [0, 0];
      this.cell = { x: start[0], y: start[1] };
      this.updateReadout();
      this.draw();
    } catch (error) {
      this.readout.set(`mappa non caricata: ${String(error)}`);
    }
  }

  private listen(): void {
    if (this.tv()) {
      return;
    }
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
  }

  /** Il telefono non ha una finestra fissa: la griglia si adatta allo schermo. */
  private fitView(): void {
    const canvas = this.canvasRef()?.nativeElement;
    const stage = canvas?.parentElement;
    if (!canvas || !stage) {
      return;
    }
    this.viewCols = Math.max(REMOTE_COLS, Math.ceil(stage.clientWidth / PAD_CELL));
    this.viewRows = Math.max(REMOTE_ROWS, Math.ceil(stage.clientHeight / PAD_CELL));
    canvas.width = this.viewCols * PAD_CELL;
    canvas.height = this.viewRows * PAD_CELL;
  }

  private readonly onResize = (): void => {
    if (this.tv()) {
      return;
    }
    this.fitView();
    this.draw();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const dir = KEY_DIR[event.key.toLowerCase()];
    if (!dir || !this.playing()) {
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

  private syncStepping(): void {
    if (this.held.size > 0 && this.playing()) {
      if (this.stepTimer === null) {
        this.step();
        this.stepTimer = setInterval(() => this.step(), STEP_MS_REMOTE);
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
      this.moved.emit([this.cell.x, this.cell.y]);
      this.checkCoin();
      this.updateReadout();
    }
    this.draw();
  }

  /** Una moneta della TV copre 2x2 celle del telefono: basta entrarci. */
  private checkCoin(): void {
    const tvX = Math.floor(this.cell.x / PHONE_SCALE);
    const tvY = Math.floor(this.cell.y / PHONE_SCALE);
    const key = `${tvX},${tvY}`;
    if (this.taken.has(key)) {
      return;
    }
    if (this.coins().some(([x, y]) => x === tvX && y === tvY)) {
      this.taken.add(key);
      this.collectedCount.update((value) => value + 1);
      this.collected.emit([tvX, tvY]);
      this.draw();
    }
  }

  private draw(): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext('2d');
    if (!context || !this.mapImage) {
      return;
    }
    context.imageSmoothingEnabled = false;
    if (this.tv()) {
      this.drawTv(context, canvas);
      return;
    }
    this.drawRemote(context, canvas);
  }

  private drawTv(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement): void {
    context.drawImage(this.mapImage!, 0, 0, canvas.width, canvas.height);
    const unit = canvas.width / 1280;
    for (const [x, y] of this.coins()) {
      const centreX = x * TV_CELL + TV_CELL / 2;
      const centreY = y * TV_CELL + TV_CELL / 2;
      this.dot(context, centreX, centreY, 5 * unit, '#15150f');
      this.dot(context, centreX, centreY, 3.5 * unit, '#ffc53d');
    }
    for (const player of this.players()) {
      const centreX = player.cell[0] * TV_CELL + TV_CELL / 2;
      const centreY = player.cell[1] * TV_CELL + TV_CELL / 2;
      this.dot(context, centreX, centreY, 7 * unit, '#15150f');
      this.dot(context, centreX, centreY, 5 * unit, player.color);
    }
  }

  private drawRemote(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement): void {
    const atlas = this.mapImage;
    const sprite = this.spriteImage;
    const rows = this.grid.length;
    const columns = this.grid[0]?.length ?? 0;
    if (!atlas || !rows || !columns) {
      return;
    }
    const cols = this.viewCols;
    const linee = this.viewRows;
    const halfX = Math.floor(cols / 2);
    const halfY = Math.floor(linee / 2);
    const cameraX = Math.min(Math.max(this.cell.x - halfX, 0), Math.max(0, columns - cols));
    const cameraY = Math.min(Math.max(this.cell.y - halfY, 0), Math.max(0, rows - linee));

    for (let viewY = 0; viewY < linee; viewY += 1) {
      for (let viewX = 0; viewX < cols; viewX += 1) {
        const x = cameraX + viewX;
        const y = cameraY + viewY;
        const code = this.grid[y]?.[x] ?? '.';
        const index = PHONE_TILE[this.phoneTile(code, x, y)] ?? 0;
        const px = viewX * PAD_CELL;
        const py = viewY * PAD_CELL;
        context.drawImage(atlas, index * PAD_CELL, 0, PAD_CELL, PAD_CELL, px, py, PAD_CELL, PAD_CELL);

        if (code === 'B') {
          context.fillStyle = '#6d2f20';
          if (this.grid[y - 1]?.[x] !== 'B') {
            context.fillRect(px, py, PAD_CELL, 2);
          }
          if (this.grid[y]?.[x - 1] !== 'B') {
            context.fillRect(px, py, 2, PAD_CELL);
          }
          if (this.grid[y]?.[x + 1] !== 'B') {
            context.fillRect(px + PAD_CELL - 2, py, 2, PAD_CELL);
          }
          if (this.grid[y + 1]?.[x] !== 'B') {
            context.fillRect(px, py + PAD_CELL - 2, PAD_CELL, 2);
          }
          if ((x * 3 + y * 5) % 7 === 0) {
            context.fillStyle = 'rgba(0, 0, 0, 0.06)';
            context.fillRect(px, py, PAD_CELL, PAD_CELL);
          }
        }
      }
    }

    // Monete del bonus: si disegnano sul centro del blocco 2x2 che coprono.
    for (const [tvX, tvY] of this.coins()) {
      if (this.taken.has(`${tvX},${tvY}`)) {
        continue;
      }
      const x = tvX * PHONE_SCALE + 0.5 - cameraX;
      const y = tvY * PHONE_SCALE + 0.5 - cameraY;
      const px = x * PAD_CELL + PAD_CELL / 2;
      const py = y * PAD_CELL + PAD_CELL / 2;
      this.dot(context, px, py, 9, '#15150f');
      this.dot(context, px, py, 6.5, '#ffc53d');
      this.dot(context, px - 2, py - 2, 2.5, '#fff6d0');
    }

    if (!sprite) {
      return;
    }
    const row = spriteRow(this.choice(), this.teamIndex());
    const frame = DIR_ROW[this.dir] * 2 + this.frame;
    const size = Math.round(PAD_CELL * SPRITE_SCALE);
    const originX = (this.cell.x - cameraX) * PAD_CELL + (PAD_CELL - size) / 2;
    const originY = (this.cell.y - cameraY) * PAD_CELL + PAD_CELL - size + 6;
    context.drawImage(
      sprite,
      frame * SPRITE_FRAME,
      row * SPRITE_FRAME,
      SPRITE_FRAME,
      SPRITE_FRAME,
      originX,
      originY,
      size,
      size,
    );
  }

  private phoneTile(code: string, x: number, y: number): string {
    if (code !== 'B') {
      return code;
    }
    if (this.grid[y + 1]?.[x] === 'B') {
      return 'B';
    }
    const roll = (x * 7 + y * 3 + ((x * y) % 5)) % 6;
    return roll === 0 ? 'D' : roll === 3 ? 'V' : 'F';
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
    this.readout.set(`${DIR_LABEL[this.dir]} ${this.cell.x},${this.cell.y}`);
  }
}
