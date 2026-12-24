import {
  AfterViewInit,
  Component,
  Input,
  OnInit,
  OnDestroy,
  signal,
  computed,
  SimpleChanges,
  OnChanges,
  EventEmitter,
  Output,
  inject,
  ElementRef,
  ViewChild,
  ViewChildren,
  QueryList,
  ChangeDetectionStrategy,
  effect,
} from '@angular/core';
import {CommonModule} from '@angular/common';
import { AudioService, seekAudioWhenReady } from '../../../core/services/audio.service';
import { TrackCoverComponent } from '../../../shared/components/track-cover/track-cover.component';
import { trackArtist, trackCoverUrl, trackPreviewUrl, trackTitle } from '../../../shared/models/track-media';
import { campaignParts, workKindLabel } from './music.mode';
import { GAME_TIMINGS } from '../../../shared/models/game-timings';
import { curvaFadeOutDb, fadeOutGainAt } from './music-fade';
import { StorpiaturaGrafo, storpiaturaDaUrl } from './musica-storpiatura';
import {
  DISC_DEGREES_PER_SECOND,
  DISC_STOP_SECONDS,
  discAngleAfter,
  discStopAngle,
  tonearmAngle,
} from './vinyl';
import {
  ONDE_BARRE,
  ONDE_BARRE_TELEFONO,
  ONDE_HZ,
  angoloBarra,
  energiaOnde,
  ondeBarre,
  semeOnde,
} from './onde';

/**
 * Audio del round Musica.
 *
 * Il brano suona per trenta secondi di fila, senza tagli. Nei primi otto
 * secondi è molto storpiato (filtro chiuso, bassi, riverbero, ondeggiamento e
 * saturazione), poi si apre fino a venti e torna pulito entro trenta, senza
 * mai fermare la canzone. La prenotazione è aperta per tutta la durata; se la
 * risposta è sbagliata il
 * brano riprende dal punto in cui era arrivato, non da capo.
 *
 * NF-02: a fine reveal il brano sfuma in 1,8 s con una curva lineare in dB
 * sul gain già presente, poi 1,5 s di respiro (solo letto d'atto) e il brano
 * dopo entra con un fade-in di 0,3 s. Restano il compressore di sicurezza e la
 * copertina sfocata come indizio visivo. La manca successiva è già precaricata.
 */
const STOP_FADE_SECONDS = 0.06;
const FADE_IN_SECONDS = GAME_TIMINGS.MUSIC.fadeInSeconds;
const FADE_OUT_SECONDS = GAME_TIMINGS.MUSIC.fadeOutSeconds;

@Component({
  selector: 'app-song',
  standalone: true,
  imports: [CommonModule, TrackCoverComponent],
  templateUrl: './song.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './song.component.css',
})
export class Song implements OnInit, OnDestroy, OnChanges, AfterViewInit {
  @Input() displayData: any;
  @Input() timer: number = 0;
  /** Il cerchio del timer resta visibile finché si può prenotare. */
  @Input() timerVisible = true;
  /**
   * Demo (T-7): fa girare disco e onde senza audio. Non tocca la riproduzione:
   * serve solo alla scena della demo, che non ha un brano da suonare.
   */
  @Input() set demoPlaying(value: boolean) {
    this.demoAcceso = Boolean(value);
    if (!this.demoAcceso) return;
    this.isPlaying.set(true);
    this.startScene();
  }
  private demoAcceso = false;

  @Output() onConfirmCorrect = new EventEmitter<void>();
  @Output() onConfirmWrong = new EventEmitter<void>();
  /** Riservato alla regia: il mode chiude da solo il round dopo il reveal. */
  @Output() onFullPlaybackEnd = new EventEmitter<void>();

  private audioEngine = inject(AudioService);
  private audio?: HTMLAudioElement;
  private audioContext?: AudioContext;
  private sourceNode?: MediaElementAudioSourceNode;
  private gainNode?: GainNode;
  /** Effetti del brano: delay, saturazione, bassi, filtro e riverbero. */
  private storpiatura?: StorpiaturaGrafo;
  private compressor?: DynamicsCompressorNode;
  /** La storpiatura si spegne con `?storpiatura=0`. */
  private readonly storpiaturaAttiva = typeof window !== 'undefined'
    ? storpiaturaDaUrl(window.location.search)
    : true;
  /** Tempo già ascoltato prima della ripresa o del secondo ascolto. */
  private tempoBase = 0;
  private ultimaChiaveBrano = '';
  private ultimoListen = 1;

  private currentUrl = '';

  audioReady = signal(false);
  isPlaying = signal(false);

  /** Tempi mostrati nel tabellone: uno solo, da `game-timings.ts`. */
  readonly listenSeconds = GAME_TIMINGS.MUSIC.listenSeconds[0];
  readonly revealSeconds = GAME_TIMINGS.MUSIC.revealSeconds;

  constructor() {
    // PP-06: se il brano era partito prima del gesto di sblocco TV, riprova
    // appena AudioService conferma lo sblocco (stesso elemento condiviso).
    effect(() => {
      const unlocked = (this.audioEngine as any).unlocked?.();
      if (!unlocked) return;
      if (this.displayData?.audioPlaying && !this.isPlaying() && this.audio) {
        if (this.faseCorrente() === 'FADE') {
          void this.playFade(
            Number(this.displayData?.audioOffset) || 0,
            Number(this.displayData?.phaseRemainingMs) || FADE_OUT_SECONDS * 1000,
          );
        } else {
          void this.playFrom(Number(this.displayData?.audioOffset) || 0);
        }
      }
    });
  }

  private faseCorrente(): string {
    return String(this.displayData?.phase ?? 'IDLE').toUpperCase();
  }

  /** T-5: il timbro del reveal dice la forma dell'opera (film, serie, cartone). */
  workKindLabel(kind: string | undefined | null): string {
    return workKindLabel(kind);
  }

  /** F-2: la marca dello spot va in grande, il resto del claim resta piccolo. */
  campaignBrand(campaign: string | undefined | null): string {
    return campaignParts(campaign).brand;
  }

  campaignDetail(campaign: string | undefined | null): string {
    return campaignParts(campaign).detail;
  }

  /** Campi normalizzati dal modulo condiviso di Musica, Azzardo e Karaoke. */
  get albumCoverUrl(): string {
    return trackCoverUrl(this.displayData ?? {});
  }

  get coverTitle(): string {
    return trackTitle(this.displayData ?? {});
  }

  get coverArtist(): string {
    return trackArtist(this.displayData ?? {});
  }
  /**
   * La copertina parte sfocata e si schiarisce con l'ascolto: 26 px a inizio
   * manche, 0 px a fine dei 30 s e nel reveal. Il timer della scena è la sola
   * fonte del tempo, quindi non serve un secondo orologio.
   */
  get blurAmount(): number {
    if (this.displayData?.revealed) return 0;
    const left = Math.max(0, Math.min(30, Number(this.timer) || 0));
    // Cinque passi (0, 7, 13, 20, 26) invece di ventisei: ogni cambio di
    // filtro è un raster della copertina e a CPU 4× un passo al secondo
    // costava un frame oltre 50 ms (N-10b e T-2). La copertina resta sfocata
    // all'inizio e si schiarisce a metà ascolto (13 px) e alla fine (0).
    const passi = [0, 7, 13, 20, 26];
    return passi[Math.min(4, Math.max(0, Math.ceil(left / 7.5)))];
  }

  /** T-2: solchi del disco (raggi in un viewBox da 400) e anelli sonori. */
  readonly grooveRadii = [68, 76, 84, 92, 100, 108, 116, 132, 140, 148, 164, 172, 180];
  readonly soundRings = [0, 1, 2, 3, 4];

  /**
   * T-7: barre della corona radiale. A telefono il disco è piccolo e le barre
   * diventano 32; su TV sono 64. Il numero si decide una volta, all'ingresso.
   */
  readonly barreOnde = signal(
    typeof matchMedia === 'function' && matchMedia('(max-width: 720px)').matches
      ? ONDE_BARRE_TELEFONO
      : ONDE_BARRE,
  );
  /** La corona entra al frame dopo il disco (N-10b): vedi `ngAfterViewInit`. */
  readonly coronaPronta = signal(false);
  /** Le barre da disegnare: angolo fisso e ogni quarta in rosso. */
  readonly onde = computed(() => {
    const totale = this.barreOnde();
    return Array.from({ length: totale }, (_, index) => ({
      angolo: angoloBarra(index, totale),
      quarta: index % 4 === 0,
    }));
  });
  /** Chi chiede meno movimento vede le barre ferme a lunghezza media. */
  private readonly ridottoMovimento = typeof matchMedia === 'function'
    && matchMedia('(prefers-reduced-motion: reduce)').matches;

  @ViewChild('disc') private discRef?: ElementRef<HTMLDivElement>;
  @ViewChild('rings') private ringsRef?: ElementRef<SVGSVGElement>;
  @ViewChildren('onda') private ondeRefs?: QueryList<ElementRef<SVGLineElement>>;

  /** Angolo in corso del disco: lo scrive il ciclo, non un'animazione CSS. */
  private discAngle = 0;
  /** Un solo rAF (T-2 + T-7): disco, decelerazione e onde. */
  private scenaFrame?: number;
  private scenaLast = 0;
  /** Ultimo aggiornamento delle barre: 30 Hz, non un frame per schermo. */
  private ondeLast = 0;
  private ondeDipinte = false;
  /** Stop fisico in corso: angolo e istante di partenza. */
  private stopAt: { startedAt: number; startAngle: number } | null = null;
  /** Seme delle onde: stesso brano, stessa forma. */
  private seme = 0;
  /** In uscita non si fa partire lo scratch di fine: il componente sta sparendo. */
  private destroying = false;

  private audioUnlocked = false;
  private listenToken = '';
  /** PP-08: scadenze legate a `AudioContext.currentTime`, non ai timer pagina. */
  private fadeTimer?: { cancelled: boolean; timeout?: ReturnType<typeof setTimeout> };
  private stopTimer?: { cancelled: boolean; timeout?: ReturnType<typeof setTimeout> };

  ngAfterViewInit(): void {
    // La corona esiste anche a brano fermo: barre corte, leggibili.
    this.seme = semeOnde(`${this.displayData?.songTitle ?? ''}|${this.displayData?.artist ?? ''}`);
    // N-10b: le 64 barre sono 64 gruppi più 64 linee, metà dei nodi della
    // scena. Si montano un frame dopo: il primo render resta corto e la
    // corona è comunque al suo posto prima del primo frame utile.
    requestAnimationFrame(() => {
      this.coronaPronta.set(true);
      setTimeout(() => this.paintOnde(this.demoAcceso, performance.now()), 0);
    });
    if (this.demoAcceso) this.startScene();
  }

  ngOnInit() {
    const autoUnlock = async () => {
      await this.unlockAudioContext();
      window.removeEventListener('click', autoUnlock);
      window.removeEventListener('keydown', autoUnlock);
    };

    window.addEventListener('click', autoUnlock);
    window.addEventListener('keydown', autoUnlock);
    // N-10b: senza un brano non serve un AudioContext. Crearlo qui costa un
    // task lungo (contesto, master e riverbero della stanza) e la scena della
    // Musica non ha ancora niente da suonare: si crea al primo brano o al
    // primo gesto, che è anche quello che sblocca l'audio.
    if (trackPreviewUrl(this.displayData ?? {})) {
      setTimeout(() => this.unlockAudioContext(), 100);
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    if (!(changes['displayData'] && this.displayData)) return;
    const previous = changes['displayData'].previousValue;
    const previewUrl = trackPreviewUrl(this.displayData);
    this.aggiornaTempoAscolto(previous);
    if (previewUrl && previewUrl !== trackPreviewUrl(previous)) {
      this.initAudio(previewUrl);
    }

    const nextUrl = String(this.displayData.nextPreviewUrl ?? '');
    if (nextUrl) {
      this.preload(nextUrl);
    }

    const phase = this.faseCorrente();
    // NF-02: il letto d'atto torna solo nel respiro fra i brani; durante il
    // brano (e nel fade) Musica resta in silenzio. Il metodo è opzionale per i
    // test che usano un finto AudioService.
    if (phase === 'BREATH') {
      (this.audioEngine as any).startMusicBreath?.();
    } else {
      (this.audioEngine as any).stopMusicBreath?.();
    }

    // Un taglio (nuova manca, nuovo ascolto, reveal, fade) ricrea il grafo
    // audio solo se il brano cambia; per lo stesso brano il fade prosegue.
    const token = [
      this.displayData.round,
      this.displayData.manche,
      this.displayData.listen,
      this.displayData.phase,
    ].join('-');
    const cambiata = token !== this.listenToken;
    this.listenToken = token;
    const playing = Boolean(this.displayData.audioPlaying);
    const offset = Number(this.displayData.audioOffset) || 0;

    if (phase === 'FADE') {
      if (playing) {
        if (cambiata || !this.isPlaying()) {
          const restanti = Number(this.displayData.phaseRemainingMs) || FADE_OUT_SECONDS * 1000;
          void this.playFade(offset, restanti);
        }
      } else if (this.isPlaying()) {
        // Pausa durante il fade: stop morbido; alla ripresa si riparte dal
        // millisecondo salvato con `playFade`.
        this.stopAudio({ scratch: false });
      }
      return;
    }

    if (phase === 'BREATH') {
      // Silenzio del brano: niente scratch, resta il letto d'atto.
      if (this.isPlaying()) this.stopAudio({ scratch: false });
      return;
    }

    if (cambiata) {
      if (playing) {
        void this.playFrom(offset);
      } else {
        this.stopAudio();
      }
    } else if (playing && !this.isPlaying()) {
      void this.playFrom(offset);
    } else if (!playing && this.isPlaying()) {
      this.stopAudio();
    }
  }

  private async unlockAudioContext() {
    if (this.audioUnlocked) return;
    try {
      this.audioContext ??= this.audioEngine.context();
      if (!this.audioContext) return;
      await this.audioEngine.unlock();
      this.audioUnlocked = true;
    } catch (error) {
      console.warn('⚠️ Unlock failed:', error);
    }
  }

  /** Il grafo si ricrea a ogni previewUrl; l'elemento è quello di AudioService. */
  private initAudio(url: string): void {
    if (!url || (url === this.currentUrl && this.audio)) return;

    this.teardown();
    const element = this.audioEngine.prepareMusic(url);
    if (!element) return;
    element.crossOrigin = 'anonymous';
    element.loop = false;
    element.preload = 'auto';

    this.audio = element;
    this.currentUrl = url;
    // T-7: il seme dell'onda è del brano (titolo e artista), non del round.
    this.seme = semeOnde(`${this.displayData?.songTitle ?? ''}|${this.displayData?.artist ?? ''}`);

    try {
      this.audioContext ??= this.audioEngine.context();
      if (!this.audioContext) return;
      this.buildGraph(this.audioContext);
      this.audioReady.set(true);
    } catch (error) {
      console.error('❌ Init audio error:', error);
    }
  }

  private buildGraph(ctx: AudioContext): void {
    if (!this.audio) return;
    const out = this.audioEngine.output() ?? ctx.destination;
    // PP-06: la stessa sorgente Web Audio per l'elemento condiviso, mai due
    // createMediaElementSource sullo stesso elemento.
    this.sourceNode = this.audioEngine.mediaSource?.(this.audio)
      ?? ctx.createMediaElementSource(this.audio);
    this.gainNode = ctx.createGain();
    this.gainNode.gain.value = 1;
    this.compressor = ctx.createDynamicsCompressor();
    // Il compressore di sicurezza è più deciso del vecchio: il riverbero e il
    // lowshelf della fase forte possono portare un file caldo a fondo scala.
    this.compressor.threshold.value = -24;
    this.compressor.ratio.value = 6;
    this.compressor.knee.value = 8;
    this.compressor.attack.value = 0.005;
    this.compressor.release.value = 0.25;
    // T-7: nessun AnalyserNode sul canale della musica. L'onda è sintetica,
    // quindi l'unico proprietario del canale è il brano. La storpiatura vive
    // nel suo grafo e si spegne con ?storpiatura=0 senza toccare il file.
    this.sourceNode.connect(this.gainNode);
    this.storpiatura = new StorpiaturaGrafo(
      ctx,
      this.gainNode,
      this.compressor,
      this.storpiaturaAttiva,
    );
    this.compressor.connect(out);
  }

  private preload(url: string): void {
    if (!url || url === this.currentUrl) return;
    this.audioEngine.preloadMusic(url);
  }

  /** Riparte sempre da zero (o dall'offset della ripresa TV) con fade in. */
  private async playFrom(offsetSeconds: number): Promise<void> {
    if (!this.audio) return;
    if (!this.audioUnlocked) await this.unlockAudioContext();
    const ctx = this.audioContext;
    if (ctx?.state === 'suspended') await ctx.resume();

    try {
      this.clearFadeTimeout();
      this.clearStopTimer();
      // M-05: la clip parte dal punto scelto per il brano (intro lenta o muta),
      // non sempre da zero. L'offset di ripresa si somma a quel punto.
      const startAt = Math.max(0, Number(this.displayData?.startAt) || 0);
      seekAudioWhenReady(this.audio, startAt + Math.max(0, Number(offsetSeconds) || 0));
      // La ripresa continua dalla stessa curva: il tempo ascoltato è
      // cumulativo, non riparte da zero a ogni prenotazione.
      const tempo = this.tempoBase + Math.max(0, Number(offsetSeconds) || 0);
      if (this.displayData?.revealed) {
        this.storpiatura?.rivela(ctx?.currentTime);
      } else {
        this.storpiatura?.programma(tempo, ctx?.currentTime);
      }
      if (ctx && this.gainNode) {
        const now = ctx.currentTime;
        const gain = this.gainNode.gain;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(0.0001, now);
        gain.linearRampToValueAtTime(1, now + FADE_IN_SECONDS);
      }
      const started = await this.audioEngine.playMusic();
      if (!started) return;
      this.isPlaying.set(true);
      this.startScene();
      // T-2: la testina scende sul solco. L'ascolto è unico: il suono vive una
      // volta per manca e non ci sono altri attacchi da aggiungere.
      const listen = Number(this.displayData?.listen) || 1;
      if (listen === 1 || this.displayData?.phase === 'REVEAL') {
        this.audioEngine.playMusicaScratchIn();
      }
    } catch (error) {
      // Prima di un gesto il browser blocca la riproduzione: non è un guasto
      // della canzone e non deve sembrare un errore in console.
      if ((error as DOMException)?.name === 'NotAllowedError') return;
      console.error('❌ Play error:', error);
    }
  }

  /**
   * NF-02: fade-out di fine reveal sul gain già presente. Se arriva da una
   * pausa a metà fade, riparte dal punto esatto (offset audio e livello) e
   * finisce nei millisecondi che restano. Nessun secondo `Audio` o gain.
   */
  private async playFade(offsetSeconds: number, remainingMs: number): Promise<void> {
    if (!this.audio) return;
    if (!this.audioUnlocked) await this.unlockAudioContext();
    const ctx = this.audioContext;
    if (ctx?.state === 'suspended') await ctx.resume();

    try {
      this.clearFadeTimeout();
      this.clearStopTimer();
      const totalMs = Math.max(1, FADE_OUT_SECONDS * 1000);
      const raw = Number(remainingMs);
      const restanti = Math.max(0, Math.min(totalMs, Number.isFinite(raw) && raw > 0 ? raw : totalMs));
      const progresso = Math.max(0, Math.min(1, (totalMs - restanti) / totalMs));
      const startAt = Math.max(0, Number(this.displayData?.startAt) || 0);
      seekAudioWhenReady(this.audio, startAt + Math.max(0, Number(offsetSeconds) || 0));
      const now = ctx?.currentTime ?? 0;
      this.storpiatura?.rivela(ctx?.currentTime);

      if (ctx && this.gainNode) {
        const gain = this.gainNode.gain;
        const livello = fadeOutGainAt(progresso);
        const secondiRestanti = restanti / 1000;
        gain.cancelScheduledValues(now);
        if (progresso > 0) {
          // Ripresa a metà fade: 20 ms per salire dal silenzio al livello
          // esatto, poi la curva in dB fino a zero; niente click né salto.
          const rampa = Math.min(0.02, secondiRestanti);
          gain.setValueAtTime(0, now);
          gain.linearRampToValueAtTime(livello, now + rampa);
          gain.setValueCurveAtTime(
            curvaFadeOutDb(progresso),
            now + rampa,
            Math.max(0.001, secondiRestanti - rampa),
          );
        } else {
          gain.setValueAtTime(livello, now);
          gain.setValueCurveAtTime(curvaFadeOutDb(0), now, Math.max(0.001, secondiRestanti));
        }
      }

      const started = await this.audioEngine.playMusic();
      if (!started) return;
      this.isPlaying.set(true);
      this.startScene();
      if (ctx) {
        this.armAudioClock(ctx, restanti / 1000, () => this.finishFadeOut(), 'fade');
      } else {
        this.fadeTimer = { cancelled: false, timeout: setTimeout(() => this.finishFadeOut(), Math.max(1, Math.round(restanti))) };
      }
    } catch (error) {
      if ((error as DOMException)?.name === 'NotAllowedError') return;
      console.error('❌ Play error:', error);
    }
  }

  /**
   * PP-08: la scadenza si misura su `ctx.currentTime`. Il timer page serve
   * solo a ricontrollare; se è rallentato, al controllo dopo il tempo audio
   * giusto la scadenza scatta comunque in base al clock audio.
   */
  private armAudioClock(
    ctx: AudioContext,
    seconds: number,
    callback: () => void,
    slot: 'fade' | 'stop',
  ): void {
    const token: { cancelled: boolean; timeout?: ReturnType<typeof setTimeout> } = { cancelled: false };
    const endsAt = ctx.currentTime + Math.max(0, seconds);
    if (slot === 'fade') this.fadeTimer = token;
    else this.stopTimer = token;
    const check = () => {
      if (token.cancelled) return;
      if (ctx.currentTime >= endsAt - 0.000001) {
        token.timeout = undefined;
        callback();
        return;
      }
      token.timeout = setTimeout(check, 20);
    };
    token.timeout = setTimeout(check, 20);
  }

  private clearFadeTimeout(): void {
    const timer = this.fadeTimer;
    this.fadeTimer = undefined;
    if (!timer) return;
    timer.cancelled = true;
    if (timer.timeout) clearTimeout(timer.timeout);
  }

  private clearStopTimer(): void {
    const timer = this.stopTimer;
    this.stopTimer = undefined;
    if (!timer) return;
    timer.cancelled = true;
    if (timer.timeout) clearTimeout(timer.timeout);
  }

  /** Fine del fade: il gain è già a zero, si ferma l'elemento senza scratch. */
  private finishFadeOut(): void {
    this.fadeTimer = undefined;
    if (!this.audio) {
      this.isPlaying.set(false);
      return;
    }
    this.audioEngine.stopMusic();
    if (this.gainNode && this.audioContext) {
      const now = this.audioContext.currentTime;
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.setValueAtTime(0, now);
    }
    const wasPlaying = this.isPlaying();
    this.isPlaying.set(false);
    if (wasPlaying) this.stopScene();
  }

  // ------------------------------------------------------------- Giradischi

  /** La testina sul bordo esterno a inizio brano, verso il centro col tempo. */
  get tonearmAngle(): number {
    return tonearmAngle(this.listenProgress, this.isPlaying());
  }

  /** Quanto del brano è già passato nella fase corrente (0–1). */
  get listenProgress(): number {
    const total = this.phaseSeconds;
    const left = Math.max(0, Math.min(total, Number(this.timer) || 0));
    return (total - left) / total;
  }

  /**
   * T-2 + T-7: **un solo** rAF per la scena. Il disco gira a 33 giri, le barre
   * si aggiornano a 30 Hz e lo stop fisico (0,6 s) è lo stesso ciclo che
   * rallenta invece di fermarsi a taglio. Finito lo stop il ciclo si spegne:
   * niente rAF a vuoto quando non suona.
   */
  private startScene(): void {
    if (this.scenaFrame) return;
    this.stopAt = null;
    this.scenaLast = performance.now();
    const step = (now: number) => {
      this.scenaFrame = undefined;
      const dt = Math.min(0.1, Math.max(0, (now - this.scenaLast) / 1000));
      this.scenaLast = now;
      if (this.stopAt) {
        const elapsed = (now - this.stopAt.startedAt) / 1000;
        this.discAngle = discStopAngle(this.stopAt.startAngle, elapsed, DISC_DEGREES_PER_SECOND);
        this.paintDisc();
        this.paintOnde(false, now);
        if (elapsed >= DISC_STOP_SECONDS) {
          this.stopAt = null;
          // Ultimo giro dipinto con le barre a riposo, poi il ciclo finisce.
          return;
        }
      } else {
        this.discAngle = discAngleAfter(this.discAngle, DISC_DEGREES_PER_SECOND * dt);
        this.paintDisc();
        this.paintOnde(true, now);
      }
      this.scenaFrame = requestAnimationFrame(step);
    };
    this.scenaFrame = requestAnimationFrame(step);
  }

  /** Stop fisico: il disco rallenta in 0,6 s invece di fermarsi a taglio. */
  private stopScene(): void {
    if (this.scenaFrame) {
      this.stopAt = { startedAt: performance.now(), startAngle: this.discAngle };
      return;
    }
    // Ciclo già spento: le barre tornano a riposo subito.
    this.paintOnde(false, performance.now());
  }

  private paintDisc(): void {
    const disc = this.discRef?.nativeElement;
    if (disc) disc.style.transform = `rotate(${this.discAngle.toFixed(2)}deg)`;
  }

  /**
   * T-7: scrive la corona. Solo `transform: scaleY()` e `opacity`, con
   * l'inviluppo sintetico di `onde.ts`. A 30 Hz, un solo passaggio per frame:
   * niente `getBoundingClientRect`, niente letture di layout.
   */
  private paintOnde(suona: boolean, now: number): void {
    const nodi = this.ondeRefs?.toArray() ?? [];
    if (nodi.length === 0) return;
    if (!this.ridottoMovimento && now - this.ondeLast < 1000 / ONDE_HZ) return;
    if (this.ridottoMovimento) {
      // Ferme a lunghezza media: si dipingono una volta, il tempo non scorre.
      if (this.ondeDipinte) return;
    } else {
      this.ondeLast = now;
    }
    const valori = ondeBarre(nodi.length, this.ridottoMovimento ? 0 : now / 1000, this.seme,
      this.ridottoMovimento ? true : suona);
    for (let index = 0; index < nodi.length; index += 1) {
      const stile = nodi[index].nativeElement.style;
      stile.transform = `scaleY(${valori[index].scala.toFixed(3)})`;
      stile.opacity = valori[index].opacita.toFixed(3);
    }
    this.ondeDipinte = true;
    // T-2: gli anelli respirano con la stessa onda, senza leggere l'audio.
    const rings = this.ringsRef?.nativeElement;
    if (rings) {
      const energia = energiaOnde(valori);
      rings.style.setProperty('--ring-gain', (0.92 + energia * 0.22).toFixed(3));
      rings.style.setProperty('--ring-speed', `${(1.35 - energia * 0.5).toFixed(2)}s`);
    }
  }

  /** Taglio con fade di 60 ms in coda: nessun click fra gli ascolti. */
  private stopAudio(options: { scratch?: boolean } = {}): void {
    this.clearFadeTimeout();
    this.clearStopTimer();
    if (!this.audio) {
      this.isPlaying.set(false);
      return;
    }
    this.audioEngine.markMusicStopped();
    const ctx = this.audioContext;
    const gain = this.gainNode;
    if (ctx && gain && !this.audio.paused) {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + STOP_FADE_SECONDS);
    }
    const stop = () => {
      this.audioEngine.stopMusic();
      if (!this.audio) return;
      if (this.gainNode && this.audioContext) {
        this.gainNode.gain.cancelScheduledValues(this.audioContext.currentTime);
        this.gainNode.gain.setValueAtTime(1, this.audioContext.currentTime);
      }
    };
    if (ctx) {
      this.armAudioClock(ctx, STOP_FADE_SECONDS, stop, 'stop');
    } else {
      this.stopTimer = { cancelled: false, timeout: setTimeout(stop, Math.round(STOP_FADE_SECONDS * 1000) + 10) };
    }

    const wasPlaying = this.isPlaying();
    this.isPlaying.set(false);
    if (wasPlaying) {
      // Il disco rallenta, le onde si fermano, la testina si alza.
      this.stopScene();
      if (!this.destroying && options.scratch !== false) {
        this.audioEngine.playMusicaScratchOut();
      }
    }
  }

  /**
   * Somma il tempo del brano già ascoltato quando il mode passa al secondo
   * ascolto. Oggi il gioco ha un solo ascolto da 30 s: questa base resta 0,
   * ma il calcolo è pronto per una futura divisione in due fasi.
   */
  private aggiornaTempoAscolto(previous: any): void {
    const chiave = [
      this.displayData?.round,
      this.displayData?.manche,
      this.displayData?.previewUrl,
    ].join('|');
    if (chiave !== this.ultimaChiaveBrano) {
      this.ultimaChiaveBrano = chiave;
      this.tempoBase = 0;
      this.ultimoListen = 1;
    }
    const listen = Number(this.displayData?.listen) || 1;
    if (listen > this.ultimoListen) {
      this.tempoBase += Math.max(0, Number(previous?.audioOffset) || 0);
      this.ultimoListen = listen;
    }
  }

  /** Stato dei nodi, per il collaudo Playwright. Nessun AnalyserNode. */
  statoStorpiatura() {
    return this.storpiatura?.stato() ?? null;
  }

  ngOnDestroy() {
    this.destroying = true;
    this.stopAudio();
    if (this.scenaFrame) cancelAnimationFrame(this.scenaFrame);
    this.scenaFrame = undefined;
    this.stopAt = null;
    this.clearStopTimer();
    this.clearFadeTimeout();
    (this.audioEngine as any).stopMusicBreath?.();
    this.teardown();
    // Il contesto è condiviso con gli effetti della TV: non si chiude qui.
    this.audioContext = undefined;
  }

  private teardown(): void {
    this.clearFadeTimeout();
    this.clearStopTimer();
    this.audioEngine.stopMusic();
    this.sourceNode?.disconnect();
    this.gainNode?.disconnect();
    this.storpiatura?.disconnetti();
    this.compressor?.disconnect();
    this.sourceNode = undefined;
    this.gainNode = undefined;
    this.storpiatura = undefined;
    this.compressor = undefined;
    this.audio = undefined;
    this.currentUrl = '';
    this.audioReady.set(false);
    this.isPlaying.set(false);
  }

  // ------------------------------------------------------------------ Vista

  get phaseSeconds(): number {
    return Math.max(0.1, Number(this.displayData?.phaseSeconds) || 0.1);
  }

  get phaseLabel(): string {
    const phase = String(this.displayData?.phase ?? 'IDLE');
    if (phase === 'LISTEN') return 'ASCOLTO';
    if (phase === 'REVEAL') return 'REVEAL';
    if (phase === 'FADE') return 'SFUMATURA';
    if (phase === 'BREATH') return 'RESPIRO';
    return 'IN ATTESA';
  }

  get phaseHint(): string {
    const phase = String(this.displayData?.phase ?? 'IDLE');
    if (phase === 'LISTEN') return `Prenotati quando vuoi: il brano parte dondolante e si schiarisce · malus −${this.displayData?.malus ?? 0}`;
    if (phase === 'REVEAL') return 'Brano pulito, soluzione in chiaro: si può cantare';
    if (phase === 'FADE') return 'La canzone sfuma dolcemente';
    if (phase === 'BREATH') return 'Respiro: sta per partire il brano dopo';
    return 'La manca sta per partire';
  }

  get timerOffset(): number {
    return 283 - (283 * Math.min(this.timer, this.phaseSeconds)) / this.phaseSeconds;
  }
}
