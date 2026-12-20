import { vi } from 'vitest';
import { ImageBlurMode } from './image-blur.mode';

describe('ImageBlurMode', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('svela un indizio ogni quindici secondi, con il contatore che avanza', async () => {
    vi.useFakeTimers();

    const mode = new ImageBlurMode();
    mode.setConfig({
      type: 'IMAGE_BLUR',
      payload: {},
      gameId: 1,
      activePlayers: ['Anna'],
    });
    mode.initialize({
      imageUrl: 'https://image.example/sophia.jpg',
      correctAnswer: 'Sophia Loren',
      clues: ['attrice italiana', 'premio Oscar', 'nata a Roma'],
    });

    await mode.start();

    const first = mode.getDisplayData();
    expect(first.clue).toBe('attrice italiana');
    expect(first.clueIndex).toBe(1);
    expect(first.clueTotal).toBe(3);

    await vi.advanceTimersByTimeAsync(15000);
    expect(mode.getDisplayData().clue).toBe('premio Oscar');
    expect(mode.getDisplayData().clueIndex).toBe(2);

    await vi.advanceTimersByTimeAsync(15000);
    expect(mode.getDisplayData().clue).toBe('nata a Roma');
    expect(mode.getDisplayData().clueIndex).toBe(3);

    mode.cleanup();
  });

  it('porta le misure della foto nei dati della TV, zero se mancano', () => {
    const mode = new ImageBlurMode();
    mode.setConfig({ type: 'IMAGE_BLUR', payload: {}, gameId: 1, activePlayers: ['Anna'] });
    mode.initialize({
      imageUrl: 'https://image.example/brando.jpg',
      correctAnswer: 'Marlon Brando',
      imageWidth: 330,
      imageHeight: 455,
    });

    expect(mode.getDisplayData().imageWidth).toBe(330);
    expect(mode.getDisplayData().imageHeight).toBe(455);

    const senzaMisure = new ImageBlurMode();
    senzaMisure.setConfig({ type: 'IMAGE_BLUR', payload: {}, gameId: 1, activePlayers: ['Anna'] });
    senzaMisure.initialize({ imageUrl: 'x', correctAnswer: 'A' });

    expect(senzaMisure.getDisplayData().imageWidth).toBe(0);
    expect(senzaMisure.getDisplayData().imageHeight).toBe(0);
  });

  it('toglie più sfocatura nei primi secondi, senza svelare subito', async () => {
    vi.useFakeTimers();

    const mode = new ImageBlurMode();
    mode.setConfig({
      type: 'IMAGE_BLUR',
      payload: {},
      gameId: 1,
      activePlayers: ['Anna'],
    });
    mode.initialize({
      imageUrl: 'https://image.example/sophia.jpg',
      correctAnswer: 'Sophia Loren',
      clues: ['attrice italiana'],
    });

    await mode.start();
    expect(mode.getDisplayData().blurAmount).toBe(40);

    await vi.advanceTimersByTimeAsync(10000);
    const early = mode.getDisplayData().blurAmount;
    expect(early).toBeLessThan(30);
    expect(early).toBeGreaterThan(20);

    await vi.advanceTimersByTimeAsync(50000);
    expect(mode.getDisplayData().blurAmount).toBe(0);

    mode.cleanup();
  });

  it('precarica la foto della manche successiva a round avviato', async () => {
    vi.useFakeTimers();
    const srcs: string[] = [];
    vi.stubGlobal('Image', class {
      set src(value: string) {
        srcs.push(value);
      }
    });
    const manches = [
      { manche: 1, correctAnswer: 'Einstein', imageUrl: '/a.jpg', clues: ['fisico tedesco'] },
      { manche: 2, correctAnswer: 'Mina', imageUrl: '/b.jpg', clues: ['cantante italiana'] },
    ];
    const mode = new ImageBlurMode();
    mode.setConfig({ type: 'IMAGE_BLUR', payload: { manches }, gameId: 1, activePlayers: ['Anna'] });
    mode.initialize({ manches });
    // Non durante l'ingresso in scena: la decodifica della foto dopo
    // arriverebbe nel frame di montaggio.
    expect(srcs).not.toContain('/b.jpg');
    const started = mode.start();
    await vi.advanceTimersByTimeAsync(10_000);
    await started;
    expect(srcs).toContain('/b.jpg');
    vi.unstubAllGlobals();
    mode.cleanup();
  });

  it('dura quarantacinque secondi per manche', () => {
    const mode = new ImageBlurMode();

    expect(mode.timerDuration).toBe(45);
  });

  it('quattro manche, una per ambito, da 500 punti e il telefono che si riarma', () => {
    vi.useFakeTimers();
    const manches = [
      { manche: 1, ambito: 1, categoryLabel: 'Arte, Letteratura, Storia, Scienza', points: 500, correctAnswer: 'Einstein', imageUrl: '/a.jpg', clues: ['fisico tedesco'] },
      { manche: 2, ambito: 2, categoryLabel: 'Musica', points: 500, correctAnswer: 'Mina', imageUrl: '/b.jpg', clues: ['cantante italiana'] },
      { manche: 3, ambito: 3, categoryLabel: 'Cinema, TV, Spettacolo, Attualità', points: 500, correctAnswer: 'Sophia Loren', imageUrl: '/c.jpg', clues: ['attrice italiana'] },
      { manche: 4, ambito: 4, categoryLabel: 'Sport, Motori', points: 500, correctAnswer: 'Muhammad Ali', imageUrl: '/d.jpg', clues: ['pugile statunitense'] },
    ];
    const mode = new ImageBlurMode();
    mode.setConfig({ type: 'IMAGE_BLUR', payload: { manches }, gameId: 1, activePlayers: ['Anna'] });
    mode.initialize({ manches });

    expect(mode.getDisplayData()).toMatchObject({
      manche: 1, mancheTotal: 4, categoryLabel: 'Arte, Letteratura, Storia, Scienza', manchePoints: 500,
    });
    expect(mode.hasNextManche()).toBe(true);
    expect(mode.pointsFor(true, 0)).toBe(500);

    mode.nextManche();
    expect(mode.getDisplayData()).toMatchObject({ manche: 2, categoryLabel: 'Musica', manchePoints: 500 });

    mode.nextManche();
    expect(mode.getDisplayData()).toMatchObject({ manche: 3, categoryLabel: 'Cinema, TV, Spettacolo, Attualità', manchePoints: 500 });

    mode.nextManche();
    expect(mode.getDisplayData()).toMatchObject({ manche: 4, categoryLabel: 'Sport, Motori', manchePoints: 500 });
    expect(mode.hasNextManche()).toBe(false);

    mode.cleanup();
  });

  it('scala i punti della manche sul tempo rimasto', () => {
    const mode = new ImageBlurMode();
    const manches = [{ manche: 1, points: 500, correctAnswer: 'Einstein', clues: ['fisico'] }];
    mode.setConfig({ type: 'IMAGE_BLUR', payload: { manches }, gameId: 1 });
    mode.initialize({ manches });

    expect(mode.pointsFor(true, 22_500)).toBe(250);
    expect(mode.pointsFor(false, 22_500)).toBe(-250);

    mode.cleanup();
  });
});

describe('ImageBlurMode — ripresa dopo un refresh della TV', () => {
  const payload = {
    imageUrl: 'https://image.example/sophia.jpg',
    correctAnswer: 'Sophia Loren',
    clues: ['attrice italiana', 'premio Oscar', 'nata a Roma', 'ha fatto coppia con Mastroianni'],
  };

  function setup() {
    const saved: Array<{ type: string; revision: number; state: any }> = [];
    const mode = new ImageBlurMode();
    mode.setConfig({
      type: 'IMAGE_BLUR',
      payload,
      gameId: 1,
      activePlayers: ['Anna'],
      onTvCheckpoint: (checkpoint) => saved.push(checkpoint as any),
    });
    mode.initialize(payload);
    return { mode, saved };
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('salva il punto della sfocatura e l’indizio raggiunto', async () => {
    vi.useFakeTimers();
    const { mode, saved } = setup();

    await mode.start();
    expect(saved.at(-1)?.state).toMatchObject({ blurElapsedSeconds: 0, clueIndex: 0 });

    await vi.advanceTimersByTimeAsync(15000);
    expect(saved.at(-1)?.state).toMatchObject({ clueIndex: 1 });
    expect(saved.at(-1)?.state.blurElapsedSeconds).toBeGreaterThan(0);

    mode.cleanup();
  });

  it('riprende dal punto salvato, non dall’inizio', () => {
    const { mode } = setup();

    mode.restore(40, {
      revision: 7,
      state: { blurElapsedSeconds: 8, clueIndex: 1, savedAt: Date.now() },
    });

    const data = mode.getDisplayData();
    expect(data.blurAmount).toBeLessThan(40);
    expect(data.blurAmount).toBeGreaterThan(0);
    expect(data.clueIndex).toBe(2);
    expect(data.clue).toBe('premio Oscar');
    expect(data.correctAnswer).toBeNull();
    expect(mode.getTimerValue()).toBe(40);
    expect(mode.canBuzz()).toBe(true);

    mode.cleanup();
  });

  it('col tempo passato dal salvataggio la sfocatura va avanti', () => {
    const { mode } = setup();

    mode.restore(30, {
      revision: 8,
      state: { blurElapsedSeconds: 10, clueIndex: 1, savedAt: Date.now() - 20_000 },
    });

    const data = mode.getDisplayData();
    expect(data.blurAmount).toBeLessThan(30);
    expect(data.clueIndex).toBeGreaterThanOrEqual(3);

    mode.cleanup();
  });

  it('senza stato utile riparte dall’inizio, senza errori', () => {
    const { mode } = setup();

    mode.restore(45, { revision: 9, state: { blurElapsedSeconds: 'x', clueIndex: null } });

    const data = mode.getDisplayData();
    expect(data.blurAmount).toBe(40);
    expect(data.clueIndex).toBe(1);

    mode.cleanup();
  });
});

describe('ImageBlurMode — pausa e reveal', () => {
  const payload = {
    imageUrl: 'https://image.example/sophia.jpg',
    correctAnswer: 'Sophia Loren',
    clues: ['attrice italiana'],
  };

  function setup() {
    const mode = new ImageBlurMode();
    mode.setConfig({ type: 'IMAGE_BLUR', payload, gameId: 1, activePlayers: ['Anna'] });
    mode.initialize(payload);
    return mode;
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('dopo la pausa il telefono può di nuovo prenotarsi', async () => {
    const mode = setup();
    await mode.start();

    mode.pause();
    mode.resume();

    expect(mode.canBuzz()).toBe(true);
    mode.cleanup();
  });

  it('il reveal porta il nome di chi ha indovinato e la risposta', async () => {
    const mode = setup();
    await mode.start();

    mode.handleBuzz('Anna');
    mode.confirmCorrect('Anna');

    const data = mode.getDisplayData();
    expect(data.revealedBy).toBe('Anna');
    expect(data.correctAnswer).toBe('Sophia Loren');
    expect(data.blurAmount).toBe(0);

    mode.cleanup();
  });

  it('a fine tempo senza vincitore svela comunque la risposta con la foto nitida', async () => {
    vi.useFakeTimers();
    const saved: any[] = [];
    const manches = [
      { manche: 1, imageUrl: '/a.jpg', correctAnswer: 'Sophia Loren', clues: ['attrice'], points: 500 },
      { manche: 2, imageUrl: '/b.jpg', correctAnswer: 'Mina', clues: ['cantante'], points: 500 },
    ];
    const mode = new ImageBlurMode();
    mode.setConfig({
      type: 'IMAGE_BLUR', payload: { manches }, gameId: 1, activePlayers: ['Anna'],
      onTvCheckpoint: (checkpoint) => saved.push(checkpoint),
    });
    mode.initialize({ manches });
    await mode.start();

    await vi.advanceTimersByTimeAsync(46_000);

    expect(mode.isRevealed()).toBe(true);
    expect(mode.getDisplayData()).toMatchObject({
      manche: 1,
      correctAnswer: 'Sophia Loren',
      revealedBy: null,
      blurAmount: 0,
    });
    expect(mode.canBuzz()).toBe(false);
    expect(saved.at(-1)?.state).toMatchObject({ phase: 'reveal', revealedBy: null, mancheIndex: 0 });

    mode.nextManche();
    expect(saved.at(-1)?.state).toMatchObject({ phase: 'play', revealedBy: null, mancheIndex: 1 });
    mode.cleanup();
  });

  it('salva il reveal nel checkpoint e la ripresa rimostra foto e nome senza riaprire il timer', async () => {
    vi.useFakeTimers();
    const saved: any[] = [];
    const payload = { imageUrl: '/a.jpg', correctAnswer: 'Sophia Loren', clues: ['attrice'], points: 500 };
    const first = new ImageBlurMode();
    first.setConfig({
      type: 'IMAGE_BLUR', payload, gameId: 1, activePlayers: ['Anna'],
      onTvCheckpoint: (checkpoint) => saved.push(checkpoint),
    });
    first.initialize(payload);
    await first.start();
    first.handleBuzz('Anna');
    first.confirmCorrect('Anna');
    expect(saved.at(-1)?.state).toMatchObject({ phase: 'reveal', revealedBy: 'Anna' });

    const restored = new ImageBlurMode();
    const timerEnd = vi.fn();
    restored.setConfig({
      type: 'IMAGE_BLUR', payload, gameId: 1, activePlayers: ['Anna'], onTimerEnd: timerEnd,
    });
    restored.initialize(payload);
    restored.restore(12, { revision: 2, state: saved.at(-1).state });

    expect(restored.isRevealed()).toBe(true);
    expect(restored.getDisplayData()).toMatchObject({
      correctAnswer: 'Sophia Loren',
      revealedBy: 'Anna',
      blurAmount: 0,
    });
    expect(restored.getTimerValue()).toBe(0);
    expect(restored.canBuzz()).toBe(false);
    restored.pause();
    restored.resume();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(timerEnd).not.toHaveBeenCalled();
    expect(restored.getDisplayData().correctAnswer).toBe('Sophia Loren');

    restored.cleanup();
    first.cleanup();
  });

  it('la ripresa in reveal senza vincitore mostra la manche salvata e nessun vincitore', () => {
    const manches = [
      { manche: 1, correctAnswer: 'Sophia Loren', imageUrl: '/c.jpg', clues: ['a'] },
      { manche: 2, correctAnswer: 'Mina', imageUrl: '/d.jpg', clues: ['b'] },
    ];
    const mode = new ImageBlurMode();
    mode.setConfig({ type: 'IMAGE_BLUR', payload: { manches }, gameId: 1, activePlayers: ['Anna'] });
    mode.initialize({ manches });

    mode.restore(20, {
      revision: 3,
      state: {
        phase: 'reveal', revealedBy: null, mancheIndex: 1,
        blurElapsedSeconds: 45, clueIndex: 3, savedAt: Date.now(),
      },
    });

    expect(mode.isRevealed()).toBe(true);
    expect(mode.getDisplayData()).toMatchObject({
      manche: 2,
      correctAnswer: 'Mina',
      revealedBy: null,
      blurAmount: 0,
    });
    expect(mode.getTimerValue()).toBe(0);
    expect(mode.canBuzz()).toBe(false);
    mode.cleanup();
  });
});

describe('ImageBlurMode — la domanda apre e chiude il sottofondo', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('chiude al buzz e riapre se la risposta è sbagliata', async () => {
    vi.useFakeTimers();
    const changes: boolean[] = [];
    const payload = {
      imageUrl: 'https://image.example/sophia.jpg',
      correctAnswer: 'Sophia Loren',
      clues: ['attrice italiana'],
    };
    const mode = new ImageBlurMode();
    mode.setConfig({
      type: 'IMAGE_BLUR',
      payload,
      gameId: 1,
      activePlayers: ['Anna'],
      onQuestionOpenChange: (open) => changes.push(open),
    });
    mode.initialize(payload);

    await mode.start();
    expect(changes).toEqual([true]);

    // Prenotazione: da qui si risponde, la base d'atto torna piena.
    mode.handleBuzz('Anna');
    expect(changes).toEqual([true, false]);

    // Risposta sbagliata: il round riprende e la domanda è di nuovo aperta.
    mode.confirmWrong('Anna');
    expect(changes).toEqual([true, false, true]);

    mode.cleanup();
  });
});
