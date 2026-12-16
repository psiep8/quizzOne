/** Finestra utile di un loop: il silenzio di testa e di coda resta fuori. */
export interface LoopWindow {
  /** Primo campione da suonare, in secondi dall'inizio del file. */
  start: number;
  /** Campione dopo l'ultimo da suonare, in secondi dall'inizio del file. */
  end: number;
  /** Durata effettiva del giro, in secondi. */
  duration: number;
}

export interface LoopWindowOptions {
  /** Sotto questa soglia il campione è silenzio. */
  silenceDb?: number;
  /** Quanto cercare all'interno del segnale per la giunzione migliore. */
  guardSeconds?: number;
  /** Sotto questa durata la finestra non è credibile: si usa il file intero. */
  minSeconds?: number;
}

/**
 * Trova il primo e l'ultimo campione sopra la soglia. I loop della serata sono
 * già incrociati sul confine del file, ma alcuni hanno una testa o una coda
 * muta: `AudioBufferSourceNode` riavvolge il file intero e quel silenzio si
 * sente a ogni giro. La finestra restituita si usa come `loopStart`/`loopEnd`.
 *
 * La guardia non allarga la finestra nel silenzio: cerca la coppia di campioni
 * con il salto minore dentro i primi e gli ultimi 20 ms di segnale. Così il
 * punto di loop resta sul segnale e la giunzione non fa click.
 */
export function findLoopWindow(
  channels: readonly Float32Array[],
  sampleRate: number,
  options: LoopWindowOptions = {},
): LoopWindow {
  const length = channels.length
    ? Math.min(...channels.map((channel) => channel.length))
    : 0;
  if (length === 0 || sampleRate <= 0) return { start: 0, end: 0, duration: 0 };

  // -40 dB comprende anche le code scese a -43 dB, che si sentono come un
  // buco ma non sono campioni a zero.
  const silenceDb = options.silenceDb ?? -40;
  const guard = Math.max(0, Math.floor((options.guardSeconds ?? 0.02) * sampleRate));
  const minSeconds = Math.max(0, options.minSeconds ?? 0.25);
  const threshold = 10 ** (silenceDb / 20);

  let first = -1;
  let last = -1;
  for (let index = 0; index < length && first < 0; index += 1) {
    for (const channel of channels) {
      if (Math.abs(channel[index]) > threshold) {
        first = index;
        break;
      }
    }
  }
  if (first < 0) return { start: 0, end: length / sampleRate, duration: length / sampleRate };

  for (let index = length - 1; index >= first && last < 0; index -= 1) {
    for (const channel of channels) {
      if (Math.abs(channel[index]) > threshold) {
        last = index;
        break;
      }
    }
  }

  // I punti restano dentro [first, last]: la guardia è una finestra di
  // ricerca verso l'interno, non un margine che riporta il silenzio.
  const maxStart = Math.min(last - 1, first + guard);
  const minEnd = Math.max(first + 1, last - guard);
  // La ricerca esaustiva della giunzione costa guardia² campioni (≈780k a 44,1
  // kHz, decine di ms sul thread della TV a ogni avvio del sottofondo). Si
  // cerca prima su una griglia grossa e poi si raffina intorno al minimo:
  // stesso salto, circa cento volte meno campioni.
  let startIndex = first;
  let lastIndex = last;
  let seamJump = Number.POSITIVE_INFINITY;
  let seamLength = -1;
  const consider = (start: number, end: number): void => {
    let jump = 0;
    for (const channel of channels) {
      const difference = Math.abs(channel[start] - channel[end]);
      if (difference > jump) jump = difference;
    }
    const length = end - start;
    if (jump < seamJump - 1e-9 || (jump <= seamJump + 1e-9 && length > seamLength)) {
      seamJump = jump;
      seamLength = length;
      startIndex = start;
      lastIndex = end;
    }
  };
  const step = Math.max(1, Math.ceil(guard / 64));
  for (let start = first; start <= maxStart; start += step) {
    for (let end = Math.max(start + 1, minEnd); end <= last; end += step) {
      consider(start, end);
    }
  }
  const fromStart = Math.max(first, startIndex - step + 1);
  const toStart = Math.min(maxStart, startIndex + step - 1);
  const fromEnd = Math.max(first + 1, minEnd, lastIndex - step + 1);
  const toEnd = Math.min(last, lastIndex + step - 1);
  for (let start = fromStart; start <= toStart; start += 1) {
    for (let end = Math.max(start + 1, fromEnd); end <= toEnd; end += 1) {
      consider(start, end);
    }
  }

  const endIndex = lastIndex + 1;
  const duration = (endIndex - startIndex) / sampleRate;
  if (duration < minSeconds) {
    return { start: 0, end: length / sampleRate, duration: length / sampleRate };
  }
  return {
    start: startIndex / sampleRate,
    end: endIndex / sampleRate,
    duration,
  };
}
