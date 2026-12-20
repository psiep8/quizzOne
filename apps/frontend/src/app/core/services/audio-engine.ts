import { createRoom } from './audio-dsp';

/**
 * Grafo audio della serata: un solo contesto, un master, il bus della TV con
 * la coda di stanza e il bus dell'evento in corso.
 *
 * Non conosce gli eventi né i file: chi suona passa da `out()` e chi cambia
 * volume passa da `applyGain()`. Così TV, telefono e tappeti condividono lo
 * stesso volume e lo stesso muto.
 */
export class AudioEngine {
  private contextNode?: AudioContext;
  private masterNode?: GainNode;
  private tvNode?: GainNode;
  private roomNode?: GainNode;
  private wetNode?: GainNode;
  private dryNode?: GainNode;
  private enabled = true;
  private volume = 1;
  /**
   * Il contesto nasce dopo un gesto dell'utente, oppure subito sulla TV: il
   * Launcher apre il browser con `--autoplay-policy=no-user-gesture-required`,
   * quindi lì può partire anche senza tocco. In un browser normale resta
   * sospeso finché non arriva un gesto.
   */
  private contextAllowed = false;
  /** La TV sta suonando: un controllo periodico riprende il contesto sospeso. */
  private watch = false;
  private monitor?: ReturnType<typeof setInterval>;
  private stateHandler?: (state: string) => void;
  private resumeInFlight?: Promise<void>;

  /** Contesto condiviso: anche il Quiz musicale ci appende i suoi filtri. */
  context(): AudioContext | undefined {
    return this.ensure();
  }

  /** Bus di uscita comune: ogni sorgente passa dal gain master. */
  output(): AudioNode | undefined {
    this.ensure();
    return this.masterNode;
  }

  master(): GainNode | undefined {
    this.ensure();
    return this.masterNode;
  }

  /** Destinazione dei suoni di sala: master più coda di stanza. */
  room(ctx: AudioContext): AudioNode {
    return this.tvNode ?? ctx.destination;
  }

  /**
   * Bus di un singolo evento: porta il volume del catalogo su tutte le voci
   * dell'evento, coda compresa. Un bus per riproduzione, così le code già
   * programmate non cambiano volume quando l'evento successivo comincia.
   */
  beginEventBus(volume: number): void {
    const ctx = this.ensure();
    if (!ctx || !this.masterNode) return;
    const wet = ctx.createGain();
    wet.gain.value = Math.max(0, Math.min(2, volume));
    wet.connect(this.room(ctx));
    const dry = ctx.createGain();
    dry.gain.value = Math.max(0, Math.min(2, volume));
    dry.connect(this.masterNode);
    this.wetNode = wet;
    this.dryNode = dry;
    // Le code più lunghe del catalogo non superano i venti secondi.
    window.setTimeout(() => {
      try {
        wet.disconnect();
        dry.disconnect();
      } catch {
        // già scollegati
      }
    }, 25000);
  }

  /** Uscita dell'evento in corso: bagnata (sala) o asciutta (telefono). */
  out(ctx: AudioContext, wet = true): AudioNode {
    const bus = wet ? this.wetNode : this.dryNode;
    if (bus) return bus;
    return wet ? this.room(ctx) : this.masterNode ?? ctx.destination;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  setVolume(volume: number): void {
    this.volume = volume;
    this.applyGain();
  }

  applyGain(): void {
    const ctx = this.contextNode;
    const master = this.masterNode;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(this.enabled ? this.volume : 0, now + 0.03);
  }

  /** Chiamato quando cambia lo stato reale dell'AudioContext (anche `none`). */
  setStateHandler(handler?: (state: string) => void): void {
    this.stateHandler = handler;
    handler?.(this.contextNode?.state ?? 'none');
  }

  /**
   * PP-08: la TV tiene il contesto audio in riproduzione senza dipendere dalla
   * visibilità. Il controllo periodico e `statechange` riprendono con resume()
   * un contesto suspended/interrupted; qui non si chiama mai suspend().
   */
  watchPlayback(): void {
    this.watch = true;
    // Sulla TV il contesto può nascere senza gesto (Launcher con autoplay
    // policy): se il browser lo rifiuta resta sospeso e si ritenta.
    this.contextAllowed = true;
    const ctx = this.ensure();
    this.startMonitor();
    if (ctx && this.isPausedState(ctx.state)) void this.resumeContext(ctx);
    this.applyGain();
  }

  stopWatch(): void {
    this.watch = false;
    if (this.monitor !== undefined) {
      clearInterval(this.monitor);
      this.monitor = undefined;
    }
  }

  /**
   * Riprende il contesto dopo un gesto utente o al ritorno sulla scheda.
   * Restituisce true se il contesto è pronto (o non esiste un AudioContext da
   * riprendere), false se il browser lo tiene ancora sospeso.
   */
  async unlock(): Promise<boolean> {
    this.contextAllowed = true;
    const ctx = this.ensure();
    if (!ctx) return true;
    if (this.isPausedState(ctx.state)) {
      await this.resumeContext(ctx);
    }
    this.applyGain();
    return ctx.state === 'running';
  }

  /**
   * Primo gesto utile: sblocca il contesto una volta e poi si toglie. Il
   * chiamante può approfittare dello stesso gesto per scaldare i suoi suoni
   * (`onFirstGesture`): la TV ci decodifica gli effetti del rullo (N-10b).
   */
  armUnlock(onFirstGesture?: () => void): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!(window.AudioContext || (window as any).webkitAudioContext)) return;

    const unlock = () => {
      void this.unlock().then(() => {
        onFirstGesture?.();
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
        window.removeEventListener('touchstart', unlock, true);
      });
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('touchstart', unlock, true);

    document.addEventListener('visibilitychange', () => {
      // PP-08: la visibilità non decide più l'audio. Questo richiamo serve solo
      // al telefono/browser normale per ritentare lo sblocco già tentato.
      if (document.visibilityState === 'visible' && this.contextAllowed) {
        void this.unlock();
      }
    });
  }

  private isPausedState(state: string): boolean {
    return state === 'suspended' || state === 'interrupted';
  }

  /** Una sola resume() per volta: tante chiamate in volo non servono. */
  private resumeContext(ctx: AudioContext): Promise<void> {
    if (!this.isPausedState(ctx.state)) return Promise.resolve();
    if (this.resumeInFlight) return this.resumeInFlight;
    let attempt: Promise<void>;
    try {
      attempt = Promise.resolve(ctx.resume())
        .catch(() => undefined)
        .finally(() => {
          if (this.resumeInFlight === attempt) this.resumeInFlight = undefined;
          this.emitState();
        });
    } catch {
      return Promise.resolve();
    }
    this.resumeInFlight = attempt;
    return attempt;
  }

  private startMonitor(): void {
    if (this.monitor !== undefined) return;
    // 500 ms: il controllo periodico riprende il contesto entro 1 s anche se
    // il browser non manda `statechange` o lo manda in ritardo.
    this.monitor = setInterval(() => {
      const ctx = this.contextNode;
      if (!this.watch || !ctx || !this.isPausedState(ctx.state)) return;
      void this.resumeContext(ctx);
    }, 500);
  }

  private emitState(): void {
    this.stateHandler?.(this.contextNode?.state ?? 'none');
  }

  private attachStateListener(ctx: AudioContext): void {
    ctx.addEventListener('statechange', () => {
      this.emitState();
      // Ogni evento statechange con contesto sospeso/interrotto prova subito
      // resume(), senza aspettare il prossimo controllo periodico.
      if (this.watch && this.isPausedState(ctx.state)) {
        void this.resumeContext(ctx);
      }
    });
  }

  private ensure(): AudioContext | undefined {
    // Senza un gesto (o senza la TV che ha chiesto watchPlayback) il contesto
    // non nasce: nei browser normali resterebbe sospeso e in console arriverebbe
    // l'avviso dell'autoplay a ogni pagina.
    if (!this.contextAllowed) return undefined;
    try {
      if (!this.contextNode) {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        if (!Ctx) return undefined;
        this.contextNode = new Ctx();
        this.masterNode = this.contextNode.createGain();
        this.masterNode.gain.value = this.enabled ? this.volume : 0;
        this.masterNode.connect(this.contextNode.destination);
        // La TV suona in una stanza: coda discreta, il telefono resta asciutto.
        this.roomNode = createRoom(this.contextNode, this.masterNode, {
          seconds: 1.25,
          mix: 0.14,
          tone: 4800,
        });
        this.tvNode = this.contextNode.createGain();
        this.tvNode.connect(this.masterNode);
        this.tvNode.connect(this.roomNode);
        this.attachStateListener(this.contextNode);
        this.emitState();
      }
      if (this.isPausedState(this.contextNode.state) && !this.resumeInFlight) {
        // La TV ritenta da sola; fuori dalla TV aspetta unlock()/guardia.
        if (this.watch) void this.resumeContext(this.contextNode);
      }
      return this.contextNode;
    } catch {
      return undefined;
    }
  }
}
