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

type Dir =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'up-left'
  | 'up-right'
  | 'down-left'
  | 'down-right';

export type TreasureHuntCell = readonly [number, number];

export interface TreasureHuntPlayer {
  readonly name: string;
  readonly color: string;
  readonly cell: TreasureHuntCell;
}

/** Pixel di una cella nella mappa della TV. */
const TV_CELL = 16;
/** Con il passo a mezza cella l'intervallo dimezza: stessa velocità di prima. */
const STEP_MS_REMOTE = 100;
/** Strada, prato e campo sportivo: sono le celle dove si cammina. */

/** Remoto: telefono di traverso, celle da 32 px quante ne stanno nello schermo. */
const REMOTE_COLS = 23;
const REMOTE_ROWS = 13;
const PAD_CELL = 32;
/** Il personaggio è più grande della cella: si vede da lontano. */
const SPRITE_FRAME = 32;
const SPRITE_SCALE = 1.45;
/** Cordolo della strada: si vede dove il nastro non arriva, e la strada resta definita. */
const ROAD_EDGE = '#8f8569';
/** Metà larghezza del nastro: è anche il corridoio calpestabile della strada. */
const ROAD_HALF = 0.65;
/** Passo del personaggio, in celle: mezzo passo per volta, movimento continuo. */
const STEP_CELLS = 0.5;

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
  // Il campo parte dal prato: righe e aree le disegna il gioco sopra.
  P: 3,
};

/** La griglia del telefono è più fine di quella della TV: due celle per una. */
const PHONE_SCALE = 2;

const DIR_VECTORS: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
  'up-left': [-1, -1],
  'up-right': [1, -1],
  'down-left': [-1, 1],
  'down-right': [1, 1],
};
const DIR_ROW: Record<Dir, number> = {
  down: 0,
  'down-left': 1,
  left: 1,
  'up-left': 1,
  right: 2,
  'down-right': 2,
  'up-right': 2,
  up: 3,
};
const DIR_LABEL: Record<Dir, string> = {
  up: 'su',
  down: 'giù',
  left: 'sinistra',
  right: 'destra',
  'up-left': 'su-sinistra',
  'up-right': 'su-destra',
  'down-left': 'giù-sinistra',
  'down-right': 'giù-destra',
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
  start?: { id?: string; name?: string; short?: string; cell: [number, number] };
  tile_counts?: Record<string, number>;
  pois?: { id?: string; name?: string; short?: string; cell: [number, number] }[];
}

/** Un posto con un nome: avvicinandosi compare la targhetta. */
interface TreasurePlace {
  readonly name: string;
  readonly cell: TreasureHuntCell;
}

interface PitchBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Rettangolo che racchiude le celle `P` del campo sportivo. */
function pitchBounds(grid: readonly string[]): PitchBounds | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -1;
  let maxY = -1;
  grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === 'P') {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  });
  if (maxX < 0) {
    return null;
  }
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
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
  private places: TreasurePlace[] = [];
  private pitch: PitchBounds | null = null;
  private mapImage: HTMLImageElement | null = null;
  private spriteImage: HTMLImageElement | null = null;
  private roadPattern: CanvasPattern | null = null;
  /** Sentieri delle strade già semplificati: si calcolano al caricamento. */
  private roadSegments: Array<Array<readonly [number, number]>> = [];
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
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const dir: Dir =
      absX > distance * 0.4 && absY > distance * 0.4
        ? (`${dy > 0 ? 'down' : 'up'}-${dx > 0 ? 'right' : 'left'}` as Dir)
        : absX >= absY
          ? dx > 0
            ? 'right'
            : 'left'
          : dy > 0
            ? 'down'
            : 'up';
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
      const readGrid = (url: string): Promise<TreasureGrid> =>
        fetch(url).then((response) => {
          if (!response.ok) {
            throw new Error(`griglia ${response.status}`);
          }
          return response.json() as Promise<TreasureGrid>;
        });
      const [tvGrid, art, sprite] = await Promise.all([
        readGrid(`${base}/grid.json`),
        loadImage(this.tv() ? `${base}/map.png` : `${base}/phone-atlas.png`),
        loadImage(`${base}/characters.png`),
      ]);
      const grid = this.tv() ? tvGrid : await readGrid(`${base}/phone-grid.json`);
      this.grid = grid.grid;
      // I posti sono nella griglia della TV: sul telefono le celle sono doppie.
      const scale = this.tv() ? 1 : PHONE_SCALE;
      const landmarks = [
        ...(tvGrid.start?.name ? [{ name: tvGrid.start.name, cell: tvGrid.start.cell }] : []),
        ...(tvGrid.pois ?? []),
      ];
      this.places = landmarks
        .filter((place) => Boolean(place.name || (place as { short?: string }).short))
        .map((place) => ({
          name: ((place as { short?: string }).short || place.name || '').toUpperCase(),
          cell: [place.cell[0] * scale, place.cell[1] * scale] as TreasureHuntCell,
        }));
      this.pitch = pitchBounds(this.grid);
      this.mapImage = art;
      this.spriteImage = sprite;
      this.roadPattern = this.buildRoadPattern(art);
      this.roadSegments = this.buildRoadSegments();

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

  /** Direzione voluta: il joystick manda anche le diagonali, i tasti si sommano. */
  private desiredDir(): Dir | null {
    const dirs = Array.from(this.held);
    if (!dirs.length) {
      return null;
    }
    if (dirs.length === 1) {
      return dirs[0];
    }
    const horizontal = this.held.has('left') ? 'left' : this.held.has('right') ? 'right' : '';
    const vertical = this.held.has('up') ? 'up' : this.held.has('down') ? 'down' : '';
    if (horizontal && vertical) {
      return `${vertical}-${horizontal}` as Dir;
    }
    return dirs.at(-1) ?? null;
  }

  private step(): void {
    const dir = this.desiredDir();
    if (!dir) {
      return;
    }
    this.dir = dir;
    const [dx, dy] = DIR_VECTORS[dir];
    // In diagonale si prova la diagonale, poi i due lati: niente angoli bloccati.
    const moved =
      this.walk(dx, dy) || (dx !== 0 && dy !== 0 && (this.walk(dx, 0) || this.walk(0, dy)));
    if (moved) {
      this.frame = this.frame === 0 ? 1 : 0;
      this.moved.emit([Math.round(this.cell.x), Math.round(this.cell.y)]);
      this.checkCoin();
      this.updateReadout();
    }
    this.draw();
  }

  private walk(dx: number, dy: number): boolean {
    const x = this.cell.x + dx * STEP_CELLS;
    const y = this.cell.y + dy * STEP_CELLS;
    if (!this.canStand(x, y)) {
      return false;
    }
    this.cell = { x, y };
    return true;
  }

  /**
   * Dove si può stare: dentro il nastro delle strade (la stessa larghezza che
   * si vede) oppure sul prato e sul campo. Così non ci si ferma su un bordo
   * che sembrava strada, e non si cammina sui tetti.
   */
  private canStand(x: number, y: number): boolean {
    // Tetti, acqua e alberi non si calpestano nemmeno sul filo del nastro.
    const here = this.grid[Math.floor(y + 0.5)]?.[Math.floor(x + 0.5)];
    if (here === 'B' || here === 'W' || here === 'T') {
      return false;
    }
    const centreX = Math.round(x);
    const centreY = Math.round(y);
    for (let oy = -1; oy <= 1; oy += 1) {
      for (let ox = -1; ox <= 1; ox += 1) {
        if (this.grid[centreY + oy]?.[centreX + ox] !== 'R') {
          continue;
        }
        const dx = x - (centreX + ox);
        const dy = y - (centreY + oy);
        if (dx * dx + dy * dy <= ROAD_HALF * ROAD_HALF) {
          return true;
        }
      }
    }
    const code = this.grid[Math.floor(y + 0.5)]?.[Math.floor(x + 0.5)];
    return code === 'G' || code === 'P';
  }

  /** Una moneta della TV copre 2x2 celle del telefono: basta entrarci. */
  private checkCoin(): void {
    const phoneX = Math.floor(this.cell.x + 0.5);
    const phoneY = Math.floor(this.cell.y + 0.5);
    const tvX = Math.floor(phoneX / PHONE_SCALE);
    const tvY = Math.floor(phoneY / PHONE_SCALE);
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
    const columns = this.grid[0]?.length || 1;
    this.drawPitch(context, 0, 0, canvas.width / columns);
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
    const playerX = Math.round(this.cell.x);
    const playerY = Math.round(this.cell.y);
    const cameraX = Math.min(Math.max(playerX - halfX, 0), Math.max(0, columns - cols));
    const cameraY = Math.min(Math.max(playerY - halfY, 0), Math.max(0, rows - linee));

    const paintCell = (x: number, y: number, px: number, py: number, code: string): void => {
      if (code === 'R') {
        // Le strade non si disegnano a quadretti: sotto resta il prato, il
        // nastro lo disegna drawRoads (dritto, anche sulle vie oblique).
        context.drawImage(
          atlas,
          (PHONE_TILE['G'] ?? 0) * PAD_CELL,
          0,
          PAD_CELL,
          PAD_CELL,
          px,
          py,
          PAD_CELL,
          PAD_CELL,
        );
        return;
      }
      const index = PHONE_TILE[this.phoneTile(code, x, y)] ?? 0;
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
    };
    const onTop = (code: string): boolean => code === 'B' || code === 'T';

    for (let viewY = 0; viewY < linee; viewY += 1) {
      for (let viewX = 0; viewX < cols; viewX += 1) {
        const x = cameraX + viewX;
        const y = cameraY + viewY;
        const code = this.grid[y]?.[x] ?? '.';
        if (!onTop(code)) {
          paintCell(x, y, viewX * PAD_CELL, viewY * PAD_CELL, code);
        }
      }
    }

    this.drawRoads(context, cameraX, cameraY);

    // Tetti e alberi dopo il nastro: le vie raddrizzate non passano sulle case.
    for (let viewY = 0; viewY < linee; viewY += 1) {
      for (let viewX = 0; viewX < cols; viewX += 1) {
        const x = cameraX + viewX;
        const y = cameraY + viewY;
        const code = this.grid[y]?.[x] ?? '.';
        if (onTop(code)) {
          paintCell(x, y, viewX * PAD_CELL, viewY * PAD_CELL, code);
        }
      }
    }
    this.drawPitch(context, -cameraX * PAD_CELL, -cameraY * PAD_CELL, PAD_CELL);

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
    const originX = Math.round((this.cell.x - cameraX) * PAD_CELL + (PAD_CELL - size) / 2);
    const originY = Math.round((this.cell.y - cameraY) * PAD_CELL + PAD_CELL - size + 6);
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
    this.drawPlacePlate(context, canvas, originX + size / 2, originY - 14);
  }

  /** Targhetta del posto quando ci si avvicina: carta, bordo e ombra piena. */
  private drawPlacePlate(
    context: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    centreX: number,
    bottomY: number,
  ): void {
    const place = this.nearestPlace();
    if (!place) {
      return;
    }
    context.font = '700 15px "Space Mono", ui-monospace, monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const width = Math.ceil(context.measureText(place.name).width) + 20;
    const height = 28;
    const left = Math.round(Math.min(Math.max(centreX - width / 2, 6), canvas.width - width - 6));
    const top = Math.round(Math.max(bottomY - height, 6));

    context.fillStyle = '#ff4d2e';
    context.fillRect(left + 4, top + 4, width, height);
    context.fillStyle = '#f7f0dc';
    context.fillRect(left, top, width, height);
    context.lineWidth = 3;
    context.strokeStyle = '#15150f';
    context.strokeRect(left + 1.5, top + 1.5, width - 3, height - 3);
    context.fillStyle = '#15150f';
    context.fillText(place.name, left + width / 2, top + height / 2 + 1);
  }

  /** Il posto più vicino, se il personaggio gli è abbastanza sotto. */
  private nearestPlace(): TreasurePlace | null {
    let best: TreasurePlace | null = null;
    let bestDistance = 9;
    for (const place of this.places) {
      const distance = Math.max(
        Math.abs(place.cell[0] - this.cell.x),
        Math.abs(place.cell[1] - this.cell.y),
      );
      if (distance <= bestDistance) {
        best = place;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Il lastricato come tessera ripetuta del nastro stradale. */
  private buildRoadPattern(atlas: HTMLImageElement): CanvasPattern | null {
    const tile = document.createElement('canvas');
    tile.width = PAD_CELL;
    tile.height = PAD_CELL;
    const context = tile.getContext('2d');
    if (!context) {
      return null;
    }
    context.imageSmoothingEnabled = false;
    const index = PHONE_TILE['R'];
    context.drawImage(
      atlas,
      index * PAD_CELL,
      0,
      PAD_CELL,
      PAD_CELL,
      0,
      0,
      PAD_CELL,
      PAD_CELL,
    );
    return tile.getContext('2d')?.createPattern(tile, 'repeat') ?? null;
  }

  /**
   * Strade e curve come un nastro unico: una linea spessa che passa per il
   * centro di ogni cella e unisce anche le diagonali, invece di tanti
   * quadretti che fanno la scaletta. Il cordolo più scuro resta sotto.
   *
   * In una via obliqua la griglia fa i gradini: il gioco ricava i sentieri
   * cella per cella e li semplifica (Douglas-Peucker), così il nastro segue
   * una rampa dritta invece del contorno a scaletta delle celle. Il corridoio
   * calpestabile non cambia: resta il cerchio attorno al centro di ogni cella.
   */
  /** I sentieri delle strade cella per cella, già raddrizzati. */
  private buildRoadSegments(): Array<Array<readonly [number, number]>> {
    const rows = this.grid.length;
    const columns = this.grid[0]?.length ?? 0;
    const isRoad = (x: number, y: number): boolean => this.grid[y]?.[x] === 'R';
    const steps: readonly (readonly [number, number])[] = [
      [0, -1],
      [1, -1],
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
    ];
    const seen = new Set<number>();
    const key = (x: number, y: number): number => y * columns + x;
    const near = (x: number, y: number): Array<readonly [number, number]> =>
      steps
        .map(([dx, dy]) => [x + dx, y + dy] as const)
        .filter(([nx, ny]) => isRoad(nx, ny));
    const starts: Array<readonly [number, number]> = [];
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        if (isRoad(x, y)) {
          starts.push([x, y]);
        }
      }
    }
    // Prima le estremità (una sola cella vicina): i sentieri escono dritti.
    starts.sort((a, b) => near(a[0], a[1]).length - near(b[0], b[1]).length);
    const segments: Array<Array<readonly [number, number]>> = [];
    for (const start of starts) {
      if (seen.has(key(start[0], start[1]))) {
        continue;
      }
      const line: Array<readonly [number, number]> = [start];
      seen.add(key(start[0], start[1]));
      let x = start[0];
      let y = start[1];
      let dir: readonly [number, number] | null = null;
      for (;;) {
        const options: Array<readonly [number, number]> = near(x, y).filter(
          ([nx, ny]) => !seen.has(key(nx, ny)),
        );
        if (options.length === 0) {
          break;
        }
        const heading: readonly [number, number] | null = dir;
        const straight: readonly [number, number] | undefined = heading
          ? options.find(([nx, ny]) => nx - x === heading[0] && ny - y === heading[1])
          : undefined;
        const next: readonly [number, number] = straight ?? options[0];
        const nx = next[0];
        const ny = next[1];
        dir = [nx - x, ny - y];
        seen.add(key(nx, ny));
        line.push([nx, ny]);
        x = nx;
        y = ny;
      }
      if (line.length > 1) {
        // Poco più di una cella: i gradini lunghi diventano una rampa sola.
        segments.push(this.simplifyRoad(line, 1.2));
      }
    }
    return segments;
  }

  /** Douglas-Peucker: butta via i punti che stanno quasi sulla stessa linea. */
  private simplifyRoad(
    points: Array<readonly [number, number]>,
    tolerance: number,
  ): Array<readonly [number, number]> {
    if (points.length < 3) {
      return points;
    }
    const keep = new Set<number>([0, points.length - 1]);
    const pending: Array<readonly [number, number]> = [[0, points.length - 1]];
    while (pending.length > 0) {
      const [start, end] = pending.pop() as readonly [number, number];
      if (end - start < 2) {
        continue;
      }
      const [ax, ay] = points[start];
      const [bx, by] = points[end];
      const spanX = bx - ax;
      const spanY = by - ay;
      const span = Math.hypot(spanX, spanY);
      let worst = 0;
      let index = start;
      for (let i = start + 1; i < end; i += 1) {
        const [px, py] = points[i];
        const distance =
          span === 0
            ? Math.hypot(px - ax, py - ay)
            : Math.abs(spanX * (ay - py) - (ax - px) * spanY) / span;
        if (distance > worst) {
          worst = distance;
          index = i;
        }
      }
      // Si raddrizza solo se il tratto resta sopra le celle strada: altrimenti
      // il nastro taglierebbe l'erba (o una casa) invece di seguire la via.
      if (worst <= tolerance && this.chordOnRoad(points[start], points[end])) {
        continue;
      }
      if (index <= start) {
        // Nessun punto sporge e il tratto dritto non si può fare: si spezza a metà.
        index = start + Math.floor((end - start) / 2);
      }
      keep.add(index);
      pending.push([start, index], [index, end]);
    }
    return [...keep].sort((a, b) => a - b).map((index) => points[index]);
  }

  /**
   * Vero se il tratto dritto fra due celle resta addosso alla via: ogni punto
   * campionato deve avere una cella strada a meno di una cella. Così si
   * raddrizzano i gradini ma non si taglia l'erba (o il paese) in mezzo.
   */
  private chordOnRoad(
    from: readonly [number, number],
    to: readonly [number, number],
  ): boolean {
    const span = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const samples = Math.max(2, Math.ceil(span * 3));
    for (let i = 0; i <= samples; i += 1) {
      const t = i / samples;
      const x = Math.round(from[0] + (to[0] - from[0]) * t);
      const y = Math.round(from[1] + (to[1] - from[1]) * t);
      if (!this.roadNear(x, y)) {
        return false;
      }
    }
    return true;
  }

  private roadNear(x: number, y: number): boolean {
    for (let oy = -1; oy <= 1; oy += 1) {
      for (let ox = -1; ox <= 1; ox += 1) {
        if (this.grid[y + oy]?.[x + ox] === 'R') {
          return true;
        }
      }
    }
    return false;
  }

  /** Nastro delle strade: i sentieri raddrizzati, non il contorno delle celle. */
  private roadPath(cameraX: number, cameraY: number): Path2D {
    const path = new Path2D();
    const pixelX = (x: number): number => (x - cameraX) * PAD_CELL + PAD_CELL / 2;
    const pixelY = (y: number): number => (y - cameraY) * PAD_CELL + PAD_CELL / 2;
    for (const line of this.roadSegments) {
      if (line.length < 2) {
        continue;
      }
      line.forEach(([x, y], index) => {
        if (index === 0) {
          path.moveTo(pixelX(x), pixelY(y));
        } else {
          path.lineTo(pixelX(x), pixelY(y));
        }
      });
    }
    return path;
  }

  private drawRoads(
    context: CanvasRenderingContext2D,
    cameraX: number,
    cameraY: number,
  ): void {
    const path = this.roadPath(cameraX, cameraY);

    context.save();
    context.lineJoin = 'round';
    context.lineCap = 'round';
    // Cordolo: un filo più scuro, così la strada si stacca dall'erba.
    context.strokeStyle = ROAD_EDGE;
    context.lineWidth = PAD_CELL * 1.44;
    context.stroke(path);

    const pattern = this.roadPattern;
    if (pattern?.setTransform) {
      const shiftX = (cameraX * PAD_CELL) % PAD_CELL;
      const shiftY = (cameraY * PAD_CELL) % PAD_CELL;
      pattern.setTransform(new DOMMatrix([1, 0, 0, 1, -shiftX, -shiftY]));
    }
    // Il lastricato è largo quanto il corridoio calpestabile (ROAD_HALF).
    context.strokeStyle = pattern ?? '#c4bba0';
    context.lineWidth = PAD_CELL * ROAD_HALF * 2;
    context.stroke(path);
    context.restore();
  }

  /** Il campo sportivo: erba a strisce e righe bianche sopra le celle `P`. */
  private drawPitch(
    context: CanvasRenderingContext2D,
    offsetX: number,
    offsetY: number,
    cell: number,
  ): void {
    const pitch = this.pitch;
    if (!pitch) {
      return;
    }
    const x = Math.round(pitch.x * cell + offsetX);
    const y = Math.round(pitch.y * cell + offsetY);
    const width = Math.round(pitch.width * cell);
    const height = Math.round(pitch.height * cell);
    if (width <= 0 || height <= 0) {
      return;
    }

    context.save();
    context.beginPath();
    context.rect(x, y, width, height);
    context.clip();
    // Erba tagliata a strisce, come un campo vero.
    const band = Math.max(4, Math.round(cell * 2));
    for (let index = 0; index * band < width; index += 1) {
      context.fillStyle = index % 2 === 0 ? '#82bd5c' : '#77b052';
      context.fillRect(x + index * band, y, band, height);
    }
    const line = Math.max(2, Math.round(cell / 8));
    context.strokeStyle = '#fbf6e6';
    context.lineWidth = line;
    const inset = line * 3;
    context.strokeRect(x + inset, y + inset, width - inset * 2, height - inset * 2);
    context.beginPath();
    context.moveTo(x + width / 2, y + inset);
    context.lineTo(x + width / 2, y + height - inset);
    context.stroke();
    context.beginPath();
    context.arc(x + width / 2, y + height / 2, height * 0.16, 0, Math.PI * 2);
    context.stroke();
    const boxWidth = width * 0.14;
    const boxHeight = height * 0.52;
    context.strokeRect(x + inset, y + (height - boxHeight) / 2, boxWidth, boxHeight);
    context.strokeRect(x + width - inset - boxWidth, y + (height - boxHeight) / 2, boxWidth, boxHeight);
    context.restore();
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
    const x = Math.round(this.cell.x);
    const y = Math.round(this.cell.y);
    this.readout.set(`${DIR_LABEL[this.dir]} ${x},${y}`);
  }
}
