import { Injectable, signal } from '@angular/core';
import {
  AUDIO_EVENTS,
  BONUS_ENTRANCE_TYPES,
  type AudioEventId,
} from './audio-catalog';
import { AudioEngine } from './audio-engine';
import { SoundPlayer } from './sound-player';
import { marbleRollStyle } from './marble-roll';
import { BED_LOOPS, type BedLoopId } from './bed-loops';
import { actBed, bedDuckGain, bedForGame, bedsForAct, type BedTrack } from './bed-map';
import { preparaImpulsoStorpiatura } from '../../features/games/song/musica-storpiatura';
import { AudioChannels, type AudioChannelEntry } from './audio-channels';

/** Volume del sottofondo: i loop sono a −23 LUFS, già sotto la voce. */
const BED_LEVEL = 0.9;
/** Dissolvenza incrociata al cambio gioco. */
const BED_FADE_SECONDS = 1.5;
/** Spegnimento (pausa, muto): più rapido, ma senza taglio secco. */
const BED_STOP_SECONDS = 0.6;
/** Durata dell'abbassamento per la domanda: breve, si sente appena. */
const BED_DUCK_SECONDS = 0.5;
/** Anteprima musicale: il letto scende di 12 dB finché suona il brano. */
const PREVIEW_BED_DUCK_DB = -12;
const PREVIEW_BED_DUCK_GAIN = Math.pow(10, PREVIEW_BED_DUCK_DB / 20);
/** Clip silenziosa minima: sblocca l'elemento <audio> condiviso al primo gesto. */
const SILENT_AUDIO_SRC =
  'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
/**
 * Porta l'elemento al secondo richiesto appena i metadata sono pronti.
 * Assegnare `currentTime` prima dei metadata lancia `InvalidStateError` e
 * lascia la clip ferma al primo fotogramma (Karaoke e Musica mute).
 */
export function seekAudioWhenReady(element: HTMLAudioElement, seconds: number): void {
  const target = Math.max(0, Number(seconds) || 0);
  const apply = () => {
    try {
      element.currentTime = target;
    } catch {
      // Elemento non pronto: il brano parte comunque dall'inizio.
    }
  };
  // `readyState` 0 = nessun metadata: si aspetta `loadedmetadata`. I finti
  // degli unit test non espongono `readyState` (undefined) e vanno avanti.
  if (element.readyState === undefined || element.readyState >= 1) {
    apply();
    return;
  }
  const onReady = () => {
    element.removeEventListener('loadedmetadata', onReady);
    apply();
  };
  element.addEventListener('loadedmetadata', onReady);
}
/**
 * Effetti che suonano a ogni cambio scena: si decodificano al primo gesto,
 * così non pagano il loro costo nel frame in cui devono partire (N-10b).
 */
const WARM_EVENTS: readonly AudioEventId[] = [
  'slotSpin', 'slotStop', 'slotWin', 'countdownTick',
  'musicaScratchIn', 'musicaScratchOut',
];

/**
 * Suoni della serata.
 *
 * Gli effetti e i sottofondi sono file (`assets/audio/...`): loop registrati
 * per famiglia, con dissolvenza incrociata al cambio. Cosa suona lo decide
 * `bed-map.ts`: base d'atto, brano del gioco o silenzio. Musica sta nel
 * silenzio (`null`), il Time Buzzer ha il loop dell'orologeria; Quiz e Indovina
 * chi tengono la base 6 dB sotto finché la domanda è aperta. Nessun evento ricade sulla sintesi: un file
 * mancante si sente in console.
 */
@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly audioEnabled = signal(true);
  private readonly engine = new AudioEngine();
  private readonly player: SoundPlayer;
  /** Sottofondo attivo: un loop registrato, o `null` per i giochi muti. */
  private bedLoop: BedTrack | null = BED_LOOPS.lobby;
  /** Atto in corso: decide la base dei giochi che non hanno un brano loro. */
  private act: number | null = null;
  /** NF-02: respiro fra due brani di Musica: suona solo il letto d'atto. */
  private musicBreath = false;
  /** Tipo di gioco in onda: serve alla regola dei −6 dB della domanda. */
  private gameType: string | null = null;
  /** Domanda aperta: Quiz e Indovina chi abbassano la base finché è aperta. */
  private questionOpen = false;
  /** Livello già dato al sottofondo: evita una rampa a ogni domanda inutile. */
  private appliedBedLevel = BED_LEVEL;
  /** Canali e proprietari dei loop: un solo posto decide chi suona e chi tace. */
  private channels!: AudioChannels;
  /** Pausa della TV: tace tutto, effetti compresi, finché non si riprende. */
  private paused = false;
  /** Effetti già decodificati al primo gesto: si fa una volta per TV. */
  private readonly warmedEvents = new Set<AudioEventId>();
  /** Un solo elemento <audio> per la TV: le anteprime lo riusano, mai `new Audio()` a ogni manche. */
  private previewAudio?: HTMLAudioElement;
  /** PP-06: un solo elemento per il brano Musica e uno per la clip Karaoke. */
  private musicAudio?: HTMLAudioElement;
  private musicPreload?: HTMLAudioElement;
  private musicPreloadUrl = '';
  private musicLoadedUrl: string | null = null;
  private musicWanted = false;
  private musicPausedByPause = false;
  private clipAudio?: HTMLAudioElement;
  private clipLoadedUrl: string | null = null;
  private clipWanted = false;
  private clipPausedByPause = false;
  /** Una sorgente Web Audio per elemento media: ricrearla sullo stesso dà errore. */
  private readonly mediaSources = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();
  /** URL voluta dall'anteprima in corso (resta per il retry dopo lo sblocco). */
  private previewWantedUrl: string | null = null;
  /** URL già caricato nell'elemento condiviso: stesso URL non ricarica il file. */
  private previewLoadedUrl: string | null = null;
  private previewLoop = true;
  /** Anteprima davvero in onda: decide il duck del letto e il proprietario. */
  private previewActive = false;
  /** La pausa TV ha fermato l'anteprima: alla ripresa torna se ancora in onda. */
  private previewPausedByPause = false;
  private sharedAudioPrimed = false;
  /**
   * Rete di sicurezza del ticchettio: se la scena che lo ha acceso non lo
   * spegne (timeout mancato, round cambiato, TV ripresa a metà), il loop si
   * chiude da solo alla durata del timer più un margine. Senza questa scadenza
   * il `clock` poteva restare acceso per sempre.
   */
  private clockGuardTimer?: ReturnType<typeof setTimeout>;

  /** Volume generale della TV, 0–1. Il muto resta il suo interruttore. */
  readonly masterVolume = signal(1);
  /** True dopo un gesto o una riproduzione riuscita: la TV è sbloccata. */
  readonly unlocked = signal(false);
  /** True quando il browser ha rifiutato play(): la regia mostra il banner. */
  readonly audioBlocked = signal(false);
  readonly audioBlockReason = signal<string | null>(null);
  /** PP-08: stato reale dell'AudioContext della TV ('running', 'suspended', ...). */
  readonly contextState = signal<string>('none');
  /** Anteprima musicale dell'Azzardo in onda in questo momento. */
  readonly previewPlaying = signal(false);
  /** Ultima riproduzione per evento: serve alla distanza minima del catalogo. */
  private readonly lastEventAt = new Map<string, number>();

  constructor() {
    this.player = new SoundPlayer(
      this.engine,
      () => this.audioEnabled(),
      (url) => console.warn(`[audio] file mancante: ${url}`),
    );
    this.channels = new AudioChannels({
      startLoop: (event, level, style, offsetSeconds) =>
        this.player.startLoop(event, level, style, offsetSeconds),
      stopLoop: (event, fadeSeconds) => this.player.stopLoop(event, fadeSeconds),
      isLooping: (event) => this.player.isLooping(event),
      loopPosition: (event) => this.player.loopPosition(event),
    });
    this.engine.setVolume(1);
    this.engine.setStateHandler((state) => {
      this.contextState.set(state);
      if (state === 'running') {
        this.unlocked.set(true);
        this.audioBlocked.set(false);
        this.audioBlockReason.set(null);
      }
    });
    // Il primo gesto sblocca il contesto e decodifica gli effetti del rullo:
    // al loro primo uso non pagano più la decodifica nel frame (N-10b).
    this.engine.armUnlock(() => {
      this.warmRoundEffects();
      this.onFirstGesture();
    });
  }

  /**
   * Proprietario attivo dei loop: lo dice la regia TV al cambio di gioco, round,
   * bonus, pausa, reset e uscita dalla TV. Tutto ciò che appartiene al
   * proprietario uscente si spegne con una dissolvenza, e un avvio in ritardo
   * del vecchio proprietario viene rifiutato.
   */
  setOwner(owner: string): void {
    const previous = this.channels.currentOwner;
    this.channels.setOwner(owner);
    if (this.channels.currentOwner !== previous) {
      this.stopPreview();
      this.stopMusic();
      this.stopClip();
    }
  }

  /** Canali attivi, per il pannello `?audiodebug=1` in sala. */
  channelSnapshot(): AudioChannelEntry[] {
    const rows = this.channels.snapshot();
    if (this.previewActive || this.previewPlaying()) {
      rows.push({
        channel: 'voce',
        label: 'Anteprima brano',
        owner: this.channels.currentOwner,
      });
    }
    if (this.musicWanted && this.musicAudio && !this.musicAudio.paused) {
      rows.push({ channel: 'voce', label: 'Brano Musica', owner: this.channels.currentOwner });
    }
    if (this.clipWanted && this.clipAudio && !this.clipAudio.paused) {
      rows.push({ channel: 'voce', label: 'Clip Karaoke', owner: this.channels.currentOwner });
    }
    return rows;
  }

  /** Reset della serata: azzera loop, sottofondo e memoria di ripresa. */
  resetAudio(): void {
    this.paused = false;
    this.musicBreath = false;
    this.stopPreview();
    this.stopMusic();
    this.stopClip();
    this.channels.reset();
    this.player.stopBed(0.2);
    this.player.stopOneShots();
  }

  /**
   * PP-08: la TV chiede di tenere l'audio vivo indipendentemente dalla
   * visibilità. Il contesto nasce anche senza gesto (con il flag del Launcher)
   * e un controllo periodico/statechange lo riprende se risulta sospeso.
   */
  startTvAudio(): void {
    this.engine.watchPlayback();
  }

  /**
   * Uscita dalla TV (`ngOnDestroy`, cambio rotta, `beforeunload`): nessun loop
   * resta acceso oltre la scena che lo ha chiesto.
   */
  endSession(): void {
    this.engine.stopWatch();
    this.musicBreath = false;
    this.stopPreview();
    this.stopMusic();
    this.stopClip();
    this.channels.release();
    this.player.stopBed(0.4);
    this.player.stopOneShots();
  }

  /**
   * Heartbeat della serata. `intensity` va da 0 (lobby) a 1 (round 40):
   * più si alza, più il battito è presente.
   */
  startHeartbeat(intensity = 0): void {
    if (!this.audioEnabled() || this.paused) return;
    const level =
      (0.55 + Math.max(0, Math.min(1, intensity)) * 0.45) * AUDIO_EVENTS.heartbeat.volume;
    this.channels.start('heartbeat', {
      channel: 'loop-gioco',
      owner: this.channels.currentOwner,
      label: 'Battito di suspense',
      level,
    });
  }

  stopHeartbeat(fadeSeconds = 0): void {
    this.channels.stop('heartbeat', fadeSeconds);
  }

  /**
   * Suspense dei giochi a conto alla rovescia: parte dal round 20 e sale
   * gradualmente fino al round 40. Il battito cresce con la serata.
   */
  startSuspense(round: number): void {
    const level = Math.max(0, Math.min(1, (round - 19) / 21));
    if (level <= 0) {
      this.stopSuspense();
      return;
    }
    this.startHeartbeat(level);
  }

  stopSuspense(fadeSeconds = 0): void {
    this.stopHeartbeat(fadeSeconds);
  }

  startClock(seconds = 0): void {
    if (!this.audioEnabled() || this.paused) return;
    // Ogni avvio riparte da una scadenza pulita: niente timer vecchi in giro.
    if (this.clockGuardTimer) clearTimeout(this.clockGuardTimer);
    this.clockGuardTimer = undefined;
    // Il livello viene dalla bilanciatura: un ticchettio continuo sta sotto.
    this.channels.start('clock', {
      channel: 'loop-gioco',
      owner: this.channels.currentOwner,
      label: 'Ticchettio del timer',
      level: AUDIO_EVENTS.clock.volume,
    });
    if (seconds > 0) {
      this.clockGuardTimer = setTimeout(
        () => this.stopClock(0.4),
        Math.max(1, Math.round(seconds)) * 1000 + 1500,
      );
    }
  }

  stopClock(fadeSeconds = 0): void {
    if (this.clockGuardTimer) clearTimeout(this.clockGuardTimer);
    this.clockGuardTimer = undefined;
    this.channels.stop('clock', fadeSeconds);
  }

  /**
   * Sottofondo del rotolamento delle Biglie: parte col via della gara e si
   * spegne all'arrivo. Il fondo della pista decide passo e timbro dello stesso
   * file, così la sabbia non suona come il vetro.
   */
  startMarbleBed(trackId?: string | null): void {
    if (!this.audioEnabled() || this.paused) return;
    const style = marbleRollStyle(trackId);
    this.channels.start('marbleRoll', {
      channel: 'loop-gioco',
      owner: this.channels.currentOwner,
      label: 'Rotolamento delle Biglie',
      level: style.level,
      style: { rate: style.rate, lowpass: style.lowpass },
    });
  }

  stopMarbleBed(fadeSeconds = 0): void {
    this.channels.stop('marbleRoll', fadeSeconds);
  }

  /**
   * Pausa della TV: tacciono musica e rotolamento, e finché dura nessun
   * effetto parte (tick, reveal, urti). Non tocca la corsa, che ha il suo
   * ciclo: qui si spegne solo quello che si sente.
   */
  pauseBeds(): void {
    this.paused = true;
    if (this.previewActive || this.previewPlaying()) {
      this.previewPausedByPause = true;
      this.previewAudio?.pause();
      this.previewPlaying.set(false);
      this.previewActive = false;
    }
    if (this.musicAudio && !this.musicAudio.paused) {
      this.musicPausedByPause = true;
      this.musicAudio.pause();
    }
    if (this.clipAudio && !this.clipAudio.paused) {
      this.clipPausedByPause = true;
      this.clipAudio.pause();
    }
    this.stopAmbient();
    // La pausa sospende ogni loop del proprietario attivo e ne ricorda il punto.
    this.channels.suspend();
    this.channels.clearBed();
    // Anche gli effetti lunghi già in onda (il giro della roulette, un applauso)
    // tacciono: a sala ferma non deve restare acceso nessun suono del bonus.
    this.player.stopOneShots();
  }

  /**
   * Ripresa: torna la musica, e il rotolamento solo se una gara era in corso
   * quando è arrivata la pausa. La pista è quella dell'ultima gara accesa.
   */
  resumeBeds(): void {
    this.paused = false;
    this.startAmbient();
    // Riparte solo ciò che era in onda: battito, ticchettio, rotolamento.
    this.channels.resume();
    if (this.previewPausedByPause && this.previewWantedUrl && this.audioEnabled()) {
      this.previewPausedByPause = false;
      void this.playPreview(this.previewWantedUrl, { loop: this.previewLoop });
    }
    if (this.musicPausedByPause && this.musicWanted && this.audioEnabled()) {
      this.musicPausedByPause = false;
      void this.playMusic();
    }
    if (this.clipPausedByPause && this.clipWanted && this.audioEnabled()) {
      this.clipPausedByPause = false;
      void this.playClip();
    }
  }

  /**
   * Anteprima musicale della TV (Azzardo): un solo elemento <audio> condiviso,
   * in loop, con il letto abbassato mentre suona. Se il browser rifiuta il
   * play() con NotAllowedError, il blocco resta segnalato per la regia e
   * l'anteprima riprova da sola al primo gesto utile (unlock).
   */
  async playPreview(url: string, options: { loop?: boolean } = {}): Promise<boolean> {
    const cleanUrl = (url ?? '').trim();
    if (!cleanUrl) return false;
    // Un solo proprietario del canale voce: l'anteprima spegne musica e clip.
    this.stopMusic();
    this.stopClip();
    const loop = options.loop !== false;
    this.previewWantedUrl = cleanUrl;
    this.previewLoop = loop;
    this.previewPausedByPause = false;
    if (!this.audioEnabled() || this.paused) {
      this.previewPlaying.set(false);
      this.previewActive = false;
      this.applyBedLevel();
      return false;
    }
    const element = this.ensureSharedAudio();
    if (!element) return false;

    const sameUrl = this.previewLoadedUrl === cleanUrl;
    if (this.previewPlaying() && this.previewActive && sameUrl && !element.paused) {
      element.loop = loop;
      return true;
    }
    element.loop = loop;
    if (!sameUrl) {
      if (!element.paused) element.pause();
      try {
        element.currentTime = 0;
      } catch {
        // Elemento non ancora pronto: il nuovo src riparte comunque da zero.
      }
      element.src = cleanUrl;
      this.previewLoadedUrl = cleanUrl;
    }

    try {
      const started = element.play();
      if (started && typeof started.then === 'function') await started;
      this.sharedAudioPrimed = true;
      this.unlocked.set(true);
      this.audioBlocked.set(false);
      this.audioBlockReason.set(null);
      this.previewActive = true;
      this.previewPlaying.set(true);
      this.applyBedLevel();
      return true;
    } catch (error) {
      const name = previewErrorName(error);
      this.previewPlaying.set(false);
      this.previewActive = false;
      this.applyBedLevel();
      if (name === 'NotAllowedError') {
        this.audioBlocked.set(true);
        this.audioBlockReason.set(name);
      } else {
        console.warn(`[audio] anteprima non riprodotta (${name || 'errore'})`);
      }
      return false;
    }
  }

  /**
   * PP-06: clip Karaoke sul solo elemento condiviso del servizio. Stesso
   * proprietario, stessa pausa e stesso stop di anteprime e sottofondi.
   */
  prepareClip(url: string, fromSeconds = 0): HTMLAudioElement | undefined {
    const cleanUrl = (url ?? '').trim();
    if (!cleanUrl) return undefined;
    this.stopPreview();
    this.stopMusic();
    this.clipWanted = true;
    this.clipPausedByPause = false;
    if (typeof Audio === 'undefined') return undefined;
    if (!this.clipAudio) {
      const element = new Audio();
      element.preload = 'auto';
      element.volume = 0.92;
      this.clipAudio = element;
    }
    const element = this.clipAudio;
    element.loop = false;
    element.preload = 'auto';
    if (this.clipLoadedUrl !== cleanUrl) {
      try {
        if (!element.paused) element.pause();
        element.currentTime = 0;
      } catch {
        // elemento non pronto
      }
      element.src = cleanUrl;
      this.clipLoadedUrl = cleanUrl;
    }
    seekAudioWhenReady(element, fromSeconds);
    return element;
  }

  async playClip(): Promise<boolean> {
    const element = this.clipAudio;
    if (!element) return false;
    this.clipWanted = true;
    if (!this.audioEnabled() || this.paused) return false;
    try {
      const started = element.play();
      if (started && typeof started.then === 'function') await started;
      this.sharedAudioPrimed = true;
      this.unlocked.set(true);
      this.audioBlocked.set(false);
      this.audioBlockReason.set(null);
      return true;
    } catch (error) {
      const name = previewErrorName(error);
      if (name === 'NotAllowedError') {
        this.audioBlocked.set(true);
        this.audioBlockReason.set(name);
      } else {
        console.warn(`[audio] clip non riprodotta (${name || 'errore'})`);
      }
      return false;
    }
  }

  pauseClip(): void {
    this.clipPausedByPause = false;
    try {
      this.clipAudio?.pause();
    } catch {
      // niente da fermare
    }
  }

  stopClip(): void {
    this.clipWanted = false;
    this.clipPausedByPause = false;
    if (this.clipAudio) {
      try {
        this.clipAudio.pause();
        this.clipAudio.currentTime = 0;
      } catch {
        // elemento non pronto
      }
    }
  }

  /**
   * PP-06: il brano Musica passa dall'elemento del servizio: un solo
   * proprietario del canale voce, sblocco e stop decisi qui.
   */
  prepareMusic(url: string): HTMLAudioElement | undefined {
    const cleanUrl = (url ?? '').trim();
    if (!cleanUrl) return undefined;
    this.stopPreview();
    this.stopClip();
    this.musicWanted = true;
    this.musicPausedByPause = false;
    if (typeof Audio === 'undefined') return undefined;
    let element: HTMLAudioElement;
    if (this.musicPreload && this.musicPreloadUrl === cleanUrl) {
      element = this.musicPreload;
      this.musicPreload = undefined;
      this.musicPreloadUrl = '';
    } else {
      if (!this.musicAudio) {
        this.musicAudio = new Audio();
      }
      element = this.musicAudio;
      if (this.musicLoadedUrl !== cleanUrl) {
        try {
          if (!element.paused) element.pause();
          element.currentTime = 0;
        } catch {
          // elemento non pronto
        }
        element.src = cleanUrl;
      }
    }
    // Un solo brano alla volta: il vecchio elemento non deve restare in onda
    // quando si promuove quello precaricato.
    if (this.musicAudio && this.musicAudio !== element) {
      try {
        this.musicAudio.pause();
        this.musicAudio.currentTime = 0;
      } catch {
        // elemento non pronto
      }
    }
    element.crossOrigin = 'anonymous';
    element.loop = false;
    element.preload = 'auto';
    this.musicAudio = element;
    this.musicLoadedUrl = cleanUrl;
    return element;
  }

  preloadMusic(url: string): void {
    const cleanUrl = (url ?? '').trim();
    if (!cleanUrl || cleanUrl === this.musicLoadedUrl || cleanUrl === this.musicPreloadUrl) return;
    if (typeof Audio === 'undefined') return;
    if (!this.musicPreload) {
      const element = new Audio();
      element.preload = 'auto';
      this.musicPreload = element;
    }
    const element = this.musicPreload;
    try {
      if (!element.paused) element.pause();
    } catch {
      // elemento non pronto
    }
    element.crossOrigin = 'anonymous';
    element.preload = 'auto';
    element.src = cleanUrl;
    this.musicPreloadUrl = cleanUrl;
    element.load();
  }

  async playMusic(): Promise<boolean> {
    const element = this.musicAudio;
    if (!element) return false;
    this.musicWanted = true;
    if (!this.audioEnabled() || this.paused) return false;
    try {
      const started = element.play();
      if (started && typeof started.then === 'function') await started;
      this.sharedAudioPrimed = true;
      this.unlocked.set(true);
      this.audioBlocked.set(false);
      this.audioBlockReason.set(null);
      return true;
    } catch (error) {
      const name = previewErrorName(error);
      if (name === 'NotAllowedError') {
        this.audioBlocked.set(true);
        this.audioBlockReason.set(name);
      } else if (name !== 'AbortError') {
        console.warn(`[audio] brano non riprodotto (${name || 'errore'})`);
      }
      return false;
    }
  }

  pauseMusic(): void {
    this.musicPausedByPause = false;
    try {
      this.musicAudio?.pause();
    } catch {
      // niente da fermare
    }
  }

  stopMusic(): void {
    this.musicWanted = false;
    this.musicPausedByPause = false;
    if (this.musicAudio) {
      try {
        this.musicAudio.pause();
        this.musicAudio.currentTime = 0;
      } catch {
        // elemento non pronto
      }
    }
  }

  /** Il componente sta sfumando in uscita: dimentica il brano senza tagliarlo. */
  markMusicStopped(): void {
    this.musicWanted = false;
    this.musicPausedByPause = false;
  }

  /** Sorgente Web Audio unica per l'elemento Musica (la grafica di storpiatura). */
  mediaSource(element: HTMLAudioElement): MediaElementAudioSourceNode | undefined {
    const ctx = this.engine.context();
    if (!ctx) return undefined;
    let source = this.mediaSources.get(element);
    if (!source) {
      source = ctx.createMediaElementSource(element);
      this.mediaSources.set(element, source);
    }
    return source;
  }

  /** Pausa dell'anteprima (pulsante ASCOLTA/PAUSA): l'elemento resta pronto. */
  pausePreview(): void {
    this.previewPausedByPause = false;
    if (this.previewAudio) {
      try {
        this.previewAudio.pause();
      } catch {
        // niente da fermare
      }
    }
    this.previewPlaying.set(false);
    this.previewActive = false;
    this.applyBedLevel();
  }

  /** Ferma e dimentica l'anteprima: reveal, fine manche, cambio scena, stopAll. */
  stopPreview(): void {
    this.previewWantedUrl = null;
    this.previewPausedByPause = false;
    if (this.previewAudio) {
      try {
        this.previewAudio.pause();
        this.previewAudio.currentTime = 0;
      } catch {
        // elemento non pronto
      }
    }
    this.previewPlaying.set(false);
    this.previewActive = false;
    this.applyBedLevel();
  }

  private ensureSharedAudio(): HTMLAudioElement | undefined {
    if (typeof Audio === 'undefined') return undefined;
    if (!this.previewAudio) {
      const element = new Audio();
      element.preload = 'auto';
      element.volume = 0.85;
      element.addEventListener('ended', () => {
        if (!this.previewLoop) {
          this.previewPlaying.set(false);
          this.previewActive = false;
          this.applyBedLevel();
        }
      });
      element.addEventListener('error', () => {
        if (!this.previewActive) return;
        this.previewPlaying.set(false);
        this.previewActive = false;
        this.applyBedLevel();
      });
      this.previewAudio = element;
    }
    return this.previewAudio;
  }

  /** Sblocca l'elemento condiviso con una clip silenziosa durante il gesto. */
  private primeSharedAudio(): void {
    if (this.sharedAudioPrimed || this.previewActive || this.previewPlaying() || this.previewWantedUrl) return;
    const element = this.ensureSharedAudio();
    if (!element) return;
    this.sharedAudioPrimed = true;
    element.loop = false;
    element.src = SILENT_AUDIO_SRC;
    try {
      const started = element.play();
      if (started && typeof started.then === 'function') {
        void started.then(() => {
          if (!this.previewActive && !this.previewPlaying()) {
            element.pause();
            try {
              element.currentTime = 0;
            } catch {
              // niente
            }
          }
        }).catch(() => {
          this.sharedAudioPrimed = false;
        });
      }
    } catch {
      this.sharedAudioPrimed = false;
    }
  }

  private onFirstGesture(): void {
    this.unlocked.set(true);
    this.audioBlocked.set(false);
    this.audioBlockReason.set(null);
    if (this.previewWantedUrl && !this.previewPlaying() && !this.paused && this.audioEnabled()) {
      void this.playPreview(this.previewWantedUrl, { loop: this.previewLoop });
    } else if (this.musicWanted && this.musicAudio && this.musicAudio.paused
      && !this.paused && this.audioEnabled()) {
      void this.playMusic();
    } else if (this.clipWanted && this.clipAudio && this.clipAudio.paused
      && !this.paused && this.audioEnabled()) {
      void this.playClip();
    } else {
      this.primeSharedAudio();
    }
  }

  /** Sblocca anche gli elementi voce già creati con lo stesso gesto utente. */
  private primeVoiceElements(): void {
    for (const element of [this.musicAudio, this.clipAudio]) {
      if (!element || !element.paused) continue;
      try {
        const time = element.currentTime;
        const wasMuted = element.muted;
        element.muted = true;
        const started = element.play();
        const finish = () => {
          try {
            element.pause();
            element.currentTime = time;
          } catch {
            // elemento non pronto
          }
          element.muted = wasMuted;
        };
        if (started && typeof started.then === 'function') {
          void started.then(finish).catch(() => { element.muted = wasMuted; });
        } else {
          finish();
        }
      } catch {
        // il gesto non ha sbloccato questo elemento: si riprova al prossimo
      }
    }
  }

  /** Fiche appoggiata sul tavolo: un tick breve, non una fanfara. */
  playChip(): void {
    this.play('coins');
  }

  playBell(): void {
    this.play('bell');
  }

  playCorrect(): void {
    this.stopClock();
    this.play('correct');
  }

  playWrong(): void {
    this.play('wrong');
  }

  playApplause(): void {
    this.play('applause');
  }

  playRacketHit(): void {
    this.play('racket');
  }

  /** Caccia al tesoro: i suoni Game Boy, uno per momento della prova. */
  playCacciaScelta(): void {
    this.play('cacciaScelta');
  }

  playCacciaConferma(): void {
    this.play('cacciaConferma');
  }

  playCacciaPasso(variant = 0): void {
    this.play('cacciaPasso', variant);
  }

  playCacciaMuro(): void {
    this.play('cacciaMuro');
  }

  /** Il bip del caldo/freddo: il telefono decide il ritmo, non il volume. */
  playCacciaCaldo(): void {
    this.play('cacciaCaldo');
  }

  /** La variante è la taglia del tesoro: 50, 100 o 200 punti. */
  playCacciaTesoro(taglia: 50 | 100 | 200 = 50): void {
    this.play('cacciaTesoro', taglia === 200 ? 2 : taglia === 100 ? 1 : 0);
  }

  playCacciaX(): void {
    this.play('cacciaX');
  }

  playCacciaVia(): void {
    this.play('cacciaVia');
  }

  playCacciaUltimi10(): void {
    this.play('cacciaUltimi10');
  }

  playCacciaFine(): void {
    this.play('cacciaFine');
  }

  /**
   * Urti delle Biglie: biglia contro biglia, contro il muro e contro la
   * superficie. La superficie è sorda sui fondi morbidi, secca sui duri.
   */
  playMarbleHit(): void {
    this.play('marbleHit');
  }

  playMarbleWall(): void {
    this.play('marbleWall');
  }

  playMarbleSurface(soft = false): void {
    this.play(soft ? 'marbleSurfaceSoft' : 'marbleSurfaceHard');
  }

  playBombSiren(): void {
    this.play('bombSiren');
  }

  playBonusEntrance(type: string): void {
    const index = BONUS_ENTRANCE_TYPES.indexOf(type as (typeof BONUS_ENTRANCE_TYPES)[number]);
    this.play('bonusEntrance', index < 0 ? 0 : index);
  }

  playGong(): void {
    this.play('gong');
  }

  /**
   * Rullo da slot (T-6): un tick per ogni cambio di nome, il clack dello stop e
   * il jingle della scelta. La cadenza la decide la TV (`slot-roll.ts`), qui il
   * suono è sempre lo stesso: riparte con l'animazione e tace in pausa.
   */
  playSlotSpin(): void {
    this.play('slotSpin');
  }

  /**
   * Giradischi della Musica (T-2): la testina scende e si solleva. Stanno sotto
   * il brano e non lo coprono: volumi bassi e distanza minima di 1,5 s.
   */
  playMusicaScratchIn(): void {
    this.play('musicaScratchIn');
  }

  playMusicaScratchOut(): void {
    this.play('musicaScratchOut');
  }

  playSlotStop(): void {
    this.play('slotStop');
  }

  playSlotWin(): void {
    this.play('slotWin');
  }

  playTimeUp(): void {
    this.play('timeUp');
  }

  playReveal(): void {
    this.stopClock();
    this.play('reveal');
  }

  /**
   * Tick della roulette. `offsetSeconds` riprende il campione dal punto in cui
   * la pausa lo ha fermato; `restart` salta la distanza minima fra due eventi,
   * perché questa è una ripresa e non un secondo tick ravvicinato.
   */
  playRouletteTicks(_durationMs = 6750, offsetSeconds = 0, restart = false): void {
    this.play('rouletteTicks', 0, offsetSeconds, restart);
  }

  playRouletteLanding(): void {
    this.play('rouletteLanding');
  }

  playJoin(): void {
    this.play('join');
  }

  playTick(): void {
    if (!this.audioEnabled()) return;
    this.play('tick');
  }

  playCountdownTick(): void {
    this.play('countdownTick');
  }

  playFuse(): void {
    this.play('fuse');
  }

  playExplosion(): void {
    this.play('explosion');
  }

  playCountdownBong(): void {
    this.play('countdownBong');
  }

  playWhoosh(): void {
    this.play('whoosh');
  }

  playElimination(): void {
    this.play('elimination');
  }

  playPodium(): void {
    this.play('podium');
  }

  playDrumroll(_seconds = 2, _strength = 0.6): void {
    this.play('drumroll');
  }

  playRankReveal(position: number): void {
    this.play('rankReveal', position === 5 ? 0 : 1);
  }

  playPodiumReveal(position: number): void {
    this.play('podiumReveal', Math.max(0, Math.min(2, position - 1)));
  }

  /**
   * Accende il sottofondo del gioco: è un loop registrato, non più un tappeto
   * generato battuta per battuta. Il file resta in onda finché non cambia il
   * gioco (`setGameBed`) o la TV va in pausa (`stopAmbient`).
   */
  startAmbient(): void {
    if (!this.audioEnabled() || this.paused || !this.bedLoop) return;
    this.appliedBedLevel = this.bedGain();
    this.channels.setBed(this.channels.currentOwner, this.bedLoop.label, this.bedLoop.file);
    this.player.startBed(this.bedLoop.file, this.appliedBedLevel, BED_FADE_SECONDS);
  }

  /**
   * Cambia il sottofondo: il gioco appena partito porta la sua famiglia di
   * loop, con dissolvenza incrociata di 1,5 s. Stessa famiglia = nessuno
   * stacco, il file continua a girare. Musica e Time Buzzer chiedono il
   * silenzio: il loop in onda si spegne e non ne parte un altro.
   */
  setGameBed(gameType: string | null | undefined): void {
    this.gameType = gameType ?? null;
    this.musicBreath = false;
    // Un gioco nuovo apre senza domanda: la regola dei −6 dB riparte da zero.
    this.questionOpen = false;
    this.applyBed(bedForGame(gameType, this.act));
  }

  /**
   * Cambia la base d'atto: i giochi senza brano proprio (Quiz, Indovina chi,
   * Ruota, Timeline, Ultima Spiaggia) passano al file dell'atto con la solita
   * dissolvenza. Un gioco con il suo loop non si muove.
   */
  setActBed(act: number | null | undefined): void {
    this.act = act ?? null;
    this.applyBed(this.musicBreath ? actBed(this.act) : bedForGame(this.gameType, this.act));
    // Un atto nuovo porta i suoi file: base e giochi in memoria prima che servano.
    this.preloadAct(this.act);
  }

  /**
   * NF-02: pausa di respiro di Musica. Fra due brani il canale voce è muto e
   * risale il solo letto d'atto; il brano dopo riporta Musica nel silenzio con
   * `stopMusicBreath()`.
   */
  startMusicBreath(): void {
    if (this.musicBreath) return;
    this.musicBreath = true;
    this.applyBed(actBed(this.act));
  }

  stopMusicBreath(): void {
    if (!this.musicBreath) return;
    this.musicBreath = false;
    this.applyBed(bedForGame(this.gameType, this.act));
  }

  /**
   * Carica i sottofondi di un atto: la base e i loop dei giochi della
   * scaletta. I file finiscono nella cache del player (e in quella del service
   * worker), così il primo Quiz dell'atto non aspetta la fetch.
   */
  preloadAct(act: number | null | undefined): void {
    for (const bed of bedsForAct(act)) this.player.warmBed(bed.file);
  }

  /**
   * Domanda aperta o chiusa: con Quiz e Indovina chi la base d'atto scende di
   * altri 6 dB, per leggere le risposte senza alzare la voce. Negli altri
   * giochi non cambia nulla.
   */
  setQuestionActive(open: boolean): void {
    this.questionOpen = open;
    this.applyBedLevel();
  }

  /**
   * Sottofondo scelto per famiglia: classifica e podio non sono giochi, quindi
   * non passano dalla mappa dei tipi. Stessa famiglia = il file continua.
   */
  setBedLoop(id: BedLoopId): void {
    this.applyBed(BED_LOOPS[id]);
  }

  private applyBed(next: BedTrack | null): void {
    if ((next?.id ?? null) === (this.bedLoop?.id ?? null)) {
      // Stesso file: non riparte da capo, ma il livello può essere cambiato.
      this.applyBedLevel();
      return;
    }
    this.bedLoop = next;
    // In pausa il file si ricorda ma non parte: riparte alla ripresa.
    if (!this.audioEnabled() || this.paused) return;
    if (!next) {
      this.player.stopBed(BED_STOP_SECONDS);
      return;
    }
    this.appliedBedLevel = this.bedGain();
    this.player.startBed(next.file, this.appliedBedLevel, BED_FADE_SECONDS);
  }

  /** Volume del sottofondo: pieno, o 6 dB sotto con la domanda aperta, o −12 dB sotto l'anteprima. */
  private bedGain(): number {
    return BED_LEVEL
      * bedDuckGain(this.gameType, this.questionOpen)
      * (this.previewActive ? PREVIEW_BED_DUCK_GAIN : 1);
  }

  private applyBedLevel(): void {
    if (!this.bedLoop || !this.audioEnabled() || this.paused) return;
    const level = this.bedGain();
    if (Math.abs(level - this.appliedBedLevel) < 0.001) return;
    this.appliedBedLevel = level;
    this.player.setBedLevel(level, BED_DUCK_SECONDS);
  }

  stopAmbient(): void {
    this.channels.clearBed();
    this.player.stopBed(BED_STOP_SECONDS);
  }

  /**
   * Silenzio della regia: ferma quello che sta girando — battito, ticchettio,
   * rotolamento, sottofondo — e gli effetti già partiti, così «FERMA TUTTO» è
   * davvero tutto fermo. La pausa della TV resta un'altra cosa: quella zittisce
   * anche gli eventi nuovi e si toglie da sola alla ripresa.
   */
  stopAll(): void {
    this.stopPreview();
    this.stopMusicBreath();
    this.stopMusic();
    this.stopClip();
    this.stopSuspense(0.3);
    this.stopClock(0.3);
    this.stopMarbleBed(0.3);
    this.stopAmbient();
    this.player.stopOneShots();
  }

  toggleAudio(): void {
    this.audioEnabled.update((enabled) => !enabled);
    this.engine.setEnabled(this.audioEnabled());
    this.engine.applyGain();
    if (!this.audioEnabled()) {
      this.stopAll();
      this.stopAmbient();
      this.stopMarbleBed();
      return;
    }
    void this.unlock();
    this.startAmbient();
    this.playTick();
  }

  isEnabled(): boolean {
    return this.audioEnabled();
  }

  /**
   * Suona un evento del catalogo, con la sua distanza minima e la sua
   * rifinitura di volume. È il punto d'ingresso della regia audio: i metodi
   * storici restano per i chiamanti esistenti.
   */
  play(event: AudioEventId, variant = 0, offsetSeconds = 0, restart = false): boolean {
    if (!this.audioEnabled() || this.paused) return false;
    const definition = AUDIO_EVENTS[event];
    if (!definition) return false;

    const now = Date.now();
    const last = this.lastEventAt.get(event) ?? -Infinity;
    if (!restart && now - last < definition.minIntervalMs) return false;
    this.lastEventAt.set(event, now);

    this.engine.beginEventBus(definition.volume);
    if (!this.player.play(event, variant, offsetSeconds)) {
      console.warn(`[audio] nessun file per l'evento «${event}»`);
      return false;
    }
    // N-07b: il tick è un colpo singolo, non un loop; la diagnostica conta
    // questi colpi per vedere un ticchettio che resta acceso senza timer.
    if (event === 'tick') this.rememberTick(now);
    return true;
  }

  private readonly tickTimes: number[] = [];

  /** Ultimi colpi di ticchettio andati a segno (N-07b). */
  recentTicks(): readonly number[] {
    return this.tickTimes;
  }

  private rememberTick(at: number): void {
    this.tickTimes.push(at);
    if (this.tickTimes.length > 40) this.tickTimes.shift();
  }

  /** Volume generale 0–1, applicato al bus master senza click. */
  setMasterVolume(value: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 1));
    this.masterVolume.set(clamped);
    this.engine.setVolume(clamped);
  }

  /** Contesto condiviso: anche il Quiz musicale ci appende i suoi filtri. */
  context(): AudioContext | undefined {
    return this.engine.context();
  }

  /** Bus di uscita comune: ogni sorgente passa dal gain master. */
  output(): AudioNode | undefined {
    return this.engine.output();
  }

  /**
   * Riprende il contesto e l'elemento <audio> condiviso dopo un gesto utente o
   * al ritorno sulla scheda. Il gesto vale anche per gli effetti: si
   * decodificano qui, una volta sola. Restituisce true se l'audio è sbloccato.
   */
  async unlock(): Promise<boolean> {
    if (!this.previewWantedUrl) this.primeSharedAudio();
    this.primeVoiceElements();
    const contextOk = await this.engine.unlock();
    this.warmRoundEffects();
    if (!contextOk) {
      this.audioBlocked.set(true);
      this.audioBlockReason.set('NotAllowedError');
      return false;
    }
    this.unlocked.set(true);
    this.audioBlocked.set(false);
    this.audioBlockReason.set(null);
    if (this.previewWantedUrl && !this.previewPlaying() && !this.paused && this.audioEnabled()) {
      return this.playPreview(this.previewWantedUrl, { loop: this.previewLoop });
    }
    if (this.musicWanted && this.musicAudio && this.musicAudio.paused
      && !this.paused && this.audioEnabled()) {
      void this.playMusic();
    }
    if (this.clipWanted && this.clipAudio && this.clipAudio.paused
      && !this.paused && this.audioEnabled()) {
      void this.playClip();
    }
    return true;
  }

  private warmRoundEffects(): void {
    for (const event of WARM_EVENTS) {
      if (this.warmedEvents.has(event)) continue;
      this.warmedEvents.add(event);
      this.player.warm(event);
    }
    // Stessa idea per il riverbero della Musica: la risposta all'impulso è
    // fissa e a CPU 4× pesava un task lungo da ~100 ms al primo brano.
    const ctx = this.engine.context();
    if (ctx) preparaImpulsoStorpiatura(ctx);
  }
}

function previewErrorName(error: unknown): string {
  if (error && typeof error === 'object' && 'name' in error) {
    return String((error as { name?: unknown }).name ?? '');
  }
  return error instanceof Error ? error.name : '';
}
