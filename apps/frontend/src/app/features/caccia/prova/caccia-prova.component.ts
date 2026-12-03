import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import {
  BODY_RADIUS_M,
  PHONE_VIEW_PIXELS,
  newBody,
  stepBody,
  type Body,
  type Direction,
} from './caccia-engine';
import {
  CACCIA_BASE,
  CacciaMap,
  loadCacciaIndex,
  mapImageUrl,
} from './caccia-map';
import { CacciaPhoneComponent } from './caccia-phone.component';

interface SquadraFinta {
  nome: string;
  colore: string;
  body: Body;
  target: { x: number; y: number };
  riprende: number;
}

interface PosizioneTelefono {
  x: number;
  y: number;
  direction: Direction;
  nome: string;
}

/**
 * `/caccia/prova` — la caccia senza server.
 *
 * <p>A sinistra la TV con la mappa vera e tre squadre finte che girano, a
 * destra il telefono Game Boy con il personaggio che risponde al pollice. La
 * posizione del telefono arriva alla TV con lo stesso ritmo dei 10 invii al
 * secondo che userà il server.</p>
 */
@Component({
  selector: 'app-caccia-prova',
  standalone: true,
  imports: [CacciaPhoneComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page">
      <header class="head">
        <a class="back" href="/admin">← PANNELLO</a>
        <p class="kicker">CACCIA AL TESORO · PROVA SENZA SERVER</p>
        <h1>CACCIA AL TESORO</h1>
        <p class="sub">
          Mappa vettoriale di {{ nomeMappa() }} e telefono Game Boy, senza server: si prova
          qui senza toccare scaletta, bonus e classifica.
        </p>
        <p class="avviso">
          <b>FUORI SCALETTA</b> Tre squadre finte sulla TV e un telefono in mano: nessun punto,
          nessuna squadra vera, nessun tesoro (arrivano col server).
        </p>
      </header>

      @if (errore(); as messaggio) {
        <p class="errore">{{ messaggio }}</p>
      }

      <section class="prova">
        <article class="tv">
          <div class="tv-head">
            <span class="tv-label">TV · {{ nomeMappa() }}</span>
            <span class="tv-tag">{{ dettagliMappa() }}</span>
          </div>
          <div class="tv-screen">
            <canvas #tv width="960" height="540" aria-label="Mappa della caccia"></canvas>
          </div>
          <div class="tv-foot">
            <span class="tv-tag">3 SQUADRE FINTE + TE</span>
            <span class="tv-tag">{{ attribuzione() }}</span>
          </div>
        </article>

        <article class="telefono">
          @if (mappa(); as mappaPronta) {
            <app-caccia-phone
              [map]="mappaPronta"
              [spawn]="spawnAnteprima"
              [saltaScelta]="saltaScelta"
              [direzione]="direzioneAnteprima"
              [vista]="vistaAnteprima"
              nomeSquadra="PROVA 1"
              (position)="onPosizione($event)"
            />
          } @else {
            <p class="carica">Carico la mappa…</p>
          }
        </article>
      </section>
    </main>
  `,
  styleUrl: './caccia-prova.component.css',
})
export class CacciaProvaComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly zone = inject(NgZone);

  readonly mappa = signal<CacciaMap | null>(null);
  readonly errore = signal<string | null>(null);
  /** Anteprima posizionata: `?x=796&y=280&salta=1` apre il telefono già lì. */
  readonly spawnAnteprima: { x: number; y: number } | null;
  readonly saltaScelta: boolean;
  readonly direzioneAnteprima: Direction;
  /** Anteprima più larga: `&vista=660` allarga il riquadro a 82,5 × 38,5 m. */
  readonly vistaAnteprima: number;

  constructor() {
    const params = new URLSearchParams(window.location.search);
    const x = Number(params.get('x'));
    const y = Number(params.get('y'));
    this.spawnAnteprima = Number.isFinite(x) && Number.isFinite(y) && params.has('x') && params.has('y')
      ? { x, y }
      : null;
    this.saltaScelta = params.get('salta') === '1';
    const vista = Number(params.get('vista'));
    this.vistaAnteprima = Number.isFinite(vista) && vista > 0 ? vista : PHONE_VIEW_PIXELS.width;
    const dir = params.get('dir');
    this.direzioneAnteprima =
      dir === 'su' || dir === 'sinistra' || dir === 'destra' ? dir : 'giu';
  }

  private readonly tvRef = viewChild.required<ElementRef<HTMLCanvasElement>>('tv');
  private tvCtx: CanvasRenderingContext2D | null = null;
  private tvImage: HTMLImageElement | null = null;
  private squadre: SquadraFinta[] = [];
  private telefono: PosizioneTelefono | null = null;
  private coloreTelefono = '#d9ff43';
  private paperScura = '#e3d2ae';
  private paperChiara = '#fff8e8';
  private coalTv = '#15150f';
  private coloriSquadre: string[] = ['#ff4d2e', '#2f5bff', '#8be3c4'];
  private tick: ReturnType<typeof setInterval> | null = null;

  nomeMappa(): string {
    return this.mappa()?.manifest.name ?? 'la mappa';
  }

  dettagliMappa(): string {
    const map = this.mappa();
    if (map === null) return 'carico…';
    return `${map.widthM} × ${map.heightM} m · ${map.scene.places.length} luoghi`;
  }

  attribuzione(): string {
    return this.mappa()?.manifest.attribution ?? '© OpenStreetMap contributors';
  }

  ngOnInit(): void {
    const slug = this.route.snapshot.queryParamMap.get('mappa');
    void this.carica(slug);
  }

  ngAfterViewInit(): void {
    const canvas = this.tvRef().nativeElement;
    this.tvCtx = canvas.getContext('2d', { alpha: false });
    this.leggiPalette();
    this.zone.runOutsideAngular(() => {
      this.tick = setInterval(() => this.disegnaTv(), 33);
    });
  }

  ngOnDestroy(): void {
    if (this.tick !== null) clearInterval(this.tick);
  }

  onPosizione(posizione: PosizioneTelefono): void {
    this.telefono = posizione;
  }

  private async carica(slug: string | null): Promise<void> {
    try {
      const index = await loadCacciaIndex(CACCIA_BASE);
      const scelto = slug ?? index.maps[0]?.id;
      if (scelto === undefined) throw new Error('index.json: nessuna mappa generata');
      const map = await CacciaMap.load(scelto, CACCIA_BASE);
      this.mappa.set(map);
      this.preparaSquadre(map);
      this.caricaMappaTv(map);
    } catch (error) {
      this.errore.set(
        `Mappa non disponibile: ${error instanceof Error ? error.message : String(error)}. ` +
          'Rigenerala con npm run caccia:genera -- "Palata, Campobasso" --slug palata.',
      );
    }
  }

  private caricaMappaTv(map: CacciaMap): void {
    const image = new Image();
    image.decoding = 'async';
    image.src = mapImageUrl(map, CACCIA_BASE);
    image.addEventListener('load', () => {
      this.tvImage = image;
    });
  }

  private leggiPalette(): void {
    const style = getComputedStyle(document.documentElement);
    const read = (name: string, fallback: string): string =>
      style.getPropertyValue(name).trim() || fallback;
    this.coloriSquadre = [
      read('--tomato', '#ff4d2e'),
      read('--cobalt', '#2f5bff'),
      read('--mint', '#8be3c4'),
    ];
    this.coloreTelefono = read('--acid', '#d9ff43');
    this.paperScura = read('--paper-2', '#e3d2ae');
    this.paperChiara = read('--paper-hi', '#fff8e8');
    this.coalTv = read('--coal', '#15150f');
  }

  private preparaSquadre(map: CacciaMap): void {
    const start = map.start;
    this.squadre = this.coloriSquadre.map((colore, indice) => {
      const angle = (indice / 3) * Math.PI * 2;
      const x = start.x + Math.cos(angle) * 2.2;
      const y = start.y + Math.sin(angle) * 2.2;
      const body = map.isWalkable(x, y) ? newBody(x, y) : newBody(start.x, start.y);
      return {
        nome: `SQUADRA ${indice + 2}`,
        colore,
        body,
        target: this.puntoCasuale(map),
        riprende: 0,
      };
    });
  }

  private puntoCasuale(map: CacciaMap): { x: number; y: number } {
    for (let tentativo = 0; tentativo < 40; tentativo += 1) {
      const x = 4 + Math.random() * (map.widthM - 8);
      const y = 4 + Math.random() * (map.heightM - 8);
      if (map.isWalkable(x, y)) return { x, y };
    }
    return map.start;
  }

  private disegnaTv(): void {
    const ctx = this.tvCtx;
    const map = this.mappa();
    if (ctx === null || map === null) return;
    const canvas = ctx.canvas;
    const now = performance.now();

    const scala = Math.min(canvas.width / map.widthM, canvas.height / map.heightM);
    const offsetX = (canvas.width - map.widthM * scala) / 2;
    const offsetY = (canvas.height - map.heightM * scala) / 2;

    ctx.fillStyle = this.paperScura;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (this.tvImage !== null && this.tvImage.complete && this.tvImage.naturalWidth > 0) {
      ctx.drawImage(this.tvImage, offsetX, offsetY, map.widthM * scala, map.heightM * scala);
    }

    for (const squadra of this.squadre) {
      const dx = squadra.target.x - squadra.body.x;
      const dy = squadra.target.y - squadra.body.y;
      const distanza = Math.hypot(dx, dy);
      if (distanza < 2 || now > squadra.riprende) {
        squadra.target = this.puntoCasuale(map);
        squadra.riprende = now + 6000;
      } else {
        stepBody(
          squadra.body,
          { x: dx / distanza, y: dy / distanza },
          0.033,
          (x, y) => map.isWalkable(x, y),
          BODY_RADIUS_M,
        );
      }
      this.marker(ctx, squadra.body.x, squadra.body.y, squadra.colore, squadra.nome, scala, offsetX, offsetY, false);
    }

    if (this.telefono !== null) {
      this.marker(
        ctx,
        this.telefono.x,
        this.telefono.y,
        this.coloreTelefono,
        this.telefono.nome,
        scala,
        offsetX,
        offsetY,
        true,
      );
    }
  }

  private marker(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    colore: string,
    nome: string,
    scala: number,
    offsetX: number,
    offsetY: number,
    forte: boolean,
  ): void {
    const px = Math.round(offsetX + x * scala);
    const py = Math.round(offsetY + y * scala);
    ctx.fillStyle = this.coalTv;
    ctx.fillRect(px - 8, py - 8, 16, 16);
    ctx.fillStyle = colore;
    ctx.fillRect(px - 6, py - 6, 12, 12);
    if (forte) {
      ctx.strokeStyle = this.coalTv;
      ctx.lineWidth = 2;
      ctx.strokeRect(px - 10.5, py - 10.5, 21, 21);
    }
    ctx.font = '10px "Space Mono", monospace';
    ctx.textAlign = 'left';
    const larghezza = Math.ceil(ctx.measureText(nome).width);
    ctx.fillStyle = this.paperChiara;
    ctx.fillRect(px - Math.ceil(larghezza / 2) - 3, py - 27, larghezza + 6, 13);
    ctx.strokeStyle = this.coalTv;
    ctx.lineWidth = 1;
    ctx.strokeRect(px - Math.ceil(larghezza / 2) - 2.5, py - 26.5, larghezza + 5, 12);
    ctx.fillStyle = this.coalTv;
    ctx.fillText(nome, px - Math.ceil(larghezza / 2), py - 17);
  }
}
