import {
  Component,
  Input,
  OnInit,
  OnDestroy,
  signal,
  SimpleChanges,
  OnChanges,
  EventEmitter,
  Output,
  inject,
  ElementRef,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import {CommonModule} from '@angular/common';
import { AudioService } from '../../../core/services/audio.service';
import { campaignParts, workKindLabel } from './music.mode';
import {
  DISC_DEGREES_PER_SECOND,
  DISC_STOP_SECONDS,
  discAngleAfter,
  discStopAngle,
  tonearmAngle,
} from './vinyl';

/**
 * Audio del round Musica.
 *
 * Niente filtri, pitch, ring, stutter o fruscio: il brano si sente pulito.
 * Restano il gain (fade di 60 ms in testa e in coda a ogni taglio), il
 * compressore di sicurezza e la copertina sfocata come indizio visivo.
 *
 * Ogni ascolto riparte da zero e si ferma alla durata decisa dal mode; la
 * manca successiva è già precaricata, così non c'è un buco fra i due brani.
 */
const FADE_SECONDS = 0.06;

@Component({
  selector: 'app-song',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './song.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './song.component.css',
})
export class Song implements OnInit, OnDestroy, OnChanges {
  @Input() displayData: any;
  @Input() timer: number = 0;
  /** Il cerchio del timer resta visibile finché si può prenotare. */
  @Input() timerVisible = true;

  @Output() onConfirmCorrect = new EventEmitter<void>();
  @Output() onConfirmWrong = new EventEmitter<void>();
  /** Riservato alla regia: il mode chiude da solo il round dopo il reveal. */
  @Output() onFullPlaybackEnd = new EventEmitter<void>();

  private audioEngine = inject(AudioService);
  private audio?: HTMLAudioElement;
  private audioContext?: AudioContext;
  private sourceNode?: MediaElementAudioSourceNode;
  private gainNode?: GainNode;
  private compressor?: DynamicsCompressorNode;

  private preloaded?: HTMLAudioElement;
  private preloadedUrl = '';
  private currentUrl = '';

  audioReady = signal(false);
  isPlaying = signal(false);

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
  blurAmount = signal(26);

  /** T-2: solchi del disco (raggi in un viewBox da 400) e anelli sonori. */
  readonly grooveRadii = [68, 76, 84, 92, 100, 108, 116, 132, 140, 148, 164, 172, 180];
  readonly soundRings = [0, 1, 2, 3, 4];

  @ViewChild('disc') private discRef?: ElementRef<HTMLDivElement>;
  @ViewChild('rings') private ringsRef?: ElementRef<SVGSVGElement>;

  /** Angolo in corso del disco: lo scrive il ciclo, non un'animazione CSS. */
  private discAngle = 0;
  private discFrame?: number;
  private discStopFrame?: number;
  private discLastFrame = 0;

  /** Analyser sul canale musica: gli anelli respirano sull'energia del brano. */
  private analyser?: AnalyserNode;
  private ringData = new Uint8Array(128);
  private ringTimer?: ReturnType<typeof setInterval>;
  /** In uscita non si fa partire lo scratch di fine: il componente sta sparendo. */
  private destroying = false;

  private audioUnlocked = false;
  private listenToken = '';
  private stopTimeout?: ReturnType<typeof setTimeout>;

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
    if (String(this.displayData?.previewUrl ?? '')) {
      setTimeout(() => this.unlockAudioContext(), 100);
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['displayData'] && this.displayData) {
      const previous = changes['displayData'].previousValue;
      const previewUrl = String(this.displayData.previewUrl ?? '');
      if (previewUrl && previous?.previewUrl !== previewUrl) {
        this.initAudio(previewUrl);
      }

      const nextUrl = String(this.displayData.nextPreviewUrl ?? '');
      if (nextUrl) {
        this.preload(nextUrl);
      }

      // Un taglio (nuova manca, nuovo ascolto, reveal) ricrea il grafo audio
      // solo se il brano cambia; per lo stesso brano si riparte da zero.
      const token = [
        this.displayData.round,
        this.displayData.manche,
        this.displayData.listen,
        this.displayData.phase,
      ].join('-');
      if (token !== this.listenToken) {
        this.listenToken = token;
        this.applyBlur();
        if (this.displayData.audioPlaying) {
          void this.playFrom(Number(this.displayData.audioOffset) || 0);
        } else {
          this.stopAudio();
        }
      } else if (this.displayData.audioPlaying && !this.isPlaying()) {
        void this.playFrom(Number(this.displayData.audioOffset) || 0);
      } else if (!this.displayData.audioPlaying && this.isPlaying()) {
        this.stopAudio();
      }

      if (this.displayData.revealed) {
        this.blurAmount.set(0);
      }
    }
  }

  private async unlockAudioContext() {
    if (this.audioUnlocked) return;
    try {
      this.audioContext ??= this.audioEngine.context();
      if (!this.audioContext) return;
      await this.audioEngine.unlock();
      if (this.audio && this.audio.paused) {
        this.audio.muted = true;
        try {
          await this.audio.play();
          this.audio.pause();
        } catch {
          // il browser non ha ancora sbloccato l'audio: si riprova al gesto
        }
        this.audio.muted = false;
        this.audio.currentTime = 0;
      }
      this.audioUnlocked = true;
    } catch (error) {
      console.warn('⚠️ Unlock failed:', error);
    }
  }

  /** Il grafo si ricrea a ogni previewUrl: un elemento media ha una sola source. */
  private initAudio(url: string): void {
    if (!url || (url === this.currentUrl && this.audio)) return;

    this.teardown();
    let element: HTMLAudioElement | undefined;
    if (this.preloaded && this.preloadedUrl === url) {
      element = this.preloaded;
      this.preloaded = undefined;
      this.preloadedUrl = '';
    } else {
      element = new Audio(url);
    }
    element.crossOrigin = 'anonymous';
    element.loop = false;
    element.preload = 'auto';

    this.audio = element;
    this.currentUrl = url;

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
    this.sourceNode = ctx.createMediaElementSource(this.audio);
    this.gainNode = ctx.createGain();
    this.gainNode.gain.value = 1;
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -18;
    this.compressor.ratio.value = 2.5;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.25;
    // T-2: l'analyser legge l'energia del brano per gli anelli sonori. Non
    // colora il suono e non costa niente all'orecchio: è un nodo in più sulla
    // stessa catena.
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.8;
    this.ringData = new Uint8Array(this.analyser.fftSize);
    this.sourceNode
      .connect(this.gainNode)
      .connect(this.compressor)
      .connect(this.analyser)
      .connect(out);
  }

  private preload(url: string): void {
    if (!url || url === this.currentUrl || url === this.preloadedUrl) return;
    if (this.preloaded) this.preloaded.src = '';
    const element = new Audio(url);
    element.crossOrigin = 'anonymous';
    element.preload = 'auto';
    element.load();
    this.preloaded = element;
    this.preloadedUrl = url;
  }

  /** Riparte sempre da zero (o dall'offset della ripresa TV) con fade in. */
  private async playFrom(offsetSeconds: number): Promise<void> {
    if (!this.audio) return;
    if (!this.audioUnlocked) await this.unlockAudioContext();
    const ctx = this.audioContext;
    if (ctx?.state === 'suspended') await ctx.resume();

    try {
      // M-05: la clip parte dal punto scelto per il brano (intro lenta o muta),
      // non sempre da zero. L'offset di ripresa si somma a quel punto.
      const startAt = Math.max(0, Number(this.displayData?.startAt) || 0);
      this.audio.currentTime = startAt + Math.max(0, Number(offsetSeconds) || 0);
      if (ctx && this.gainNode) {
        const now = ctx.currentTime;
        const gain = this.gainNode.gain;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(0.0001, now);
        gain.linearRampToValueAtTime(1, now + FADE_SECONDS);
      }
      await this.audio.play();
      this.isPlaying.set(true);
      this.startDisc();
      this.startRings();
      // T-2: la testina scende sul solco. Al secondo ascolto (metà punti) non
      // si aggiunge un altro attacco: il suono vive una volta per manca.
      const listen = Number(this.displayData?.listen) || 1;
      if (listen === 1 || this.displayData?.phase === 'REVEAL') {
        this.audioEngine.playMusicaScratchIn();
      }
    } catch (error) {
      console.error('❌ Play error:', error);
    }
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

  /** 33 giri: un `transform: rotate` su un solo livello, scritto dal ciclo. */
  private startDisc(): void {
    if (this.discFrame || this.discStopFrame) return;
    this.discLastFrame = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - this.discLastFrame) / 1000));
      this.discLastFrame = now;
      this.discAngle = discAngleAfter(this.discAngle, DISC_DEGREES_PER_SECOND * dt);
      this.paintDisc();
      this.discFrame = requestAnimationFrame(step);
    };
    this.discFrame = requestAnimationFrame(step);
  }

  /** Stop fisico: il disco rallenta in 0,6 s invece di fermarsi a taglio. */
  private stopDisc(): void {
    if (this.discFrame) {
      cancelAnimationFrame(this.discFrame);
      this.discFrame = undefined;
    }
    if (this.discStopFrame) {
      cancelAnimationFrame(this.discStopFrame);
      this.discStopFrame = undefined;
    }
    const startAngle = this.discAngle;
    const startedAt = performance.now();
    const step = (now: number) => {
      const elapsed = (now - startedAt) / 1000;
      this.discAngle = discStopAngle(startAngle, elapsed, DISC_DEGREES_PER_SECOND);
      this.paintDisc();
      if (elapsed < DISC_STOP_SECONDS) {
        this.discStopFrame = requestAnimationFrame(step);
      } else {
        this.discStopFrame = undefined;
      }
    };
    this.discStopFrame = requestAnimationFrame(step);
  }

  private paintDisc(): void {
    const disc = this.discRef?.nativeElement;
    if (disc) disc.style.transform = `rotate(${this.discAngle.toFixed(2)}deg)`;
  }

  /** Energia del brano → velocità e ampiezza degli anelli, ogni 200 ms. */
  private startRings(): void {
    if (this.ringTimer) return;
    this.paintRings();
    this.ringTimer = setInterval(() => this.paintRings(), 200);
  }

  private stopRings(): void {
    if (this.ringTimer) clearInterval(this.ringTimer);
    this.ringTimer = undefined;
  }

  private paintRings(): void {
    const svg = this.ringsRef?.nativeElement;
    if (!svg) return;
    let gain = 1;
    let speed = 1.2;
    if (this.analyser) {
      this.analyser.getByteTimeDomainData(this.ringData);
      let sum = 0;
      for (const value of this.ringData) {
        const delta = (value - 128) / 128;
        sum += delta * delta;
      }
      const rms = Math.sqrt(sum / this.ringData.length);
      const energy = Math.min(1, rms * 4);
      gain = 0.92 + energy * 0.22;
      speed = 1.35 - energy * 0.5;
    }
    svg.style.setProperty('--ring-gain', gain.toFixed(3));
    svg.style.setProperty('--ring-speed', `${speed.toFixed(2)}s`);
  }

  /** Taglio con fade di 60 ms in coda: nessun click fra gli ascolti. */
  private stopAudio(): void {
    if (!this.audio) {
      this.isPlaying.set(false);
      return;
    }
    const ctx = this.audioContext;
    const gain = this.gainNode;
    if (ctx && gain && !this.audio.paused) {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + FADE_SECONDS);
    }
    if (this.stopTimeout) clearTimeout(this.stopTimeout);
    this.stopTimeout = setTimeout(() => {
      if (!this.audio) return;
      this.audio.pause();
      this.audio.currentTime = 0;
      if (this.gainNode && this.audioContext) {
        this.gainNode.gain.cancelScheduledValues(this.audioContext.currentTime);
        this.gainNode.gain.setValueAtTime(1, this.audioContext.currentTime);
      }
    }, Math.round(FADE_SECONDS * 1000) + 10);

    const wasPlaying = this.isPlaying();
    this.isPlaying.set(false);
    if (wasPlaying) {
      // Il disco rallenta, gli anelli si fermano, la testina si alza.
      this.stopDisc();
      this.stopRings();
      if (!this.destroying) this.audioEngine.playMusicaScratchOut();
    }
  }

  private applyBlur(): void {
    if (this.displayData?.revealed) {
      this.blurAmount.set(0);
      return;
    }
    const listen = Number(this.displayData?.listen) || 1;
    this.blurAmount.set(listen === 1 ? 26 : 14);
  }

  ngOnDestroy() {
    this.destroying = true;
    this.stopAudio();
    this.stopRings();
    if (this.discFrame) cancelAnimationFrame(this.discFrame);
    if (this.discStopFrame) cancelAnimationFrame(this.discStopFrame);
    this.discFrame = undefined;
    this.discStopFrame = undefined;
    if (this.stopTimeout) clearTimeout(this.stopTimeout);
    this.teardown();
    if (this.preloaded) this.preloaded.src = '';
    this.preloaded = undefined;
    // Il contesto è condiviso con gli effetti della TV: non si chiude qui.
    this.audioContext = undefined;
  }

  private teardown(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
    }
    this.sourceNode?.disconnect();
    this.gainNode?.disconnect();
    this.compressor?.disconnect();
    this.analyser?.disconnect();
    this.sourceNode = undefined;
    this.gainNode = undefined;
    this.compressor = undefined;
    this.analyser = undefined;
    this.audio = undefined;
    this.currentUrl = '';
    this.audioReady.set(false);
    this.isPlaying.set(false);
  }

  // ------------------------------------------------------------------ Vista

  get phaseSeconds(): number {
    return Math.max(1, Number(this.displayData?.phaseSeconds) || 1);
  }

  get phaseLabel(): string {
    const phase = String(this.displayData?.phase ?? 'IDLE');
    if (phase === 'LISTEN') {
      return Number(this.displayData?.listen) === 2 ? 'SECONDO ASCOLTO' : 'PRIMO ASCOLTO';
    }
    if (phase === 'BUZZ') return 'PRENOTAZIONE';
    if (phase === 'REVEAL') return 'REVEAL';
    return 'IN ATTESA';
  }

  get phaseHint(): string {
    const phase = String(this.displayData?.phase ?? 'IDLE');
    if (phase === 'LISTEN') {
      return Number(this.displayData?.listen) === 2
        ? 'Dodici secondi dall’inizio del brano'
        : 'Quattro secondi: ascolta e riconosci';
    }
    if (phase === 'BUZZ') return 'Audio fermo: cinque secondi per prenotarsi';
    if (phase === 'REVEAL') return 'Brano pulito, soluzione in chiaro';
    return 'La manca sta per partire';
  }

  get timerOffset(): number {
    return 283 - (283 * Math.min(this.timer, this.phaseSeconds)) / this.phaseSeconds;
  }
}
