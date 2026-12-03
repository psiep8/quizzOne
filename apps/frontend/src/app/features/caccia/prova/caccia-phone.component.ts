import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import {
  AudioService,
} from '../../../core/services/audio.service';
import {
  BODY_RADIUS_M,
  FrameStats,
  PHONE_PPM,
  PHONE_VIEW_PIXELS,
  PHYSICS_HZ,
  bodySpeed,
  cameraDeviationPx,
  clampCamera,
  clampFrameDt,
  newBody,
  newCamera,
  snapCamera,
  stepBody,
  stickInput,
  walkColumn,
  walkPhase,
  type Body,
  type Camera,
  type Direction,
} from './caccia-engine';
import { CACCIA_BASE, CacciaChunks, CacciaMap } from './caccia-map';
import { OMINO_CELL, disegnaOmino, disegnaOmbra } from './caccia-omino';

/** Tema di partenza: le altre palette arrivano con la scelta in admin (D10). */
const TEMA = 'editorial-acid';
const KNOB_RADIUS_PX = 46;
const TEMPO_PROVA_S = 180;
const MISURA_SECONDS = 60;
/** Raggio in cui il telefono legge il nome del luogo che si sta passando. */
const LUOGO_RAGGIO_M = 16;
/** Metri dal corpo al centro dell'omino: la camera inquadra la figura intera. */
const CENTRO_OMINO_M = OMINO_CELL / PHONE_PPM / 2;

type Fase = 'scelta' | 'gioco' | 'fine';

interface MisuraFrame {
  live: boolean;
  seconds: number;
  frames: number;
  fps: number;
  work_ms: ReturnType<FrameStats['report']>;
  gap_ms: ReturnType<FrameStats['report']>;
  camera_dev_px: { max: number; avg: number };
  view_m: { width: number; height: number };
  view_px: { width: number; height: number };
  ppm: number;
  source: string;
  note: string;
}

/**
 * Telefono della caccia, in prova e senza server.
 *
 * <p>Disegna la mappa a pezzi da 512 px con scala intera (4 px logici per
 * metro), muove il personaggio con fisica a 120 Hz e joystick analogico, segue
 * con la camera smorzata e arrotondata al pixel. Tesori, punti e timer
 * autorevole arrivano col server: qui l'unico stato è la prova locale.</p>
 */
@Component({
  selector: 'app-caccia-phone',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="phone" #phone>
      <div class="bezel">
        <div class="screen">
          <canvas #canvas [attr.aria-label]="'Mappa di ' + map().manifest.name"></canvas>

          <!-- C-6: HUD in una barra sottile sopra la mappa. -->
          <div class="hud">
            <span class="cell">
              <em>TEMPO</em>
              <b>{{ tempoLabel() }}</b>
            </span>
            <span class="cell">
              <em>TESORI</em>
              <b>0 / —</b>
            </span>
            <span class="cell accento">
              <em>PUNTI</em>
              <b>0</b>
            </span>
            <span class="cell nome">
              <b>{{ nomeSquadra() }}</b>
            </span>
          </div>

          @if (fase() === 'scelta') {
            <div class="pannello">
              <p class="etichetta">PROVA · SENZA SERVER</p>
              <h2>CHI SEI?</h2>
              <div class="personaggi">
                <button
                  type="button"
                  class="personaggio"
                  [class.scelto]="genere() === 'uomo'"
                  (click)="scegli('uomo')"
                >
                  <span class="anteprima" [style.background-image]="sheetCss()" aria-hidden="true"></span>
                  <b>UOMO</b>
                </button>
                <button
                  type="button"
                  class="personaggio"
                  [class.scelto]="genere() === 'donna'"
                  (click)="scegli('donna')"
                >
                  <span class="anteprima" [style.background-image]="sheetCss()" aria-hidden="true"></span>
                  <b>DONNA</b>
                </button>
              </div>
              <button type="button" class="via" (click)="inizia()">INIZIA LA PROVA</button>
              <p class="nota">
                Pollice nella metà sinistra per il joystick. 3:00 di prova: tesori, punti e X
                arrivano col server, qui non toccano la classifica.
              </p>
            </div>
          }

          @if (fase() === 'fine') {
            <div class="pannello">
              <p class="etichetta">PROVA FINITA</p>
              <h2>TEMPO SCADUTO</h2>
              <p class="nota">Nessun punto da segnare: la prova resta fuori dalla classifica.</p>
              <button type="button" class="via" (click)="inizia()">RIGIOCA</button>
            </div>
          }

          <div class="gira">
            <b>GIRA IL TELEFONO</b>
            <span>La caccia si gioca in orizzontale.</span>
          </div>

          <div
            class="pad"
            #pad
            [class.attivo]="fase() === 'gioco'"
            (pointerdown)="onPadDown($event)"
            (pointermove)="onPadMove($event)"
            (pointerup)="onPadUp($event)"
            (pointercancel)="onPadUp($event)"
          >
            <span class="base" #base>
              <span class="manopola" #knob></span>
            </span>
          </div>
        </div>

      </div>
    </div>
  `,
  styleUrl: './caccia-phone.component.css',
})
export class CacciaPhoneComponent implements AfterViewInit, OnDestroy {
  readonly map = input.required<CacciaMap>();
  readonly nomeSquadra = input('PROVA 1');
  /** Solo per le anteprime: punto di partenza in metri invece dello start della mappa. */
  readonly spawn = input<{ x: number; y: number } | null>(null);
  /** Solo per le anteprime: salta la scelta del personaggio. */
  readonly saltaScelta = input(false);
  /** Solo per le anteprime: direzione iniziale del personaggio. */
  readonly direzione = input<Direction>('giu');
  /** Solo per le anteprime: larghezza del riquadro in pixel logici (480 = vista di gioco). */
  readonly vista = input(PHONE_VIEW_PIXELS.width);
  readonly position = output<{ x: number; y: number; direction: Direction; nome: string }>();

  readonly fase = signal<Fase>('scelta');
  readonly genere = signal<'uomo' | 'donna'>('uomo');
  readonly tempo = signal(TEMPO_PROVA_S);
  /** Nome del luogo più vicino: si legge passandoci accanto. */
  readonly luogo = signal<string | null>(null);

  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly padRef = viewChild.required<ElementRef<HTMLElement>>('pad');
  private readonly baseRef = viewChild.required<ElementRef<HTMLElement>>('base');
  private readonly knobRef = viewChild.required<ElementRef<HTMLElement>>('knob');
  private readonly phoneRef = viewChild.required<ElementRef<HTMLElement>>('phone');
  private readonly audio = inject(AudioService);
  /** Accumulatore dei passi: un suono ogni ~1,7 m, non a ogni frame. */
  private passoAccum = 1.7;
  private passoVariante = 0;

  /**
   * Riquadro effettivo della mappa: 15 px di larghezza in più restano interi in
   * altezza (224/480), così la pixel art non finisce su mezzi pixel.
   */
  readonly vistaPixels = computed(() => {
    const raw = Math.round(this.vista() / 15) * 15;
    const width = Number.isFinite(raw) ? Math.min(900, Math.max(480, raw)) : PHONE_VIEW_PIXELS.width;
    return { width, height: (width * PHONE_VIEW_PIXELS.height) / PHONE_VIEW_PIXELS.width };
  });

  readonly vistaMetri = computed(() => ({
    width: this.vistaPixels().width / PHONE_PPM,
    height: this.vistaPixels().height / PHONE_PPM,
  }));

  readonly tempoLabel = computed(() => {
    const secondi = Math.max(0, this.tempo());
    return `${Math.floor(secondi / 60)}:${String(secondi % 60).padStart(2, '0')}`;
  });

  readonly sheetUrl = computed(
    () => `${CACCIA_BASE}/${this.map().slug}/personaggi/${TEMA}-${this.genere()}.png`,
  );

  readonly sheetCss = computed(() => `url("${this.sheetUrl()}")`);

  private readonly misura = new URLSearchParams(window.location.search).get('misura') === '1';
  private readonly workStats = new FrameStats();
  private readonly gapStats = new FrameStats();

  private ctx: CanvasRenderingContext2D | null = null;
  private chunks: CacciaChunks | null = null;
  private body: Body = newBody(0, 0);
  private previous = { x: 0, y: 0 };
  private camera: Camera = newCamera();
  private walkPhaseValue = 0;
  private stick = { x: 0, y: 0 };
  private accumulator = 0;
  private lastFrame = 0;
  private frameHandle = 0;
  private lastEmit = 0;
  private tempoSecondi = TEMPO_PROVA_S;
  private expanded = false;
  private observer: ResizeObserver | null = null;
  private pointerId: number | null = null;
  private baseClient = { x: 0, y: 0 };
  private paperColor = '#f1e4c9';
  private coalColor = '#15150f';
  private accentColor = '#d9ff43';
  /** Aggiornato dal ResizeObserver: niente letture di layout nel ciclo. */
  private verticale = false;
  /** Scratch del ciclo: nessuna allocazione per frame. */
  private readonly world = { width: 0, height: 0 };
  private readonly probe = { x: 0, y: 0 };
  private readonly walkable = (x: number, y: number): boolean => this.map().isWalkable(x, y);

  private misuraStart = 0;
  private misuraActive = false;
  private misuraDone = false;
  private misuraDevMax = 0;
  private misuraDevSum = 0;
  private misuraDevSamples = 0;
  private lastPublish = 0;



  ngAfterViewInit(): void {
    const canvas = this.canvasRef().nativeElement;
    canvas.width = this.vistaPixels().width;
    canvas.height = this.vistaPixels().height;
    this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    if (this.ctx !== null) this.ctx.imageSmoothingEnabled = false;
    this.chunks = new CacciaChunks(this.map(), CACCIA_BASE);
    this.leggiColori();
    this.resetBody();
    this.observer = new ResizeObserver(() => this.fitCanvas());
    if (canvas.parentElement !== null) this.observer.observe(canvas.parentElement);
    this.fitCanvas();
    this.frameHandle = requestAnimationFrame(this.loop);
    // La misura parte da sola e non chiede schermo intero: nessun gesto, nessun avviso.
    if (this.misura) this.avvia();
    // Anteprime: si entra già in gioco, senza passare dalla scelta.
    if (this.saltaScelta()) this.avvia();
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frameHandle);
    this.observer?.disconnect();
  }

  /** I colori vengono dai token: il canvas non inventa tinte sue. */
  private leggiColori(): void {
    const style = getComputedStyle(document.documentElement);
    const read = (name: string, fallback: string): string =>
      style.getPropertyValue(name).trim() || fallback;
    this.paperColor = read('--paper', this.paperColor);
    this.coalColor = read('--coal', this.coalColor);
    this.accentColor = read('--acid', this.accentColor);
  }

  inizia(): void {
    void this.expand();
    // Il gesto sblocca l'audio: senza, Safari non fa partire nessun file.
    void this.audio.unlock().then(() => this.audio.playCacciaConferma());
    this.avvia();
  }

  /** Scelta del personaggio: blip Game Boy, senza ripartire se è già scelto. */
  scegli(genere: 'uomo' | 'donna'): void {
    if (this.genere() === genere) return;
    this.genere.set(genere);
    // Il primo tocco sblocca il contesto: il blip parte appena è pronto.
    void this.audio.unlock().then(() => this.audio.playCacciaScelta());
  }

  private avvia(): void {
    this.resetBody();
    this.passoAccum = 1.7;
    this.passoVariante = 0;
    this.tempoSecondi = TEMPO_PROVA_S;
    this.tempo.set(TEMPO_PROVA_S);
    this.fase.set('gioco');
    this.misuraActive = this.misura && !this.misuraDone;
  }

  onPadDown(event: PointerEvent): void {
    if (this.fase() !== 'gioco' || this.pointerId !== null) return;
    this.pointerId = event.pointerId;
    const pad = this.padRef().nativeElement;
    pad.setPointerCapture(event.pointerId);
    void this.expand();
    const rect = pad.getBoundingClientRect();
    const margin = KNOB_RADIUS_PX + 18;
    const left = Math.min(Math.max(event.clientX - rect.left, margin), Math.max(margin, rect.width - margin));
    const top = Math.min(Math.max(event.clientY - rect.top, margin), Math.max(margin, rect.height - margin));
    const base = this.baseRef().nativeElement;
    base.style.left = `${left}px`;
    base.style.top = `${top}px`;
    base.classList.add('attiva');
    this.baseClient = { x: rect.left + left, y: rect.top + top };
    this.setKnob(0, 0);
    this.stick = { x: 0, y: 0 };
  }

  onPadMove(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId || this.fase() !== 'gioco') return;
    const dx = (event.clientX - this.baseClient.x) / KNOB_RADIUS_PX;
    const dy = (event.clientY - this.baseClient.y) / KNOB_RADIUS_PX;
    const length = Math.hypot(dx, dy);
    const scale = length > 1 ? 1 / length : 1;
    this.stick = { x: dx * scale, y: dy * scale };
    this.setKnob(dx * scale * KNOB_RADIUS_PX, dy * scale * KNOB_RADIUS_PX);
  }

  onPadUp(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId) return;
    this.pointerId = null;
    this.stick = { x: 0, y: 0 };
    this.baseRef().nativeElement.classList.remove('attiva');
    this.setKnob(0, 0);
    const pad = this.padRef().nativeElement;
    if (pad.hasPointerCapture(event.pointerId)) pad.releasePointerCapture(event.pointerId);
  }

  private setKnob(x: number, y: number): void {
    this.knobRef().nativeElement.style.transform = `translate(${x}px, ${y}px)`;
  }

  private async expand(): Promise<void> {
    if (this.expanded) return;
    this.expanded = true;
    const phone = this.phoneRef().nativeElement;
    try {
      await phone.requestFullscreen?.();
    } catch {
      // iPhone: lo schermo intero non si può chiedere, resta il pannello «gira».
    }
    try {
      await screen.orientation?.lock?.('landscape');
    } catch {
      // Safari non blocca l'orientamento: il pannello «gira» copre il caso.
    }
  }

  /** Punto di partenza dell'anteprima: se è dentro un edificio, il più vicino libero. */
  private puntoLibero(map: CacciaMap, wanted: { x: number; y: number } | null): { x: number; y: number } {
    if (!wanted) return map.start;
    if (map.isWalkable(wanted.x, wanted.y)) return wanted;
    for (let raggio = 1; raggio <= 24; raggio += 1) {
      for (let passo = 0; passo < 16; passo += 1) {
        const angolo = (passo / 16) * Math.PI * 2;
        const x = wanted.x + Math.cos(angolo) * raggio;
        const y = wanted.y + Math.sin(angolo) * raggio;
        if (map.isWalkable(x, y)) return { x, y };
      }
    }
    return map.start;
  }

  private resetBody(): void {
    const map = this.map();
    const start = this.puntoLibero(map, this.spawn());
    this.body = newBody(start.x, start.y, this.direzione());
    this.previous = { x: start.x, y: start.y };
    this.camera = newCamera(start.x, start.y);
    this.world.width = map.widthM;
    this.world.height = map.heightM;
    clampCamera(this.camera, this.vistaMetri(), this.world);
    this.luogo.set(null);
    this.walkPhaseValue = 0;
    this.accumulator = 0;
  }

  private fitCanvas(): void {
    const canvas = this.canvasRef().nativeElement;
    const parent = canvas.parentElement;
    if (parent === null) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return;
    this.verticale = rect.height > rect.width;
    const view = this.vistaPixels();
    const scale = Math.min(rect.width / view.width, rect.height / view.height);
    canvas.style.width = `${Math.floor(view.width * scale)}px`;
    canvas.style.height = `${Math.floor(view.height * scale)}px`;
  }

  private readonly loop = (now: number): void => {
    this.frameHandle = requestAnimationFrame(this.loop);
    const gap = this.lastFrame === 0 ? 0 : now - this.lastFrame;
    this.lastFrame = now;
    if (gap > 0) this.gapStats.add(gap);

    const startedAt = performance.now();
    const dt = gap > 0 ? clampFrameDt(gap / 1000) : 0;
    this.measureInput(now);
    this.advance(dt);
    this.render();
    this.workStats.add(performance.now() - startedAt);
    this.publishMisura(now);
  };

  private measureInput(now: number): void {
    if (!this.misuraActive) return;
    if (this.misuraStart === 0) this.misuraStart = now;
    const seconds = (now - this.misuraStart) / 1000;
    if (seconds >= MISURA_SECONDS) {
      this.misuraActive = false;
      this.misuraDone = true;
      this.stick = { x: 0, y: 0 };
      this.writeMisura(seconds, false);
      return;
    }
    const raw = {
      x: Math.sin(seconds * 0.9) * 1.15,
      y: Math.cos(seconds * 0.57) * 1.15,
    };
    const length = Math.hypot(raw.x, raw.y);
    const scale = length > 1 ? 1 / length : 1;
    this.stick = { x: raw.x * scale, y: raw.y * scale };
  }

  private advance(dt: number): void {
    if (this.fase() !== 'gioco' || dt === 0) return;
    // In verticale la caccia si ferma, ma l'anteprima continua per le catture.
    if (this.verticale && !this.saltaScelta()) return;

    this.tempoSecondi -= dt;
    if (this.tempoSecondi <= 0) {
      this.tempoSecondi = 0;
      this.tempo.set(0);
      this.fase.set('fine');
      if (!this.misura) this.audio.playCacciaFine();
      return;
    }
    const next = Math.ceil(this.tempoSecondi);
    if (next !== this.tempo()) {
      this.tempo.set(next);
      // Negli ultimi dieci secondi il tic si fa più fitto, uno al secondo.
      if (!this.misura && next <= 10 && next > 0) this.audio.playCacciaUltimi10();
    }

    const step = 1 / PHYSICS_HZ;
    const input = stickInput(this.stick.x, this.stick.y);
    this.previous.x = this.body.x;
    this.previous.y = this.body.y;
    this.accumulator += dt;
    let budget = 0;
    while (this.accumulator >= step && budget < 6) {
      this.previous.x = this.body.x;
      this.previous.y = this.body.y;
      stepBody(this.body, input, step, this.walkable, BODY_RADIUS_M);
      this.walkPhaseValue = walkPhase(this.walkPhaseValue, bodySpeed(this.body), step);
      this.accumulator -= step;
      budget += 1;
    }

    this.suoniPassi(dt);

    // La camera inquadra il centro dell'omino: la figura resta al centro.
    this.camera.x = this.body.x;
    this.camera.y = this.body.y - CENTRO_OMINO_M;
    clampCamera(this.camera, this.vistaMetri(), this.world);
    this.leggiLuogo();
    if (this.misuraActive) {
      const deviation = cameraDeviationPx(this.camera, this.body);
      this.misuraDevMax = Math.max(this.misuraDevMax, deviation);
      this.misuraDevSum += deviation;
      this.misuraDevSamples += 1;
    }
  }

  /** Un passo ogni ~1,7 m di cammino: la velocità decide il ritmo. */
  private suoniPassi(dt: number): void {
    if (this.misura) return;
    const speed = bodySpeed(this.body);
    if (speed < 0.5) return;
    this.passoAccum += speed * dt;
    if (this.passoAccum < 1.7) return;
    this.passoAccum = 0;
    this.audio.playCacciaPasso(this.passoVariante++);
  }

  private render(): void {
    const ctx = this.ctx;
    if (ctx === null) return;
    const alpha = Math.min(1, this.accumulator * PHYSICS_HZ);
    const x = this.previous.x + (this.body.x - this.previous.x) * alpha;
    const y = this.previous.y + (this.body.y - this.previous.y) * alpha;
    this.camera.x = x;
    this.camera.y = y - CENTRO_OMINO_M;
    this.probe.x = this.camera.x;
    this.probe.y = this.camera.y;
    clampCamera(this.probe, this.vistaMetri(), this.world);
    snapCamera(this.probe);
    const view = this.vistaMetri();
    const leftM = this.probe.x - view.width / 2;
    const topM = this.probe.y - view.height / 2;

    ctx.fillStyle = this.paperColor;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    this.chunks?.draw(ctx, leftM, topM, PHONE_PPM);
    this.drawCharacter(ctx, x, y, leftM, topM);
    if (this.fase() === 'gioco') {
      this.drawNome(ctx, x, y, leftM, topM);
      this.drawLuogo(ctx);
    }
  }

  private drawCharacter(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    leftM: number,
    topM: number,
  ): void {
    const px = Math.round((x - leftM) * PHONE_PPM);
    const py = Math.round((y - topM) * PHONE_PPM);
    // Omino 48×48 disegnato a pixel, con ombra ai piedi.
    disegnaOmbra(ctx, px, py);
    disegnaOmino(ctx, {
      x: px,
      y: py,
      direction: this.body.direction,
      frame: walkColumn(this.walkPhaseValue, bodySpeed(this.body)),
      genere: this.genere(),
      maglia: this.accentColor,
      pantaloni: '#2f5bff',
    });
  }

  private drawNome(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    leftM: number,
    topM: number,
  ): void {
    const nome = this.nomeSquadra();
    ctx.font = '5px "Space Mono", monospace';
    ctx.textAlign = 'center';
    const width = Math.ceil(ctx.measureText(nome).width);
    const px = Math.round((x - leftM) * PHONE_PPM);
    const py = Math.round((y - topM) * PHONE_PPM) - 58;
    ctx.fillStyle = this.paperColor;
    ctx.fillRect(px - Math.ceil(width / 2) - 1, py - 3, width + 2, 7);
    ctx.fillStyle = this.coalColor;
    ctx.fillText(nome, px, py + 3);
  }

  /** Scrive in basso il luogo che si sta passando, come una targa sul telefono. */
  private drawLuogo(ctx: CanvasRenderingContext2D): void {
    const nome = this.luogo();
    if (nome === null) return;
    ctx.font = '6px "Space Mono", monospace';
    ctx.textAlign = 'center';
    const testo = `SEI A ${nome}`;
    const larghezza = Math.ceil(ctx.measureText(testo).width);
    const px = Math.round(ctx.canvas.width / 2);
    const py = ctx.canvas.height - 13;
    ctx.fillStyle = this.paperColor;
    ctx.fillRect(px - Math.ceil(larghezza / 2) - 4, py - 3, larghezza + 8, 13);
    ctx.fillStyle = this.coalColor;
    ctx.fillRect(px - Math.ceil(larghezza / 2) - 4, py - 3, larghezza + 8, 1);
    ctx.fillRect(px - Math.ceil(larghezza / 2) - 4, py + 9, larghezza + 8, 1);
    ctx.fillText(testo, px, py + 6);
  }

  /** Legge il nome del luogo più vicino, dentro il raggio del telefono. */
  private leggiLuogo(): void {
    let migliore: string | null = null;
    let distanza = LUOGO_RAGGIO_M;
    for (const luogo of this.map().scene.places) {
      if (!luogo.name) continue;
      const d = Math.hypot(luogo.x - this.body.x, luogo.y - this.body.y);
      if (d <= distanza) {
        distanza = d;
        migliore = luogo.short;
      }
    }
    if (this.luogo() !== migliore) this.luogo.set(migliore);
  }

  private publishMisura(now: number): void {
    // Ogni 100 ms la posizione va alla TV: è lo stesso ritmo che userà il server.
    if (this.fase() === 'gioco' && now - this.lastEmit >= 100) {
      this.lastEmit = now;
      this.position.emit({
        x: this.body.x,
        y: this.body.y,
        direction: this.body.direction,
        nome: this.nomeSquadra(),
      });
    }
    if (this.misuraActive && now - this.lastPublish >= 1000) {
      this.lastPublish = now;
      this.writeMisura((now - this.misuraStart) / 1000, true);
    }
  }

  private writeMisura(seconds: number, live: boolean): void {
    const work = this.workStats.report();
    const gap = this.gapStats.report();
    const payload: MisuraFrame = {
      live,
      seconds: Math.round(seconds * 100) / 100,
      frames: work.frames,
      fps: Math.round((work.frames / Math.max(seconds, 0.001)) * 100) / 100,
      work_ms: work,
      gap_ms: gap,
      camera_dev_px: {
        max: Math.round(this.misuraDevMax * 100) / 100,
        avg: Math.round((this.misuraDevSum / Math.max(1, this.misuraDevSamples)) * 100) / 100,
      },
      view_m: this.vistaMetri(),
      view_px: this.vistaPixels(),
      ppm: PHONE_PPM,
      source: 'caccia/prova?misura=1',
      note: 'lavoro per frame misurato con performance.now attorno ad advance+render',
    };
    (window as unknown as { __cacciaFrameStats?: MisuraFrame }).__cacciaFrameStats = payload;
  }
}
