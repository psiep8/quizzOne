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
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import {
  Cell,
  EMPTY_SNAPSHOT,
  PALATA_ACTORS_SOURCE,
  PALATA_GENDERS,
  PALATA_TEAMS,
  PalataGender,
  spriteRow,
} from './palata-actors';

type Dir = 'up' | 'down' | 'left' | 'right';

const TILE = 16;
/** Il telefono cammina su celle da 4,5 m: un passo ogni 200 ms, non 140. */
const STEP_MS_TV = 140;
const STEP_MS_PHONE = 200;
const WALKABLE = new Set(['R', 'G']);
/**
 * Finestra del telefono in verticale: 13x23 celle da 32 px = 416x736, cioe' 9:16
 * (per il 9:21 basta 12x28). La TV resta 16:9.
 */
const VIEW_COLS = 13;
const VIEW_ROWS = 23;
const PAD_CELL = 32;

/** Ordine dell'atlante telefono (`tools/palata_phone_atlas.py`). */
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
 * Bonus "Caccia al tesoro": la mappa pre-renderizzata di Palata col personaggio
 * che cammina una cella alla volta. Sul telefono si vede una finestra 11x11
 * centrata su di lui; la TV (`/caccia/tv`) mostra tutta la mappa coi puntini
 * delle squadre, che arrivano da `PALATA_ACTORS_SOURCE`. Gli asset stanno in
 * `public/assets/palata` e sono derivati OSM: finché la licenza non è decisa
 * restano fuori da Git.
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
        <canvas #canvas width="416" height="736" [attr.aria-label]="canvasLabel()"></canvas>

        @if (!tv && !playing()) {
          <div class="pw-pick" role="dialog" aria-label="Scelta del personaggio">
            <p class="pw-pick-title">CHI SEI?</p>
            <div class="pw-genders">
              @for (gender of genders; track gender.id) {
                <button
                  type="button"
                  class="pw-gender"
                  [class.on]="choice() === gender.id"
                  (click)="chooseGender(gender.id)"
                >{{ gender.label }}</button>
              }
            </div>

            <p class="pw-pick-title">COLORE SQUADRA</p>
            <div class="pw-teams">
              @for (team of teams; track team.name; let index = $index) {
                <button
                  type="button"
                  class="pw-team"
                  [class.on]="teamIndex() === index"
                  [style.--team]="team.color"
                  (click)="chooseTeam(index)"
                >{{ team.name }}</button>
              }
            </div>

            <button type="button" class="pw-start" (click)="begin()">ENTRA IN MAPPA ▶</button>
          </div>
        }
      </div>

      @if (!tv && playing()) {
        <div
          class="pw-stick"
          role="application"
          aria-label="Joystick: trascina col pollice per camminare"
          (pointerdown)="stickDown($event)"
          (pointermove)="stickMove($event)"
          (pointerup)="stickUp($event)"
          (pointercancel)="stickUp($event)"
        >
          <span class="pw-stick-ring" aria-hidden="true"></span>
          <span
            class="pw-stick-knob"
            aria-hidden="true"
            [style.transform]="'translate(' + knob().x + 'px, ' + knob().y + 'px)'"
          ></span>
        </div>
      }

      <footer class="pw-foot">
        <span>{{ hint() }}</span>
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
      position: relative;
      flex: 1 1 0;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 4px solid var(--paper);
      box-shadow: 10px 10px 0 var(--acid);
      background: var(--coal);
      overflow: hidden;
    }
    canvas {
      display: block;
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      image-rendering: pixelated;
    }
    .pw-pick {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 16px;
      background: color-mix(in srgb, var(--coal) 82%, transparent);
      text-align: center;
    }
    .pw-pick-title {
      margin: 0;
      font-family: var(--font-mono);
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.16em;
      color: var(--acid);
    }
    .pw-genders,
    .pw-teams {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
    }
    .pw-gender,
    .pw-start {
      border: 3px solid var(--paper);
      background: var(--coal);
      color: var(--paper);
      font-family: var(--font-mono);
      font-size: 0.8rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      padding: 8px 16px;
      box-shadow: 4px 4px 0 var(--paper);
      cursor: pointer;
    }
    .pw-gender.on {
      background: var(--acid);
      color: var(--coal);
    }
    .pw-team {
      --team: var(--paper);
      border: 3px solid var(--coal);
      background: var(--team);
      color: var(--coal);
      font-family: var(--font-mono);
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      padding: 8px 12px;
      box-shadow: 4px 4px 0 var(--coal);
      cursor: pointer;
      outline: 3px solid transparent;
    }
    .pw-team.on {
      outline-color: var(--paper);
      box-shadow: 4px 4px 0 var(--paper);
    }
    .pw-start {
      margin-top: 4px;
      background: var(--acid);
      color: var(--coal);
      border-color: var(--coal);
      box-shadow: 4px 4px 0 var(--tomato);
    }
    /* Joystick: cerchi leciti, è un oggetto fisico come una fiche. */
    .pw-stick {
      position: relative;
      width: 136px;
      height: 136px;
      margin: 0 auto;
      flex: 0 0 auto;
      border-radius: 50%;
      border: 4px solid var(--paper);
      background: var(--coal);
      touch-action: none;
      cursor: grab;
      user-select: none;
    }
    .pw-stick-ring {
      position: absolute;
      inset: 22px;
      border-radius: 50%;
      border: 2px dashed color-mix(in srgb, var(--paper) 35%, transparent);
    }
    .pw-stick-knob {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 60px;
      height: 60px;
      margin: -30px 0 0 -30px;
      border-radius: 50%;
      border: 3px solid var(--coal);
      background: var(--acid);
      box-shadow: 0 4px 0 color-mix(in srgb, var(--coal) 70%, transparent);
      pointer-events: none;
    }
    .pw-stick:active { cursor: grabbing; }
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
      .pw-gender, .pw-team, .pw-start { box-shadow: 3px 3px 0 var(--coal); }
      .pw-stick { width: 108px; height: 108px; }
      .pw-stick-ring { inset: 18px; }
      .pw-stick-knob { width: 48px; height: 48px; margin: -24px 0 0 -24px; }
    }
  `,
})
export class PalataWalkComponent {
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly route = inject(ActivatedRoute);
  /** Solo la route TV la fornisce: i dati arrivano da fuori, il disegno è qui. */
  private readonly actorsSource = inject(PALATA_ACTORS_SOURCE, { optional: true });

  /** `/caccia/tv` non ha comandi: mostra solo mappa, squadre e monete prese. */
  readonly tv = this.route.snapshot.data['mode'] === 'tv';
  readonly genders = PALATA_GENDERS;
  readonly teams = PALATA_TEAMS;

  readonly choice = signal<PalataGender>('donna');
  readonly teamIndex = signal(0);
  readonly playing = signal(false);
  readonly readout = signal('carico la mappa…');

  readonly canvasLabel = computed(() =>
    this.tv
      ? 'Mappa di Palata con i puntini delle squadre e le monete raccolte'
      : 'Mappa di Palata con il personaggio',
  );
  readonly hint = computed(() => {
    if (this.tv) {
      return 'TV · SOLO MAPPA E SQUADRE';
    }
    if (!this.playing()) {
      return 'SCEGLI PERSONAGGIO E SQUADRA, POI ENTRA';
    }
    const team = PALATA_TEAMS[this.teamIndex()].name;
    return `${team} · POLLICE SUL JOYSTICK · SI ENTRA SOLO SU STRADE E PIAZZE`;
  });

  private grid: string[] = [];
  private walkableCells = 0;
  private mapImage: HTMLImageElement | null = null;
  private spriteImage: HTMLImageElement | null = null;
  private cell = { x: 0, y: 0 };
  private dir: Dir = 'down';
  private frame = 0;
  private readonly held = new Set<Dir>();
  private stepTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      // La sorgente TV cambia posizioni e monete: ridisegna a ogni emissione.
      this.actorsSource?.snapshot();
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
      this.actorsSource?.stop();
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.onBlur);
    });
  }

  chooseGender(gender: PalataGender): void {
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

  /** Posizione del pomello rispetto al centro (px, massimo 40). */
  readonly knob = signal({ x: 0, y: 0 });
  private stickOrigin: { x: number; y: number } | null = null;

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
    const scale = Math.min(1, 40 / distance);
    this.knob.set({ x: Math.round(dx * scale), y: Math.round(dy * scale) });

    if (distance < 12) {
      this.held.clear();
      this.stopStepping();
      return;
    }
    // Griglia: si cammina su quattro direzioni, vince l'asse più inclinato.
    const dir: Dir =
      Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    this.held.clear();
    this.held.add(dir);
    this.syncStepping();
  }

  stickUp(event: PointerEvent): void {
    const target = event.currentTarget as HTMLElement;
    target?.releasePointerCapture?.(event.pointerId);
    this.stickOrigin = null;
    this.knob.set({ x: 0, y: 0 });
    this.held.clear();
    this.stopStepping();
  }

  private async load(): Promise<void> {
    try {
      const [grid, map, sprite] = await Promise.all([
        // Il telefono ha una griglia sua, a 4,5 m/tile: case da 3-5 celle e
        // strade da 2, come in una vista ravvicinata. La TV resta a 9 m/tile.
        fetch(
          this.tv
            ? '/assets/palata/palata-grid.json'
            : '/assets/palata/palata-grid-phone.json',
        ).then((response) => {
          if (!response.ok) {
            throw new Error(`griglia ${response.status}`);
          }
          return response.json() as Promise<PalataGrid>;
        }),
        // La TV usa il PNG pre-renderizzato; il telefono disegna i suoi tile da
        // un atlante a 32 px, cella per cella (niente zoom della mappa TV).
        loadImage(
          this.tv ? '/assets/palata/palata-map.png' : '/assets/palata/palata-atlas-phone.png',
        ),
        loadImage('/assets/palata/palata-characters.png'),
      ]);
      this.grid = grid.grid;
      this.walkableCells = (grid.tile_counts?.['R'] ?? 0) + (grid.tile_counts?.['G'] ?? 0);
      this.mapImage = map;
      this.spriteImage = sprite;

      const canvas = this.canvasRef()?.nativeElement;
      if (!canvas) {
        return;
      }
      if (this.tv) {
        canvas.width = map.width;
        canvas.height = map.height;
      } else {
        canvas.width = VIEW_COLS * PAD_CELL;
        canvas.height = VIEW_ROWS * PAD_CELL;
      }

      const start = grid.start?.cell ?? [0, 0];
      this.cell = { x: start[0], y: start[1] };
      this.actorsSource?.start(this.grid, start as Cell);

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

  /** Un passo subito, poi uno ogni STEP_MS finché il tasto resta premuto. */
  private syncStepping(): void {
    if (this.held.size > 0 && this.playing()) {
      if (this.stepTimer === null) {
        this.step();
        this.stepTimer = setInterval(() => this.step(), this.tv ? STEP_MS_TV : STEP_MS_PHONE);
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
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext('2d');
    if (!context || !this.mapImage) {
      return;
    }
    context.imageSmoothingEnabled = false;
    if (this.tv) {
      this.drawTv(context, canvas);
      return;
    }
    this.drawPhone(context, canvas);
  }

  /** TV: tutta la mappa, puntini delle squadre e monete già raccolte. */
  private drawTv(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement): void {
    const map = this.mapImage!;
    context.drawImage(map, 0, 0, canvas.width, canvas.height);
    const unit = canvas.width / 1280;
    const snapshot = this.actorsSource?.snapshot() ?? EMPTY_SNAPSHOT;

    for (const [x, y] of snapshot.coins) {
      const centreX = x * TILE + TILE / 2;
      const centreY = y * TILE + TILE / 2;
      this.dot(context, centreX, centreY, 5 * unit, '#15150f');
      this.dot(context, centreX, centreY, 3.5 * unit, '#ffc53d');
    }
    for (const actor of snapshot.actors) {
      const centreX = actor.cell[0] * TILE + TILE / 2;
      const centreY = actor.cell[1] * TILE + TILE / 2;
      this.dot(context, centreX, centreY, 7 * unit, '#15150f');
      this.dot(context, centreX, centreY, 5 * unit, actor.color);
    }
    this.readout.set(
      `${snapshot.actors.length} squadre in campo · ${snapshot.coins.length} monete raccolte · ${this.walkableCells} celle camminabili`,
    );
  }

  /**
   * Telefono: finestra 13x23 (9:16) disegnata cella per cella dall'atlante a 32 px.
   * Gli edifici prendono muri, porte e finestre sul lato sud, cosi' una casa si
   * legge come una casa e non come una macchia di tetto.
   */
  private drawPhone(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement): void {
    const atlas = this.mapImage;
    const sprite = this.spriteImage;
    const rows = this.grid.length;
    const columns = this.grid[0]?.length ?? 0;
    if (!atlas || !rows || !columns) {
      return;
    }
    const halfX = Math.floor(VIEW_COLS / 2);
    const halfY = Math.floor(VIEW_ROWS / 2);
    const cameraX = Math.min(Math.max(this.cell.x - halfX, 0), Math.max(0, columns - VIEW_COLS));
    const cameraY = Math.min(Math.max(this.cell.y - halfY, 0), Math.max(0, rows - VIEW_ROWS));

    for (let viewY = 0; viewY < VIEW_ROWS; viewY += 1) {
      for (let viewX = 0; viewX < VIEW_COLS; viewX += 1) {
        const x = cameraX + viewX;
        const y = cameraY + viewY;
        const code = this.grid[y]?.[x] ?? '.';
        const index = PHONE_TILE[this.phoneTile(code, x, y)] ?? 0;
        const px = viewX * PAD_CELL;
        const py = viewY * PAD_CELL;
        context.drawImage(atlas, index * PAD_CELL, 0, PAD_CELL, PAD_CELL, px, py, PAD_CELL, PAD_CELL);

        if (code === 'B') {
          // Ogni isolato ha il suo bordo scuro: senza, i tetti adiacenti
          // diventano un'unica macchia rossa.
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

    if (!sprite) {
      return;
    }
    const row = spriteRow(this.choice(), this.teamIndex());
    const frame = DIR_ROW[this.dir] * 2 + this.frame;
    context.drawImage(
      sprite,
      frame * TILE,
      row * TILE,
      TILE,
      TILE,
      (this.cell.x - cameraX) * PAD_CELL,
      (this.cell.y - cameraY) * PAD_CELL,
      PAD_CELL,
      PAD_CELL,
    );
  }

  /** Codice dell'atlante per una cella: gli edifici mostrano il muro a sud. */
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
    if (this.tv) {
      return;
    }
    if (!this.playing()) {
      this.readout.set('scegli chi sei e il colore della squadra');
      return;
    }
    const team = PALATA_TEAMS[this.teamIndex()].name;
    const who = this.choice() === 'donna' ? 'donna' : 'uomo';
    this.readout.set(
      `${who} ${team} · cella ${this.cell.x},${this.cell.y} · direzione ${DIR_LABEL[this.dir]} · ${this.walkableCells} celle camminabili`,
    );
  }
}
