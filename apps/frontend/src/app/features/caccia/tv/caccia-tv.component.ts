import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostBinding,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';

import { CACCIA_BASE, CacciaMap, mapImageUrl } from '../prova/caccia-map';
import {
  CACCIA_TEMA_DEFAULT,
  disegnaPersonaggio,
  personaggioPronto,
  temaPersonaggio,
} from '../personaggi/caccia-personaggi';
import { CacciaApiService, type CacciaFound, type CacciaPlayerState, type CacciaPublicState, type CacciaVisibleTreasure } from '../../../core/services/caccia-api.service';
import { CacciaAudioCues } from '../../../core/services/caccia-audio-cues';
import { AudioService } from '../../../core/services/audio.service';
import { ReliabilityService } from '../../../core/services/reliability.service';
import { WebSocketService } from '../../../core/websocket/web-socket.service';

const PALETTE = ['--tomato', '--cobalt', '--mint', '--mustard', '--acid'];

interface CronacaRow {
  id: number;
  ora: string;
  testo: string;
}

/**
 * `/caccia` — regia TV della caccia.
 *
 * <p>Mostra solo lo stato pubblico del server: mappa, omini, X già trovate,
 * timer e classifica. I cue audio arrivano negli eventi server; i punti non
 * vengono calcolati qui, ma salvati dal servizio punteggi dopo ogni tesoro.</p>
 */
@Component({
  selector: 'app-caccia-tv',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="caccia-tv" [class.embedded]="embedded" [class.demo]="demo !== null">
      <header class="testata">
        <div>
          <p class="occhiello">CACCIA AL TESORO · REGIA</p>
          <h1>{{ mappa()?.manifest?.name ?? 'MAPPA' }}</h1>
        </div>
        <div class="hud">
          <span class="dato"><em>FASE</em><b>{{ faseLabel() }}</b></span>
          <span class="dato"><em>TEMPO</em><b>{{ tempoLabel() }}</b></span>
          <span class="dato"><em>TESORI</em><b>{{ trovati().length }} / {{ totale() }}</b></span>
          <button type="button" class="interruttore" [attr.aria-pressed]="puntiVisibili()"
            (click)="puntiVisibili.set(!puntiVisibili())">
            {{ puntiVisibili() ? 'PUNTI ON' : 'PUNTI OFF' }}
          </button>
        </div>
      </header>

      @if (errore(); as messaggio) {
        <p class="errore" role="alert">{{ messaggio }}</p>
      }

      <section class="palco">
        <canvas #sfondo class="sfondo" width="1600" height="900" aria-hidden="true"></canvas>
        <canvas #canvas width="1600" height="900" aria-label="Mappa della caccia"></canvas>
        @if (!mappaPronta()) {
          <div class="caricamento" role="status" aria-live="polite">
            <span class="caricamento-timbro" aria-hidden="true"></span>
            <b>PREPARO LA CACCIA AL TESORO</b>
            <span>IN ATTESA DELLE SQUADRE</span>
          </div>
        }
        @if (fase() === 'LOBBY') {
          <div class="velo"><b>IN ATTESA DELLE SQUADRE</b></div>
        }
        @if (fase() === 'INTRO') {
          <div class="velo intro">
            <h2 class="intro-paese">{{ mappa()?.manifest?.name ?? 'IL PAESE' }}</h2>
            <p class="intro-titolo">CACCIA AL TESORO</p>
            <p class="intro-nota">IL PRESENTATORE SPIEGA LE REGOLE</p>
            @if (secondi() > 3) {
              <span class="intro-attesa">SI PARTE TRA {{ secondi() }} SECONDI</span>
            } @else if (secondi() > 0) {
              <b class="intro-countdown" aria-label="Partenza tra {{ secondi() }} secondi">{{ secondi() }}</b>
            }
          </div>
        }
        @if (fase() === 'FINE') {
          <div class="velo"><b>FINE</b><span>CLASSIFICA FINALE</span></div>
        }

        <aside class="classifica" [class.doppia]="dueColonne()">
          <h2>CLASSIFICA</h2>
          <div class="righe">
            @for (row of classifica(); track row.name; let i = $index) {
              <div class="riga" [class.mia]="false">
                <span class="posizione">{{ i + 1 }}</span>
                <span class="pallino" [style.background]="colore(i)"></span>
                <b class="nome">{{ row.name }}</b>
                <span class="punti">{{ row.points }}</span>
                <span class="tesori">{{ row.treasures }} T</span>
              </div>
            } @empty {
              <p class="vuoto">Nessuna squadra in gioco.</p>
            }
          </div>
        </aside>

        <aside class="cronaca">
          <h2>CRONACA</h2>
          @for (riga of cronaca(); track riga.id) {
            <p><span class="ora">{{ riga.ora }}</span><b class="testo">{{ riga.testo }}</b></p>
          } @empty {
            <p class="vuoto">Ancora niente da raccontare.</p>
          }
        </aside>
      </section>

      <footer class="piede">
        <span>{{ mappa()?.manifest?.attribution ?? '© OpenStreetMap contributors' }}</span>
        <span>{{ trovati().length }} X · {{ rimasti() }} TESORI ANCORA NASCOSTI</span>
      </footer>
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: var(--bg-0); color: var(--paper); }
    /* Dentro la demo la scena occupa lo stage della battuta, non il viewport. */
    :host(.demo-caccia) { min-height: 0; height: 100%; }
    .caccia-tv.demo { height: 100%; min-height: 0; padding: 8px; gap: 6px; overflow: hidden; }
    .caccia-tv.demo h1 { font-size: clamp(1.3rem, 2.4vw, 1.9rem); }
    .caccia-tv.demo .palco { min-height: 0; }
    .caccia-tv.demo .classifica { width: min(260px, 26vw); padding: 8px; }
    .caccia-tv.demo .cronaca { width: min(240px, 26vw); padding: 6px 8px; }
    .caccia-tv { min-height: 100vh; display: flex; flex-direction: column; padding: 18px; gap: 14px; }
    /* Dentro il bonus la mappa occupa la scena della TV, senza margini esterni. */
    .caccia-tv.embedded { min-height: 100vh; height: 100vh; padding: 10px; gap: 8px; overflow: hidden; }
    /* La badge di connessione occupa la colonna alta a destra: la testata
       embedded le lascia spazio, così i dati non finiscono sotto. */
    .caccia-tv.embedded .testata { padding-right: calc(168px + 24px); }
    .testata { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    .occhiello { margin: 0 0 4px; font-family: var(--font-mono); font-size: .7rem; letter-spacing: .22em; color: var(--mustard); }
    h1 { margin: 0; font-family: var(--font-display); font-size: clamp(2.2rem, 5vw, 4.6rem); line-height: .92; text-transform: uppercase; }
    .hud { display: flex; align-items: stretch; gap: 8px; flex-wrap: wrap; }
    .dato { display: flex; flex-direction: column; gap: 2px; min-width: 92px; padding: 8px 10px; background: var(--paper); color: var(--coal); border: 3px solid var(--coal); box-shadow: 5px 5px 0 var(--tomato); }
    .dato em { font-family: var(--font-mono); font-size: .56rem; letter-spacing: .16em; font-style: normal; opacity: .65; }
    .dato b { font-family: var(--font-mono); font-size: 1rem; font-variant-numeric: tabular-nums; }
    .interruttore { padding: 8px 12px; background: var(--acid); color: var(--coal); border: 3px solid var(--coal); box-shadow: 5px 5px 0 var(--coal); font-family: var(--font-mono); font-size: .72rem; font-weight: 700; cursor: pointer; }
    .errore { margin: 0; padding: 10px 12px; background: var(--tomato); color: var(--paper-hi); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: .8rem; }
    .palco { position: relative; flex: 1; min-height: 62vh; background: var(--paper-2); border: 4px solid var(--coal); box-shadow: 14px 14px 0 var(--coal); overflow: hidden; }
    .palco > canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: contain; }
    .palco > canvas.sfondo { pointer-events: none; }
    .velo { position: absolute; inset: 0; z-index: 6; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; background: color-mix(in srgb, var(--coal) 82%, transparent); color: var(--paper); text-align: center; padding: 24px; }
    .velo b { font-family: var(--font-display); font-size: clamp(3rem, 12vw, 9rem); line-height: .9; text-transform: uppercase; }
    .velo span { font-family: var(--font-mono); font-size: .9rem; letter-spacing: .18em; }
    .caricamento { position: absolute; inset: 0; z-index: 7; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; background-color: var(--paper); background-image: radial-gradient(color-mix(in srgb, var(--coal) 10%, transparent) 1px, transparent 1px); background-size: 14px 14px; color: var(--coal); text-align: center; }
    .caricamento b { font-family: var(--font-display); font-size: clamp(2rem, 6vw, 4rem); line-height: .92; text-transform: uppercase; }
    .caricamento span:last-child { font-family: var(--font-mono); font-size: .78rem; letter-spacing: .18em; }
    .caricamento-timbro { width: 46px; height: 46px; border: 5px solid var(--coal); border-top-color: var(--tomato); animation: caricamento-giro .9s steps(8) infinite; }
    @keyframes caricamento-giro { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .caricamento-timbro { animation: none; } }
    .intro .intro-paese { margin: 0; font-family: var(--font-display); font-size: clamp(3.4rem, 13vw, 10rem); line-height: .86; text-transform: uppercase; }
    .intro .intro-titolo { margin: 0; padding: 4px 12px; background: var(--acid); color: var(--coal); border: 3px solid var(--coal); box-shadow: 6px 6px 0 var(--tomato); font-family: var(--font-mono); font-size: clamp(.8rem, 1.5vw, 1.2rem); font-weight: 800; letter-spacing: .22em; }
    .intro .intro-nota { margin: 6px 0 0; font-family: var(--font-mono); font-size: .72rem; letter-spacing: .14em; color: color-mix(in srgb, var(--paper) 72%, transparent); }
    .intro .intro-attesa { margin-top: 8px; font-family: var(--font-mono); font-size: .8rem; letter-spacing: .16em; color: var(--mustard); }
    .intro .intro-countdown { font-family: var(--font-display); font-size: clamp(5rem, 20vw, 14rem); line-height: .8; color: var(--acid); }
    .classifica { position: absolute; top: 14px; right: 14px; width: min(340px, 34vw); padding: 12px; background: var(--paper-hi); color: var(--coal); border: 3px solid var(--coal); box-shadow: 7px 7px 0 var(--tomato); }
    .classifica.doppia { width: min(660px, 55vw); }
    .classifica h2 { margin: 0 0 8px; font-family: var(--font-display); font-size: 1.5rem; text-transform: uppercase; }
    .classifica.doppia .righe { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: repeat(10, auto); grid-auto-flow: column; column-gap: 16px; }
    .riga { display: grid; grid-template-columns: 24px 16px 1fr auto auto; align-items: center; gap: 7px; padding: 5px 0; border-top: 2px solid color-mix(in srgb, var(--coal) 22%, transparent); font-family: var(--font-mono); font-size: .78rem; }
    .posizione { font-weight: 800; opacity: .65; }
    .pallino { width: 12px; height: 12px; border: 2px solid var(--coal); border-radius: 50%; }
    .nome { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .punti { font-weight: 800; }
    .tesori { padding: 1px 4px; background: var(--mustard); border: 1px solid var(--coal); font-size: .62rem; }
    .vuoto { margin: 0; font-size: .8rem; }
    .cronaca { position: absolute; left: 14px; bottom: 14px; width: min(360px, 38vw); padding: 10px 12px; background: var(--paper-hi); color: var(--coal); border: 3px solid var(--coal); box-shadow: 7px 7px 0 var(--cobalt); }
    .cronaca h2 { margin: 0 0 6px; font-family: var(--font-display); font-size: 1.1rem; text-transform: uppercase; }
    .cronaca p { display: grid; grid-template-columns: 42px 1fr; align-items: baseline; gap: 7px; margin: 0; padding: 4px 0; border-top: 2px solid color-mix(in srgb, var(--coal) 18%, transparent); font-family: var(--font-mono); font-size: .68rem; }
    .cronaca .ora { font-size: .58rem; opacity: .55; font-variant-numeric: tabular-nums; }
    .cronaca .testo { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cronaca .vuoto { display: block; border-top: 0; font-size: .76rem; }
    .piede { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 2px; font-family: var(--font-mono); font-size: .64rem; letter-spacing: .1em; color: color-mix(in srgb, var(--paper) 62%, transparent); flex-wrap: wrap; }
    @media (max-width: 900px) {
      .classifica, .classifica.doppia, .cronaca { position: static; width: auto; margin: 10px; }
      .palco { display: flex; flex-direction: column; min-height: 46vh; }
    }
    @media (max-height: 780px) {
      .caccia-tv { height: 100vh; min-height: 0; padding: 10px; gap: 8px; overflow: hidden; }
      h1 { font-size: clamp(1.8rem, 4vw, 3.2rem); }
      .palco { flex: 1 1 0; min-height: 0; }
      .cronaca { max-height: 32vh; overflow: auto; }
      /* Non scendere a .58rem: Space Mono a 9,28 px perde i tratti bassi e il piede sembra tagliato. */
      .piede { flex: none; }
    }
  `],
})
export class CacciaTvComponent implements OnInit, AfterViewInit, OnDestroy {
  /** Partita decisa dal chiamante: dentro il bonus è quella della serata. */
  @Input() gameIdOverride: number | null = null;
  /**
   * Modalità bonus: la TV della serata ha già la sessione di regia, quindi
   * niente secondo abbinamento, niente scrittura della classifica generale
   * (sovrascriverebbe i punti dei round) e chiusura segnalata al bonus.
   */
  @Input() embedded = false;
  /** Pausa globale della TV: ferma e riprende la caccia sul server. */
  @Input() set paused(value: boolean) {
    if (!this.embedded || value === this.pausaVista) return;
    this.pausaVista = value;
    this.pausaCaccia(value);
  }
  get paused(): boolean {
    return this.pausaVista;
  }
  /**
   * Demo: stato finto, nessuna partita. La scena disegna la mappa vera (avatar,
   * X e monete) con il payload di prova e non apre rete né WebSocket.
   */
  @Input() demo: CacciaPublicState | null = null;
  /** La caccia è finita: la TV chiude il bonus. */
  @Output() finished = new EventEmitter<void>();
  /** Punti per squadra alla fine: il bonus li mette in classifica una volta. */
  @Output() points = new EventEmitter<Array<{ playerName: string; score: number }>>();

  private pausaVista = false;
  private chiusuraEmessa = false;
  private clock?: ReturnType<typeof setInterval>;
  /** Istante server in cui il tempo della caccia arriva a zero. */
  private fineAt = 0;

      readonly mappa = signal<CacciaMap | null>(null);
    /** La mappa è disegnata solo quando il PNG è decodificato: prima niente schermo nero. */
    readonly mappaPronta = signal(false);
  readonly fase = signal<'LOBBY' | 'INTRO' | 'PLAY' | 'PAUSA' | 'FINE'>('LOBBY');
  readonly secondi = signal(0);
  readonly giocatori = signal<CacciaPlayerState[]>([]);
  readonly trovati = signal<CacciaFound[]>([]);
  readonly tesoriVisibili = signal<CacciaVisibleTreasure[]>([]);
  readonly cronaca = signal<CronacaRow[]>([]);
  readonly rimasti = signal(0);
  readonly totale = signal(0);
  readonly puntiVisibili = signal(true);
  readonly tema = signal(CACCIA_TEMA_DEFAULT);
  readonly errore = signal<string | null>(null);
  readonly classifica = computed(() => [...this.giocatori()]
    .sort((a, b) => b.points - a.points || b.treasures - a.treasures));
  /** Oltre dieci squadre la classifica usa due colonne, dieci righe per lato. */
  readonly dueColonne = computed(() => this.classifica().length > 10);

  private readonly api = inject(CacciaApiService);
  private readonly audio = inject(CacciaAudioCues);
  private readonly bed = inject(AudioService);
  private readonly reliability = inject(ReliabilityService);
  private readonly ws = inject(WebSocketService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly sfondoRef = viewChild.required<ElementRef<HTMLCanvasElement>>('sfondo');
  private canvas: CanvasRenderingContext2D | null = null;
  /** Fondo statico (carta, mappa, bordo): si disegna una volta, non a ogni frame. */
  private fondo: CanvasRenderingContext2D | null = null;
  private image: HTMLImageElement | null = null;
  private frame = 0;
  private gameId = 1;
  private readonly scoreSalvati = new Set<number>();
  /** Ritentativi del salvataggio classifica: coprono un salto di rete breve. */
  private static readonly CLASSIFICA_TENTATIVI = 5;
  private cronacaSeq = 0;
  private cronacaInizializzata = false;
  private chiusuraTimer?: ReturnType<typeof setTimeout>;
  private readonly colori = ['#ff4d2e', '#2f5bff', '#8be3c4', '#f2b632', '#d9ff43'];
  private readonly paper = '#f1e4c9';
  private readonly coal = '#15150f';

  constructor() {
    // Sottofondo della caccia: parte con INTRO/PLAY/PAUSA, torna alla lobby
    // appena la partita finisce o si esce dalla schermata.
    effect(() => {
      const fase = this.fase();
      const inCaccia = fase === 'INTRO' || fase === 'PLAY' || fase === 'PAUSA';
      this.bed.setBedLoop(inCaccia ? 'gioco-caccia' : 'lobby');
    });
  }

  readonly faseLabel = computed(() => ({
    LOBBY: 'LOBBY', INTRO: 'INTRO', PLAY: 'IN CORSO', PAUSA: 'PAUSA', FINE: 'FINITA',
  } as const)[this.fase()]);

  readonly tempoLabel = computed(() => {
    const secondi = Math.max(0, this.secondi());
    return `${Math.floor(secondi / 60)}:${String(secondi % 60).padStart(2, '0')}`;
  });

  /** Nella demo il componente sta in uno stage, non a tutto schermo. */
  @HostBinding('class.demo-caccia') get inDemo(): boolean {
    return this.demo !== null;
  }

  ngOnInit(): void {
    // Il server manda lo stato durante l'intro e i tick solo negli ultimi
    // dieci secondi: la TV deve far scorrere il tempo da sola.
    this.clock = setInterval(() => this.tickTempo(), 500);
    if (this.demo) {
      this.gameId = Number(this.demo.gameId) || 1;
      this.applica(this.demo);
      return;
    }
    const params = new URLSearchParams(window.location.search);
    this.gameId = Number(this.gameIdOverride)
      || Number(params.get('game'))
      || Number(localStorage.getItem('activeGameId'))
      || 1;
    this.ws.connectedAt$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => void this.ricarica());
    this.ws.cacciaPublic$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      this.audio.handle(event);
      this.applica(event);
    });
    void this.avvia();
  }

  ngAfterViewInit(): void {
    const canvas = this.canvasRef().nativeElement;
    // Sopra il fondo statico il canvas degli omini è trasparente: ogni frame
    // pulisce solo il proprio strato e ridisegna i segnaposti.
    this.canvas = canvas.getContext('2d', { alpha: true });
    this.fondo = this.sfondoRef().nativeElement.getContext('2d', { alpha: false });
    this.frame = requestAnimationFrame(this.disegna);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    if (this.clock) clearInterval(this.clock);
    if (this.chiusuraTimer) clearTimeout(this.chiusuraTimer);
    this.bed.setBedLoop('lobby');
  }

  colore(index: number): string {
    return this.colori[index % this.colori.length];
  }

  /** Chiamato dai test e dagli eventi: non calcola punti, applica il server. */
  applica(state: any): void {
    if (!state || Number(state.gameId) !== this.gameId) return;
    if (state.players && state.found) {
      this.sincronizzaTempo(state);
      this.giocatori.set(state.players as CacciaPlayerState[]);
      this.trovati.set(state.found as CacciaFound[]);
      this.tesoriVisibili.set((state.visibleTreasures as CacciaVisibleTreasure[]) ?? []);
      // Un tesoro che arriva già dentro lo snapshot non passa dall'evento: con
      // un WebSocket lento la classifica del server resterebbe indietro per
      // sempre. Il salvataggio è un'istantanea, quindi si fa anche da qui.
      this.salvaTesoriDelloSnapshot(state.found as CacciaFound[]);
      // Lo snapshot arriva di continuo: la cronaca si semina una volta sola,
      // altrimenti ogni aggiornamento cancellerebbe fasi, X ed eventi live.
      if (!this.cronacaInizializzata) {
        this.cronacaInizializzata = true;
        // Se un evento è già arrivato prima del primo snapshot, non lo si
        // cancella: lo snapshot semina la cronaca solo se è ancora vuota.
        if (this.cronaca().length === 0) {
          this.cronaca.set([...(state.found as CacciaFound[])]
            .sort((a, b) => b.foundAt - a.foundAt)
            .slice(0, 5)
            .map((found) => this.rigaCronaca(`${found.name} · tesoro ${found.value}`, found.foundAt)));
        }
      }
      this.rimasti.set(Number(state.remaining) || 0);
      this.totale.set((state.found as CacciaFound[]).length + (Number(state.remaining) || 0));
      this.tema.set(temaPersonaggio(state.theme));
      this.caricaMappa(state.map?.slug);
      this.segnalaFine(state.phase);
      return;
    }
    switch (state.kind) {
      case 'PHASE':
        this.sincronizzaTempo(state);
        this.segnalaFine(state.phase);
        this.racconta({
          LOBBY: 'Lobby riaperta',
          INTRO: 'La caccia sta per cominciare',
          PLAY: 'Via!',
          PAUSA: 'Pausa',
          FINE: 'Caccia finita',
        }[state.phase as 'LOBBY' | 'INTRO' | 'PLAY' | 'PAUSA' | 'FINE']);
        break;
      case 'TICK':
        this.sincronizzaTempo({ phase: this.fase(), secondsLeft: state.secondsLeft, at: state.at });
        break;
      case 'TREASURE_FOUND':
        this.tesoro(state);
        break;
      case 'X':
        this.x(state);
        break;
      default:
        break;
    }
  }

  /**
   * Dentro il bonus la fine la decide il server: si emettono una volta sola i
   * punti di tutte le squadre e si chiude lo stage. Fuori dal bonus la schermata
   * resta sulla classifica finale.
   */
  private segnalaFine(fase: string): void {
    if (!this.embedded || this.chiusuraEmessa || fase !== 'FINE') return;
    // Prima che la regia apra la caccia, lo stato del server è un segnaposto
    // «FINE» senza squadre: non è una partita conclusa. Chiuderlo qui spegneva
    // la scena appena montata e il bonus CACCIA non partiva mai dal TEST LOCALE.
    if (this.giocatori().length === 0 && this.trovati().length === 0) return;
    this.chiusuraEmessa = true;
    const punti = this.classifica().map((row) => ({
      playerName: row.name,
      score: Number(row.points) || 0,
    }));
    // La classifica finale resta a schermo come il reveal degli altri bonus:
    // la chiusura arriva dopo qualche secondo, non nello stesso frame della FINE.
    this.chiusuraTimer = setTimeout(() => {
      this.points.emit(punti);
      this.finished.emit();
    }, 6000);
  }

  /** Pausa e ripresa sono fasi del server: la TV non le simula. */
  private pausaCaccia(value: boolean): void {
    const gameId = this.gameId;
    if (!gameId) return;
    const fase = this.fase();
    if (value) {
      if (fase !== 'PLAY' && fase !== 'INTRO') return;
      this.api.pause(gameId).subscribe({ next: () => undefined, error: () => undefined });
      return;
    }
    if (fase === 'PAUSA') {
      this.api.resume(gameId).subscribe({ next: () => undefined, error: () => undefined });
    }
  }

  /** Allinea il contatore e ricava la scadenza dall'orologio del server. */
  private sincronizzaTempo(state: any): void {
    if (state?.phase) this.fase.set(state.phase);
    const secondi = Number(state?.secondsLeft);
    if (Number.isFinite(secondi)) this.secondi.set(Math.max(0, Math.round(secondi)));
    if (state?.phase === 'PLAY') {
      const serverAt = Number(state?.serverAt ?? state?.at);
      const base = Number.isFinite(serverAt) && serverAt > 0 ? serverAt : Date.now();
      this.fineAt = base + Math.max(0, Number.isFinite(secondi) ? secondi : 0) * 1000;
    } else {
      this.fineAt = 0;
    }
  }

  private tickTempo(): void {
    if (this.fase() !== 'PLAY' || this.fineAt <= 0) return;
    const secondi = Math.max(0, Math.ceil((this.fineAt - Date.now()) / 1000));
    if (secondi !== this.secondi()) this.secondi.set(secondi);
  }

  private async avvia(): Promise<void> {
    try {
      // Nel bonus la sessione è quella della TV che ospita lo stage: se
      // l'abbinamento non c'è, la mappa arriva lo stesso dallo stato REST.
      const paired = await this.reliability.start(this.gameId, 'TV', '');
      if (!paired && !this.embedded) {
        this.errore.set('Regia non abbinata: apri la TV e inserisci il codice.');
        return;
      }
      this.ws.subscribeToCaccia(this.gameId);
      await this.ricarica();
    } catch (error) {
      this.errore.set(`Caccia non raggiungibile: ${messaggio(error)}`);
    }
  }

  private async ricarica(): Promise<void> {
    try {
      const state = await new Promise<CacciaPublicState>((resolve, reject) => {
        this.api.state(this.gameId).subscribe({ next: (value) => resolve(value as CacciaPublicState), error: reject });
      });
      this.applica(state);
      // Ripresa a sala ferma: la pausa globale vale anche per la mappa.
      if (this.embedded && this.pausaVista) this.pausaCaccia(true);
    } catch (error) {
      // Il gioco potrebbe non essere ancora avviato: resta la lobby.
      this.errore.set(`Stato non disponibile: ${messaggio(error)}`);
    }
  }

  private caricaMappa(slug?: string): void {
    if (!slug) return;
    if (this.mappa()?.slug === slug) return;
    this.mappaPronta.set(false);
    void CacciaMap.load(slug, CACCIA_BASE).then((map) => {
      this.mappa.set(map);
      const image = new Image();
      image.decoding = 'async';
      image.addEventListener('load', () => {
        this.image = image;
        this.mappaPronta.set(true);
        this.sfondoChiave = '';
        // D2: la mappa riscalata si prepara qui, fuori dal primo frame della TV.
        this.scaldaBase();
      });
      image.addEventListener('error', () => this.errore.set('Immagine della mappa non disponibile.'));
      image.src = mapImageUrl(map, CACCIA_BASE);
    }).catch((error) => this.errore.set(`Mappa non disponibile: ${messaggio(error)}`));
  }

  /** Classifica lato server anche per i tesori visti solo nello snapshot. */
  private salvaTesoriDelloSnapshot(found: CacciaFound[]): void {
    // Nel bonus la classifica generale è della serata: il salvataggio del
    // tabellone Caccia la sostituirebbe con i soli tavoli della mappa.
    if (this.embedded) return;
    for (const tesoro of found) {
      const id = Number(tesoro.id);
      if (!Number.isFinite(id) || this.scoreSalvati.has(id)) continue;
      this.scoreSalvati.add(id);
      this.salvaClassifica(id);
    }
  }

  private tesoro(event: any): void {
    const id = Number(event.treasureId);
    if (!Number.isFinite(id) || this.trovati().some((found) => found.id === id)) return;
    const found: CacciaFound = {
      id, name: String(event.name ?? ''), x: Number(event.x), y: Number(event.y),
      value: Number(event.value) || 0, foundAt: Date.now(),
    };
    this.trovati.update((rows) => [...rows, found]);
    this.tesoriVisibili.update((rows) => rows.filter((treasure) => treasure.id !== id));
    this.ultimoTesoro.set(found.name, performance.now());
    this.giocatori.update((rows) => rows.map((player) => player.name === found.name
      ? { ...player, points: player.points + (Number(event.points) || 0), treasures: Number(event.treasures) || player.treasures + 1 }
      : player));
    this.rimasti.set(Math.max(0, Number(event.remaining) || this.rimasti() - 1));
    const punti = Number(event.points) || 0;
    this.racconta(`${found.name} · tesoro ${found.value}${punti ? ` · +${punti}` : ''}`);
    if (!this.scoreSalvati.has(id)) {
      this.scoreSalvati.add(id);
      // I punti non si ricompongono qui: il server salva la classifica.
      this.salvaClassifica(id);
    }
  }

  /**
   * Salvataggio della classifica lato server, con ritentativi.
   *
   * <p>Un solo POST senza ritentativi perdeva i punti: sotto carico la richiesta
   * può cadere (connessione rifiutata o interrotta) e l'id del tesoro restava
   * segnato come salvato, quindi nessun evento successivo riprovava e il
   * tabellone del server restava indietro. Il salvataggio è un'istantanea, per
   * cui ripeterlo non somma due volte.</p>
   */
  private salvaClassifica(id: number, tentativo = 0): void {
    if (this.embedded) return;
    this.api.saveScoreboard(this.gameId).subscribe({
      next: () => undefined,
      error: () => {
        if (tentativo >= CacciaTvComponent.CLASSIFICA_TENTATIVI) {
          // Ritentativi esauriti: si libera l'id, così il prossimo tesoro
          // risalva comunque la classifica intera.
          this.scoreSalvati.delete(id);
          return;
        }
        setTimeout(() => this.salvaClassifica(id, tentativo + 1), 500 * (tentativo + 1));
      },
    });
  }

  private x(event: any): void {
    const id = Number(event.treasureId);
    if (!Number.isFinite(id) || this.trovati().some((found) => found.id === id)) return;
    this.trovati.update((rows) => [...rows, {
      id, name: String(event.name ?? ''), x: Number(event.x), y: Number(event.y),
      value: Number(event.value) || 0, foundAt: Date.now(),
    }]);
    this.racconta(`X · tesoro ${Number(event.value) || 0}`);
  }

  private racconta(testo: string, at = Date.now()): void {
    this.cronaca.update((rows) => [this.rigaCronaca(testo, at), ...rows].slice(0, 5));
  }

  private rigaCronaca(testo: string, at: number): CronacaRow {
    return {
      id: ++this.cronacaSeq,
      ora: new Date(at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
      testo,
    };
  }

  /** Chiave del fondo già composto: carta, mappa riscalata e bordo cambiano poco. */
  private sfondoChiave = '';
  /** Firma numerica dell'ultima scena: se non cambia nulla non si ridisegna. */
  private ultimoDisegno = 0;
  private ultimoMap = '';
  private ultimoTema = '';
  private ultimoPronto = false;
  private ultimiTesori = -1;
  private ultimiVisibili = -1;

  /**
   * C-7 — targhette in cache: un canvas per squadra, ridisegnato solo quando
   * cambiano nome, colore o corona. Prima erano venti testi con bordo
   * ridisegnati a ogni frame, ed erano proprio loro a sfondare i 50 ms.
   */
  private readonly targhette = new Map<string, HTMLCanvasElement>();
  /**
   * D2 — il segnaposto intero in cache: ombra, anello, personaggio e targhetta
   * in un solo canvas per squadra. Prima ogni frame faceva due archi, un'ellisse
   * e due drawImage per ognuno dei venti omini; a CPU 4× bastava un frame sfortunato
   * per superare i 50 ms. Il passo del personaggio è fermo (0), quindi il disegno
   * è statico e si può cuocere.
   */
  private readonly segnaposti = new Map<string, HTMLCanvasElement>();
  /**
   * D2 — rettangoli disegnati l'ultimo frame: si puliscono uno per uno, non
   * tutto lo schermo. Il fondo trasparente sotto mostra la mappa vera.
   */
  private readonly puntini: Array<{ x: number; y: number; lato: number }> = [];
  /** Anelli dell'impulso, separati: durante l'impulso i puntini restano fermi. */
  private readonly anelli: Array<{ nome: string; x: number; y: number; lato: number }> = [];
  /** Mappa riscalata (carta, immagine, bordo): una per slug, non una per tesoro. */
  private base: HTMLCanvasElement | null = null;
  private baseChiave = '';
  /** X già sul fondo: un tesoro nuovo aggiunge la sua, non ribatte il quadro. */
  private readonly trovatiDisegnati = new Set<number>();
  /** Ultimo tesoro per squadra: decide l'impulso attorno all'omino. */
  private readonly ultimoTesoro = new Map<string, number>();

  private targhetta(nome: string, colore: string, capo: boolean): HTMLCanvasElement {
    const chiave = `${nome}|${colore}|${capo ? 'capo' : ''}`;
    const cached = this.targhette.get(chiave);
    if (cached) return cached;

    const misura = document.createElement('canvas').getContext('2d');
    const font = '700 15px "Space Mono", monospace';
    let larghezza = 60;
    if (misura) {
      misura.font = font;
      larghezza = Math.ceil(misura.measureText(nome).width);
    }
    const altezza = 22;
    const canvas = document.createElement('canvas');
    canvas.width = larghezza + 20;
    canvas.height = altezza + 8;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.font = font;
    ctx.textBaseline = 'middle';
    // Ombra piena, bordo in inchiostro, barra del colore squadra a sinistra.
    ctx.fillStyle = 'rgba(21, 21, 15, 0.28)';
    ctx.fillRect(4, 4, larghezza + 14, altezza);
    ctx.fillStyle = '#fff8e8';
    ctx.fillRect(0, 0, larghezza + 14, altezza);
    ctx.strokeStyle = '#15150f';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, larghezza + 12, altezza - 2);
    ctx.fillStyle = colore;
    ctx.fillRect(3, 3, 5, altezza - 6);
    ctx.fillStyle = '#15150f';
    ctx.fillText(nome, 12, altezza / 2 + 1);
    if (capo) {
      // Corona della squadra in testa: forma piena, niente emoji.
      ctx.fillStyle = '#ffc53d';
      ctx.beginPath();
      ctx.moveTo(larghezza - 12, 4);
      ctx.lineTo(larghezza - 6, 8);
      ctx.lineTo(larghezza, 4);
      ctx.lineTo(larghezza, 12);
      ctx.lineTo(larghezza - 12, 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#15150f';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    this.targhette.set(chiave, canvas);
    return canvas;
  }

  /** Segnaposto composto in cache: un solo drawImage per omino a ogni frame. */
  private segnaposto(
    player: CacciaPlayerState,
    colore: string,
    capo: boolean,
    mapSlug: string,
    tema: string,
    placca: HTMLCanvasElement,
  ): HTMLCanvasElement {
    const chiave = `${player.name}|${colore}|${capo ? 'capo' : ''}|${player.character ?? ''}`
      + `|${player.direction ?? ''}|${mapSlug}|${tema}`;
    const cached = this.segnaposti.get(chiave);
    if (cached) return cached;

    // FF-14: un puntino di 10 px sul canvas (8 px a 1280×720), niente altro.
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      this.disegnaSegnaposto(ctx, 8, 8, player, colore, capo, mapSlug, tema, placca);
    }
    this.segnaposti.set(chiave, canvas);
    return canvas;
  }

  /**
   * Ombra, anello, personaggio e targhetta con i piedi in (x, y): lo stesso
   * disegno sia nel canvas in cache sia a schermo finché il foglio non è pronto.
   */
  /** Forzieri di prova: carta e inchiostro, ombra piena, valore leggibile. */
  private disegnaTesori(ctx: CanvasRenderingContext2D, left: number, top: number, scala: number): void {
    for (const tesoro of this.tesoriVisibili()) {
      const x = Math.round(left + tesoro.x * scala);
      const y = Math.round(top + tesoro.y * scala);
      const w = 24;
      const h = 17;
      const bx = x - w / 2;
      const by = y - h / 2;
      ctx.fillStyle = this.coal;
      ctx.fillRect(bx + 4, by + 4, w, h);
      ctx.fillRect(bx, by, w, h);
      ctx.fillStyle = '#2f5bff';
      ctx.fillRect(bx + 2, by + 2, w - 4, h - 4);
      ctx.fillStyle = '#ffc53d';
      ctx.fillRect(bx + 2, by + 2, w - 4, 7);
      ctx.fillStyle = this.coal;
      ctx.fillRect(bx + 2, by + 9, w - 4, 2);
      ctx.fillStyle = '#d9ff43';
      ctx.fillRect(x - 2, y - 1, 4, 5);
      const testo = `${tesoro.value}`;
      ctx.font = '700 12px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lw = Math.ceil(ctx.measureText(testo).width) + 8;
      const lx = x - lw / 2;
      const ly = by - 18;
      ctx.fillStyle = this.paper;
      ctx.fillRect(lx, ly, lw, 13);
      ctx.strokeStyle = this.coal;
      ctx.lineWidth = 2;
      ctx.strokeRect(lx + 1, ly + 1, lw - 2, 11);
      ctx.fillStyle = this.coal;
      ctx.fillText(testo, x, ly + 7);
    }
    ctx.textBaseline = 'alphabetic';
  }

  /**
   * C-7: la X è bianca col bordo e l'ombra del colore della squadra, e mostra i
   * punti accanto. Sta sul fondo statico: una X non si muove più, una volta
   * trovata, e ridisegnarla a ogni frame era parte del costo di D2.
   */
  private disegnaTrovati(
    ctx: CanvasRenderingContext2D,
    left: number,
    top: number,
    scala: number,
  ): void {
    const giocatori = this.giocatori();
    ctx.textAlign = 'center';
    ctx.font = '700 15px "Space Mono", monospace';
    const ocupati: Array<[number, number, number, number]> = [];
    for (const found of this.trovati()) {
      const x = left + found.x * scala;
      const y = top + found.y * scala;
      const indice = giocatori.findIndex((player) => player.name === found.name);
      const colore = this.colore(indice < 0 ? 0 : indice);
      const braccio = 15;
      const croce = (spessore: number, colore: string, dx = 0, dy = 0): void => {
        ctx.strokeStyle = colore;
        ctx.lineWidth = spessore;
        ctx.beginPath();
        ctx.moveTo(x - braccio + dx, y - braccio + dy);
        ctx.lineTo(x + braccio + dx, y + braccio + dy);
        ctx.moveTo(x + braccio + dx, y - braccio + dy);
        ctx.lineTo(x - braccio + dx, y + braccio + dy);
        ctx.stroke();
      };
      croce(14, 'rgba(21, 21, 15, 0.22)', 3, 3);
      croce(13, colore);
      croce(7, '#fff8e8');
      croce(1.5, this.coal);
      // Etichetta dei punti: fondo carta, testo del colore squadra, e nessuna
      // etichetta sopra un'altra.
      const testo = `+${found.value}`;
      const larghezza = 34;
      const altezza = 20;
      const etichetta: [number, number, number, number] = [
        x + 16, y - 26, x + 16 + larghezza, y - 26 + altezza,
      ];
      const sovrapposta = ocupati.some((altra) => (
        etichetta[0] < altra[2] && altra[0] < etichetta[2]
        && etichetta[1] < altra[3] && altra[1] < etichetta[3]
      ));
      if (sovrapposta) continue;
      ocupati.push(etichetta);
      // Già sul fondo: la X non si muove più, ridisegnarla è lavoro inutile.
      if (this.trovatiDisegnati.has(found.id)) continue;
      this.trovatiDisegnati.add(found.id);
      ctx.fillStyle = '#fff8e8';
      ctx.fillRect(etichetta[0], etichetta[1], larghezza, altezza);
      ctx.strokeStyle = this.coal;
      ctx.lineWidth = 2;
      ctx.strokeRect(etichetta[0], etichetta[1], larghezza, altezza);
      ctx.fillStyle = colore;
      ctx.fillRect(etichetta[0] + 1, etichetta[1] + 1, 4, altezza - 2);
      ctx.fillStyle = this.coal;
      ctx.fillText(testo, etichetta[0] + larghezza / 2 + 3, etichetta[1] + altezza / 2 + 1);
    }
  }

  /** Rettangolo di un puntino da pulire al frame dopo, con un pixel di margine. */
  private segnaPuntino(x: number, y: number, lato: number): void {
    this.puntini.push(this.rettangolo(x, y, lato));
  }

  /** Rettangolo di un anello: porta il nome della squadra, per rimettere il puntino. */
  private segnaAnello(nome: string, x: number, y: number, lato: number): void {
    this.anelli.push({ nome, ...this.rettangolo(x, y, lato) });
  }

  private rettangolo(x: number, y: number, lato: number): { x: number; y: number; lato: number } {
    const meta = lato / 2;
    return {
      x: Math.floor(x - meta) - 1,
      y: Math.floor(y - meta) - 1,
      lato: lato + 2,
    };
  }

  /** Un puntino alla volta: sprite in cache o disegno diretto. Non segna il rect. */
  private disegnaPuntino(
    ctx: CanvasRenderingContext2D,
    player: CacciaPlayerState,
    colore: string,
    capoQui: boolean,
    x: number,
    y: number,
    mapSlug: string,
    tema: string,
  ): void {
    const placca = this.targhetta(player.name, colore, capoQui);
    if (personaggioPronto(mapSlug, tema, player.character)) {
      const segnaposto = this.segnaposto(player, colore, capoQui, mapSlug, tema, placca);
      ctx.drawImage(segnaposto, Math.round(x - 8), Math.round(y - 8));
    } else {
      this.disegnaSegnaposto(ctx, x, y, player, colore, capoQui, mapSlug, tema, placca);
    }
  }

  private disegnaSegnaposto(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    player: CacciaPlayerState,
    colore: string,
    capo: boolean,
    mapSlug: string,
    tema: string,
    placca: HTMLCanvasElement,
  ): void {
    // FF-14: il segnale del giocatore è un puntino col colore della squadra,
    // bordo sottile, senza alone, scia, ombra o personaggio: a 20 squadre la
    // mappa e il rilievo restano leggibili. Il nome sta solo in classifica.
    void player;
    void capo;
    void mapSlug;
    void tema;
    void placca;
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = colore;
    ctx.fill();
    ctx.strokeStyle = this.coal;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  /** Prepara la mappa riscalata appena il canvas e il PNG sono pronti. */
  private scaldaBase(): void {
    const ctx = this.canvas;
    const map = this.mappa();
    if (ctx === null || map === null) return;
    const canvas = ctx.canvas;
    const scala = Math.min(canvas.width / map.widthM, canvas.height / map.heightM);
    const left = (canvas.width - map.widthM * scala) / 2;
    const top = (canvas.height - map.heightM * scala) / 2;
    this.preparaBase(canvas, map, scala, left, top);
  }

  /**
   * D2 — la mappa riscalata si prepara una volta sola per slug: carta, immagine
   * e bordo in un canvas suo. Le X si ricompongono sopra con un blit 1:1, senza
   * ricalare di nuovo il PNG a ogni tesoro.
   */
  private preparaBase(
    canvas: HTMLCanvasElement,
    map: { slug: string; widthM: number; heightM: number },
    scala: number,
    left: number,
    top: number,
  ): boolean {
    const immagine = this.image?.complete && this.image.naturalWidth > 0 ? this.image.src : '';
    const chiave = `${map.slug}|${canvas.width}x${canvas.height}|${immagine}|${scala.toFixed(4)}`;
    if (this.baseChiave === chiave && this.base !== null) return false;
    if (this.base === null) this.base = document.createElement('canvas');
    const base = this.base;
    if (base.width !== canvas.width) base.width = canvas.width;
    if (base.height !== canvas.height) base.height = canvas.height;
    const c = base.getContext('2d');
    if (c === null) return false;
    c.fillStyle = this.paper;
    c.fillRect(0, 0, base.width, base.height);
    if (immagine) c.drawImage(this.image!, left, top, map.widthM * scala, map.heightM * scala);
    c.strokeStyle = this.coal;
    c.lineWidth = 3;
    c.strokeRect(left, top, map.widthM * scala, map.heightM * scala);
    this.baseChiave = chiave;
    return true;
  }

  private preparaSfondo(
    canvas: HTMLCanvasElement,
    map: { slug: string; widthM: number; heightM: number },
    scala: number,
    left: number,
    top: number,
  ): void {
    const c = this.fondo;
    if (c === null) return;
    const baseNuova = this.preparaBase(canvas, map, scala, left, top);
    // D2: i tesori visibili possono sparire, quindi il fondo si ricompone. Le X
    // no: si aggiungono una per volta, senza ribattere 1600×900 a ogni tesoro.
    const chiave = `${this.baseChiave}|${this.firmaVisibili()}`;
    if (baseNuova || this.sfondoChiave !== chiave) {
      c.drawImage(this.base!, 0, 0);
      this.disegnaTesori(c, left, top, scala);
      this.trovatiDisegnati.clear();
      this.sfondoChiave = chiave;
    }
    this.disegnaTrovati(c, left, top, scala);
  }

  /** Firma numerica dei soli tesori visibili: cambia solo con i dati veri. */
  private firmaVisibili(): number {
    let firma = 2166136261;
    for (const tesoro of this.tesoriVisibili()) {
      firma = Math.imul(firma ^ Math.round(tesoro.x * 10), 16777619);
      firma = Math.imul(firma ^ Math.round(tesoro.y * 10), 16777619);
      firma = Math.imul(firma ^ tesoro.value, 16777619);
    }
    return firma;
  }

  private readonly disegna = (): void => {
    this.frame = requestAnimationFrame(this.disegna);
    const ctx = this.canvas;
    const map = this.mappa();
    if (ctx === null || map === null) return;
    const adesso = performance.now();
    const canvas = ctx.canvas;
    const scala = Math.min(canvas.width / map.widthM, canvas.height / map.heightM);
    const left = (canvas.width - map.widthM * scala) / 2;
    const top = (canvas.height - map.heightM * scala) / 2;

    // D2: fra un aggiornamento di posizione e l'altro la scena è identica (il
    // passo degli omini è fermo). Ridisegnarla sessanta volte al secondo tiene
    // occupato il raster e basta: si ridisegna solo quando cambia qualcosa, o
    // finché gira l'impulso del tesoro.
    const giocatori = this.giocatori();
    const tema = this.tema();
    const pronto = this.image !== null && this.image.complete && this.image.naturalWidth > 0;
    const tesori = this.trovati().length;
    const visibili = this.tesoriVisibili().length;
    // Firma numerica, senza stringhe: il controllo gira a ogni frame e una
    // chiave composta con venti nomi faceva abbastanza spazzatura da svegliare
    // il GC (il frame da 150 ms nella corsa piena).
    let firma = 2166136261;
    for (const p of giocatori) {
      firma = Math.imul(firma ^ Math.round(p.x * 10), 16777619);
      firma = Math.imul(firma ^ Math.round(p.y * 10), 16777619);
      firma = Math.imul(firma ^ p.points, 16777619);
      firma = Math.imul(firma ^ (p.direction?.length ?? 0), 16777619);
      firma = Math.imul(firma ^ (p.character === 'donna' ? 1 : 0), 16777619);
    }
    const impulso = giocatori.some((p) => {
      const preso = this.ultimoTesoro.get(p.name) ?? 0;
      return preso > 0 && adesso - preso < 900;
    });
    const scenaCambiata = map.slug !== this.ultimoMap || tema !== this.ultimoTema
      || pronto !== this.ultimoPronto || tesori !== this.ultimiTesori
      || visibili !== this.ultimiVisibili;
    const stratoCambiato = map.slug !== this.ultimoMap || tema !== this.ultimoTema
      || pronto !== this.ultimoPronto;
    // Puntini fermi e gira solo l'impulso: si ridisegna l'anello, non 20 sprite.
    const soloImpulso = !scenaCambiata && firma === this.ultimoDisegno;
    if (!impulso && soloImpulso) return;
    this.ultimoDisegno = firma;
    this.ultimoMap = map.slug;
    this.ultimoTema = tema;
    this.ultimoPronto = pronto;
    this.ultimiTesori = tesori;
    this.ultimiVisibili = visibili;

    // D2: carta, mappa, tesori e X stanno sul canvas statico sotto questo
    // strato. Qui si puliscono solo i rettangoli di puntini e anelli: il
    // clearRect 1600×900 a ogni frame era il costo maggiore a CPU 4×.
    if (!soloImpulso) this.preparaSfondo(canvas, map, scala, left, top);
    const daRipristinare = new Set<string>();
    if (soloImpulso) {
      for (const anello of this.anelli) daRipristinare.add(anello.nome);
    } else if (stratoCambiato) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.puntini.length = 0;
    } else {
      for (const puntino of this.puntini) {
        ctx.clearRect(puntino.x, puntino.y, puntino.lato, puntino.lato);
      }
      this.puntini.length = 0;
    }
    for (const anello of this.anelli) {
      ctx.clearRect(anello.x, anello.y, anello.lato, anello.lato);
    }
    this.anelli.length = 0;

    // C-7: concorrenti leggibili a 3 m. Anello del colore della squadra,
    // ombra, targhetta piena in cache e ventaglio quando si sovrappongono.
    const capo = giocatori.reduce<CacciaPlayerState | null>(
      (best, player) => (best === null || player.points > best.points ? player : best),
      null,
    );
    const posti: Array<{ player: CacciaPlayerState; x: number; y: number; index: number }> = [];
    giocatori.forEach((player, index) => {
      let x = left + player.x * scala;
      let y = top + player.y * scala;
      let tentativo = 0;
      while (
        tentativo < 8
        && posti.some((posto) => Math.hypot(posto.x - x, posto.y - y) < 26)
      ) {
        const angolo = (Math.PI * 2 * tentativo) / 8;
        x += Math.cos(angolo) * 17;
        y += Math.sin(angolo) * 13;
        tentativo += 1;
      }
      posti.push({ player, x, y, index });
    });
    posti.sort((a, b) => a.y - b.y);

    for (const { player, x, y, index } of posti) {
      const colore = this.colore(index);
      // Impulso quando la squadra prende un tesoro: resta dinamico (0,9 s).
      const preso = this.ultimoTesoro.get(player.name) ?? 0;
      const eta = adesso - preso;
      const gira = preso > 0 && eta < 900;
      if (gira) {
        const crescita = 20 + (eta / 900) * 26;
        ctx.globalAlpha = Math.max(0, 1 - eta / 900) * 0.8;
        ctx.strokeStyle = colore;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y - 2, crescita, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        this.segnaAnello(player.name, x, y - 2, 52);
      }
      // D2: ombra, anello, personaggio e targhetta in un solo canvas per
      // squadra. Finché il foglio degli sprite non è decodificato si disegna
      // a schermo, senza congelare la sagoma di ripiego in cache.
      const capoQui = capo !== null && capo.name === player.name && giocatori.length > 1;
      if (soloImpulso) {
        // Puntini fermi: si rimettono solo quelli coperti da un anello appena
        // pulito, più quello dove l'anello gira adesso.
        if (gira || daRipristinare.has(player.name)) {
          this.disegnaPuntino(ctx, player, colore, capoQui, x, y, map.slug, tema);
        }
        continue;
      }
      this.disegnaPuntino(ctx, player, colore, capoQui, x, y, map.slug, tema);
      this.segnaPuntino(x, y, 20);
    }
  };
}

function messaggio(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
