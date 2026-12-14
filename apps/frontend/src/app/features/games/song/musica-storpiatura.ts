/**
 * Musica — curva di storpiatura del brano.
 *
 * <p>La curva è pura: dato il tempo ascoltato restituisce i valori che il grafo
 * Web Audio deve assumere. I parametri di regia stanno tutti qui; il componente
 * non ha numeri sparsi. La degradazione è solo nel player: i file della banca
 * non vengono modificati.</p>
 *
 * <p>La catena è: delay modulato → waveshaper → lowshelf → lowpass → dry +
 * convolver → compressore. Il tempo è cumulativo fra le riprese dello stesso
 * brano; al reveal il grafo salta subito alla curva pulita.</p>
 */

export interface CurvaStorpiatura {
  fc: number;
  q: number;
  shelfDb: number;
  wet: number;
  wobble: number;
  drive: number;
}

export const STORPIATURA = {
  /**
   * M-1: taglio iniziale. FF-02b: 650 Hz, non 450: a 450 il brano restava
   * cupo per tutti gli otto secondi forti e non si riconosceva. La banda utile
   * è 650–700 Hz; la curva e i tempi non cambiano.
   */
  FC_START: 650,
  /** Taglio a metà curva, dopo i primi otto secondi. */
  FC_MID: 3500,
  /** Taglio a fine curva: il brano è aperto. */
  FC_END: 18000,
  Q_START: 1.6,
  Q_MID: 0.9,
  Q_END: 0.7,
  SHELF_START_DB: 9,
  SHELF_MID_DB: 8,
  SHELF_OPEN_DB: 3,
  SHELF_END_DB: 0,
  WET_START: 0.65,
  WET_MID: 0.6,
  WET_OPEN: 0.18,
  WET_END: 0,
  DRIVE_START: 4,
  DRIVE_MID: 3,
  DRIVE_OPEN: 1,
  DRIVE_END: 0,
  /** M-2: fine della fase forte. */
  FORTE_SECONDS: 8,
  /** Fine della salita graduale. */
  OPEN_SECONDS: 20,
  /** M-3: qui il brano è pulito. */
  CLEAN_SECONDS: 28,
  TOTAL_SECONDS: 30,
  /** Rampe minime per ogni cambio: niente click. */
  RAMP_SECONDS: 0.02,
  /** Il reveal deve essere pulito subito. */
  REVEAL_RAMP_SECONDS: 0.15,
  /** Ondeggiamento: ritardo base, frequenza e profondità. */
  DELAY_SECONDS: 0.012,
  WOBBLE_HZ: 0.7,
  WOBBLE_DEPTH_SECONDS: 0.006,
  /** Riverbero sintetico: 1,8 s, coda filtrata a 2,5 kHz. */
  REVERB_SECONDS: 1.8,
  REVERB_TONE_HZ: 2500,
  REVERB_DECAY: 2.8,
  /**
   * Compensazione di livello: la fase forte esalta bassi e riverbero, quindi
   * va abbassata rispetto alla coda pulita. Senza questo il file caldo della
   * banca arriva a fondo scala e taglia.
   */
  LIVELLO_FORTE_DB: -9,
  LIVELLO_PULITA_DB: -2,
  /** Effetti accendibili singolarmente dalla regia. */
  EFFETTI: {
    lowpass: true,
    lowshelf: true,
    reverb: true,
    wobble: true,
    saturazione: true,
  },
  /** La storpiatura si spegne con `?storpiatura=0`. */
  URL_PARAM: 'storpiatura',
} as const;

export const CURVA_PULITA: CurvaStorpiatura = {
  fc: STORPIATURA.FC_END,
  q: STORPIATURA.Q_END,
  shelfDb: STORPIATURA.SHELF_END_DB,
  wet: STORPIATURA.WET_END,
  wobble: 0,
  drive: STORPIATURA.DRIVE_END,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * progress;
}

/**
 * Funzione pura della curva. `tempoAscoltato` è in secondi dall'inizio del
 * brano, non della fase: una ripresa a 4 s riparte da 4 s.
 */
export function curvaStorpiatura(tempoAscoltato: number): CurvaStorpiatura {
  const raw = Number(tempoAscoltato);
  const t = clamp(Number.isFinite(raw) ? raw : 0, 0, STORPIATURA.TOTAL_SECONDS);

  if (t < STORPIATURA.FORTE_SECONDS) {
    const p = t / STORPIATURA.FORTE_SECONDS;
    return {
      fc: STORPIATURA.FC_START,
      q: STORPIATURA.Q_START,
      shelfDb: lerp(STORPIATURA.SHELF_START_DB, STORPIATURA.SHELF_MID_DB, p),
      wet: lerp(STORPIATURA.WET_START, STORPIATURA.WET_MID, p),
      wobble: 1,
      drive: lerp(STORPIATURA.DRIVE_START, STORPIATURA.DRIVE_MID, p),
    };
  }

  if (t < STORPIATURA.OPEN_SECONDS) {
    const p = (t - STORPIATURA.FORTE_SECONDS)
      / (STORPIATURA.OPEN_SECONDS - STORPIATURA.FORTE_SECONDS);
    return {
      fc: STORPIATURA.FC_START * Math.pow(STORPIATURA.FC_MID / STORPIATURA.FC_START, p),
      q: lerp(STORPIATURA.Q_START, STORPIATURA.Q_MID, p),
      shelfDb: lerp(STORPIATURA.SHELF_MID_DB, STORPIATURA.SHELF_OPEN_DB, p),
      wet: lerp(STORPIATURA.WET_MID, STORPIATURA.WET_OPEN, p),
      wobble: 1 - p,
      drive: lerp(STORPIATURA.DRIVE_MID, STORPIATURA.DRIVE_OPEN, p),
    };
  }

  if (t < STORPIATURA.CLEAN_SECONDS) {
    const p = (t - STORPIATURA.OPEN_SECONDS)
      / (STORPIATURA.CLEAN_SECONDS - STORPIATURA.OPEN_SECONDS);
    // La saturazione si spegne prima della fine, come nella tabella §2.
    const drive = t < 26 ? lerp(STORPIATURA.DRIVE_OPEN, 0, (t - STORPIATURA.OPEN_SECONDS) / 6) : 0;
    return {
      fc: STORPIATURA.FC_MID * Math.pow(STORPIATURA.FC_END / STORPIATURA.FC_MID, p),
      q: lerp(STORPIATURA.Q_MID, STORPIATURA.Q_END, p),
      shelfDb: lerp(STORPIATURA.SHELF_OPEN_DB, STORPIATURA.SHELF_END_DB, p),
      wet: lerp(STORPIATURA.WET_OPEN, STORPIATURA.WET_END, p),
      wobble: 0,
      drive,
    };
  }

  return { ...CURVA_PULITA };
}

/** `?storpiatura=0` spegne l'effetto per una prova o un'emergenza in sala. */
export function storpiaturaDaUrl(search: string): boolean {
  return new URLSearchParams(search || '').get(STORPIATURA.URL_PARAM) !== '0';
}

function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

function curvaTanh(drive: number): Float32Array<ArrayBuffer> {
  const punti = 2048;
  const curva = new Float32Array(new ArrayBuffer(punti * Float32Array.BYTES_PER_ELEMENT));
  const normalizza = Math.tanh(drive);
  for (let i = 0; i < punti; i += 1) {
    const x = (i / (punti - 1)) * 2 - 1;
    curva[i] = Math.tanh(drive * x) / normalizza;
  }
  return curva;
}

/** Riverbero sintetico deterministico: rumore che decade, filtrato a 2,5 kHz. */
function rispostaImpulso(ctx: BaseAudioContext, canali = 2): AudioBuffer {
  const frames = Math.max(1, Math.floor(ctx.sampleRate * STORPIATURA.REVERB_SECONDS));
  const buffer = ctx.createBuffer(canali, frames, ctx.sampleRate);
  const alpha = 1 - Math.exp((-2 * Math.PI * STORPIATURA.REVERB_TONE_HZ) / ctx.sampleRate);
  let seme = 0x51ed270b;
  const random = () => {
    seme = (seme * 1664525 + 1013904223) >>> 0;
    return seme / 0x100000000;
  };
  for (let channel = 0; channel < canali; channel += 1) {
    const data = buffer.getChannelData(channel);
    let filtrato = 0;
    for (let i = 0; i < frames; i += 1) {
      const t = i / frames;
      const bianco = random() * 2 - 1;
      filtrato += alpha * (bianco - filtrato);
      data[i] = filtrato * Math.pow(1 - t, STORPIATURA.REVERB_DECAY);
    }
    // Un paio di riflessioni iniziali rendono il riverbero meno uniforme.
    [0.012, 0.029, 0.051].forEach((secondi, indice) => {
      const at = Math.floor(secondi * ctx.sampleRate) + channel * 11;
      if (at < frames) data[at] += (indice % 2 ? -1 : 1) * (0.38 - indice * 0.08);
    });
  }
  return buffer;
}

/**
 * La risposta all'impulso costa 1,8 s di campioni per canale e non cambia mai:
 * si genera una volta per contesto. Il primo gesto della TV la scalda con
 * `preparaImpulsoStorpiatura`, così la scena Musica non la paga nel frame
 * d'ingresso (N-10b).
 */
const impulsi = new WeakMap<BaseAudioContext, AudioBuffer>();

export function preparaImpulsoStorpiatura(ctx: BaseAudioContext): AudioBuffer {
  const cache = impulsi.get(ctx);
  if (cache) return cache;
  const buffer = rispostaImpulso(ctx);
  impulsi.set(ctx, buffer);
  return buffer;
}

export interface StatoStorpiatura {
  attiva: boolean;
  /** Tempo vero del brano sull'orologio audio, non quello mostrato in scena. */
  tempo: number;
  fc: number;
  q: number;
  shelfDb: number;
  wet: number;
  wobble: number;
  drive: number;
}

/**
 * Grafo Web Audio della storpiatura. Può vivere su AudioContext o
 * OfflineAudioContext: i test possono costruire lo stesso percorso.
 */
export class StorpiaturaGrafo {
  readonly attiva: boolean;
  readonly delay?: DelayNode;
  readonly wobbleOsc?: OscillatorNode;
  readonly wobbleGain?: GainNode;
  readonly shaper?: WaveShaperNode;
  readonly satDry?: GainNode;
  readonly satWet?: GainNode;
  readonly shelf?: BiquadFilterNode;
  readonly lowpass?: BiquadFilterNode;
  readonly dry?: GainNode;
  readonly convolver?: ConvolverNode;
  readonly wet?: GainNode;
  readonly trim?: GainNode;

  private readonly ctx: BaseAudioContext;
  private readonly input: AudioNode;
  private readonly output: AudioNode;
  private readonly nodi: AudioNode[] = [];
  private origineDa = 0;
  private origineQuando = 0;
  private origina = false;

  constructor(
    ctx: BaseAudioContext,
    input: AudioNode,
    output: AudioNode,
    attiva = true,
  ) {
    this.ctx = ctx;
    this.input = input;
    this.output = output;
    this.attiva = Boolean(attiva);
    if (!this.attiva) {
      input.connect(output);
      return;
    }

    const delay = ctx.createDelay(0.05);
    delay.delayTime.value = STORPIATURA.DELAY_SECONDS;
    this.delay = delay;
    this.nodi.push(delay);

    const wobbleOsc = ctx.createOscillator();
    wobbleOsc.frequency.value = STORPIATURA.WOBBLE_HZ;
    const wobbleGain = ctx.createGain();
    wobbleGain.gain.value = STORPIATURA.WOBBLE_DEPTH_SECONDS;
    wobbleOsc.connect(wobbleGain);
    wobbleGain.connect(delay.delayTime);
    wobbleOsc.start();
    this.wobbleOsc = wobbleOsc;
    this.wobbleGain = wobbleGain;
    this.nodi.push(wobbleOsc, wobbleGain);

    const shaper = ctx.createWaveShaper();
    shaper.curve = curvaTanh(4);
    shaper.oversample = '4x';
    this.shaper = shaper;
    this.nodi.push(shaper);

    const satDry = ctx.createGain();
    const satWet = ctx.createGain();
    this.satDry = satDry;
    this.satWet = satWet;
    this.nodi.push(satDry, satWet);

    const shelf = ctx.createBiquadFilter();
    shelf.type = 'lowshelf';
    shelf.frequency.value = 120;
    this.shelf = shelf;
    this.nodi.push(shelf);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = STORPIATURA.FC_START;
    lowpass.Q.value = STORPIATURA.Q_START;
    this.lowpass = lowpass;
    this.nodi.push(lowpass);

    const dry = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = preparaImpulsoStorpiatura(ctx);
    convolver.normalize = true;
    const wet = ctx.createGain();
    this.dry = dry;
    this.convolver = convolver;
    this.wet = wet;
    this.nodi.push(dry, convolver, wet);

    const trim = ctx.createGain();
    trim.gain.value = dbToGain(STORPIATURA.LIVELLO_FORTE_DB);
    this.trim = trim;
    this.nodi.push(trim);

    input.connect(delay);
    delay.connect(satDry).connect(shelf);
    delay.connect(shaper).connect(satWet).connect(shelf);
    shelf.connect(lowpass);
    lowpass.connect(dry).connect(trim);
    lowpass.connect(convolver).connect(wet).connect(trim);
    trim.connect(output);

    this.setValori(curvaStorpiatura(0), ctx.currentTime);
  }

  /** Programma l'intera curva a partire dal tempo ascoltato. */
  programma(daSecondi: number, quando = this.ctx.currentTime): void {
    if (!this.attiva) return;
    const da = clamp(Number(daSecondi) || 0, 0, STORPIATURA.TOTAL_SECONDS);
    this.origineDa = da;
    this.origineQuando = quando;
    this.origina = true;
    this.cancella(quando);
    this.setValori(curvaStorpiatura(da), quando);

    const punti = new Set<number>();
    for (let t = da + 0.25; t < STORPIATURA.TOTAL_SECONDS; t += 0.25) {
      punti.add(Math.round(t * 1000) / 1000);
    }
    [STORPIATURA.FORTE_SECONDS, STORPIATURA.OPEN_SECONDS, 26, STORPIATURA.CLEAN_SECONDS]
      .filter((t) => t > da)
      .forEach((t) => punti.add(t));
    for (const t of [...punti].sort((a, b) => a - b)) {
      this.rampaVerso(curvaStorpiatura(t), quando + (t - da));
    }
  }

  /** Reveal: curva pulita in 150 ms, senza lasciare il brano ovattato. */
  rivela(quando = this.ctx.currentTime): void {
    if (!this.attiva) return;
    this.cancella(quando);
    this.rampaVerso(CURVA_PULITA, quando + STORPIATURA.REVEAL_RAMP_SECONDS);
  }

  /** Punto della curva all'orologio audio: la scena può mostrare un tempo vecchio. */
  offsetAudio(): number {
    if (!this.origina) return 0;
    const passato = this.ctx.currentTime - this.origineQuando;
    return clamp(this.origineDa + passato, 0, STORPIATURA.TOTAL_SECONDS);
  }

  stato(): StatoStorpiatura {
    if (!this.attiva) {
      return {
        attiva: false,
        tempo: 0,
        fc: STORPIATURA.FC_END,
        q: STORPIATURA.Q_END,
        shelfDb: 0,
        wet: 0,
        wobble: 0,
        drive: 0,
      };
    }
    return {
      attiva: true,
      tempo: this.offsetAudio(),
      fc: this.lowpass?.frequency.value ?? STORPIATURA.FC_START,
      q: this.lowpass?.Q.value ?? STORPIATURA.Q_START,
      shelfDb: this.shelf?.gain.value ?? STORPIATURA.SHELF_START_DB,
      wet: this.wet?.gain.value ?? STORPIATURA.WET_START,
      wobble: (this.wobbleGain?.gain.value ?? 0) / STORPIATURA.WOBBLE_DEPTH_SECONDS,
      drive: (this.satWet?.gain.value ?? 0) * STORPIATURA.DRIVE_START,
    };
  }

  disconnetti(): void {
    try {
      this.wobbleOsc?.stop();
    } catch {
      // già fermo
    }
    this.input.disconnect();
    this.output.disconnect();
    for (const nodo of this.nodi) {
      try {
        nodo.disconnect();
      } catch {
        // già scollegato
      }
    }
  }

  private cancella(quando: number): void {
    const parametri = this.parametri(curvaStorpiatura(0));
    for (const { param } of parametri) {
      param.cancelScheduledValues(quando);
      param.setValueAtTime(param.value, quando);
    }
  }

  private setValori(curva: CurvaStorpiatura, quando: number): void {
    for (const { param, value } of this.parametri(curva)) {
      param.cancelScheduledValues(quando);
      param.setValueAtTime(value, quando);
    }
  }

  private rampaVerso(curva: CurvaStorpiatura, quando: number): void {
    for (const { param, value, esponenziale } of this.parametri(curva)) {
      if (esponenziale && param.value > 0 && value > 0) {
        param.exponentialRampToValueAtTime(value, quando);
      } else {
        param.linearRampToValueAtTime(value, quando);
      }
    }
  }

  private parametri(curva: CurvaStorpiatura): Array<{
    param: AudioParam;
    value: number;
    esponenziale?: boolean;
  }> {
    const driveMix = clamp(curva.drive / STORPIATURA.DRIVE_START, 0, 1);
    const apertura = clamp(
      Math.log(curva.fc / STORPIATURA.FC_START)
        / Math.log(STORPIATURA.FC_END / STORPIATURA.FC_START),
      0,
      1,
    );
    const livello = dbToGain(lerp(
      STORPIATURA.LIVELLO_FORTE_DB,
      STORPIATURA.LIVELLO_PULITA_DB,
      apertura,
    ));
    return [
      { param: this.lowpass!.frequency, value: curva.fc, esponenziale: true },
      { param: this.lowpass!.Q, value: curva.q },
      { param: this.shelf!.gain, value: curva.shelfDb },
      { param: this.wet!.gain, value: curva.wet },
      { param: this.dry!.gain, value: 1 - curva.wet * 0.35 },
      { param: this.wobbleGain!.gain, value: curva.wobble * STORPIATURA.WOBBLE_DEPTH_SECONDS },
      { param: this.satWet!.gain, value: driveMix },
      { param: this.satDry!.gain, value: 1 - driveMix },
      { param: this.trim!.gain, value: livello },
    ];
  }
}
