import { vi } from 'vitest';
import { GameModeConfig } from '../../../shared/models/game-mode-type';
import { WheelOfFortuneMode } from './wheel-fortune.mode';
import { buildLetterOrder } from './wheel-letter-deck';

const PAYLOAD = { proverb: 'Chi va piano va sano e va lontano', hint: 'Un modo di dire' };

function setup() {
  const saved: Array<{ type: string; revision: number; state: any }> = [];
  const mode = new WheelOfFortuneMode();
  const config: GameModeConfig = {
    type: 'WHEEL_OF_FORTUNE',
    payload: PAYLOAD,
    gameId: 1,
    onTvCheckpoint: (checkpoint) => saved.push(checkpoint as any),
  };

  mode.setConfig(config);
  mode.initialize(PAYLOAD);

  return { mode, saved };
}

const TWO_PROVERBS = {
  proverb: 'Chi va piano va sano e va lontano',
  nextProverb: "L'abito non fa il monaco",
  hint: 'Due modi di dire',
};

function setupRound(payload: any, broadcasts: any[] = []) {
  const mode = new WheelOfFortuneMode();
  mode.setConfig({
    type: 'WHEEL_OF_FORTUNE',
    payload,
    gameId: 1,
    onTvCheckpoint: () => undefined,
    onBroadcast: (event) => broadcasts.push(event),
  });
  mode.initialize(payload);
  return mode;
}

/** Avvia il round e lascia passare i tre secondi di presentazione. */
async function startWithIntro(mode: WheelOfFortuneMode): Promise<void> {
  const started = mode.start();
  await vi.advanceTimersByTimeAsync(3000);
  await started;
}

describe('WheelOfFortuneMode — due manche per round (N-26)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('gioca due manche con due proverbi distinti e ±500 a manche', async () => {
    vi.useFakeTimers();
    const broadcasts: any[] = [];
    const mode = setupRound(TWO_PROVERBS, broadcasts);

    await startWithIntro(mode);
    const first = mode.getDisplayData();
    expect(first.manche).toBe(1);
    expect(first.mancheTotal).toBe(2);
    expect(mode.hasNextManche()).toBe(true);
    expect(mode.pointsFor(true, 0)).toBe(500);
    expect(mode.pointsFor(false, 0)).toBe(-500);

    mode.nextManche();
    // FF-06: la manche nuova riapre i telefoni, quindi chi aveva sbagliato
    // nella prima non resta bloccato anche qui.
    expect(broadcasts.at(-1)).toMatchObject({
      action: 'START_VOTING', type: 'WHEEL_OF_FORTUNE', manche: 2,
    });
    const second = mode.getDisplayData();
    expect(second.manche).toBe(2);
    expect(second.mancheTotal).toBe(2);
    expect(second.displayWords).not.toEqual(first.displayWords);
    expect(mode.hasNextManche()).toBe(false);
    expect(mode.getTimerValue()).toBe(mode.timerDuration);

    mode.cleanup();
  });

  it('la regia giudica sul proverbio della manche aperta', async () => {
    vi.useFakeTimers();
    const mode = setupRound(TWO_PROVERBS);

    await startWithIntro(mode);
    expect(mode.currentSolution()).toBe(TWO_PROVERBS.proverb);

    mode.nextManche();
    expect(mode.currentSolution()).toBe(TWO_PROVERBS.nextProverb);

    mode.cleanup();
  });

  it('se il tempo scade sulla prima manche passa alla seconda senza chiudere il round', async () => {
    vi.useFakeTimers();
    const mode = setupRound(TWO_PROVERBS);

    await startWithIntro(mode);
    await vi.advanceTimersByTimeAsync(mode.timerDuration * 1000 + 1000);

    expect(mode.getDisplayData().manche).toBe(2);
    expect(mode.isRevealed()).toBe(false);

    mode.cleanup();
  });

  it('con un solo proverbio il round resta di una manche', async () => {
    vi.useFakeTimers();
    const mode = setupRound(PAYLOAD);

    await startWithIntro(mode);
    expect(mode.getDisplayData().mancheTotal).toBe(1);
    expect(mode.hasNextManche()).toBe(false);

    mode.cleanup();
  });
});

describe('WheelOfFortuneMode — ripresa dopo un refresh della TV', () => {
  it('salva lettere uscite e punto del mazzo nel checkpoint', async () => {
    vi.useFakeTimers();
    const { mode, saved } = setup();

    await startWithIntro(mode);
    expect(saved.at(-1)?.state).toMatchObject({ letters: [], letterIndex: 0 });

    vi.advanceTimersByTime(1000);
    const afterFirst = saved.at(-1)!;
    expect(afterFirst.state.letters).toHaveLength(1);
    expect(afterFirst.state.letterIndex).toBe(1);
    expect(afterFirst.state.order).toHaveLength(buildLetterOrder(PAYLOAD.proverb).length);

    mode.cleanup();
    vi.useRealTimers();
  });

  it('riapre lo stesso mazzo e le stesse lettere al refresh', () => {
    const { mode } = setup();
    const order = ['C', 'H', 'I', 'A'];

    mode.restore(30, { revision: 4, state: { order, letterIndex: 2, letters: ['C', 'H'] } });

    const data = mode.getDisplayData();
    expect(data.revealedCount).toBe(2);
    expect(data.displayWords[0]).toEqual(['C', 'h', '_']);
    expect(mode.getTimerValue()).toBe(30);
    expect(mode.canBuzz()).toBe(true);

    mode.cleanup();
  });

  it('scarta lettere che non sono nella frase', () => {
    const { mode } = setup();

    mode.restore(20, { revision: 5, state: { order: ['Z', 'A'], letterIndex: 9, letters: ['Z', 'A'] } });

    const data = mode.getDisplayData();
    expect(data.revealedCount).toBe(1);
    expect(data.displayWords[0]).toEqual(['_', '_', '_']);

    mode.cleanup();
  });

  it('non si rompe con un checkpoint senza stato utile', () => {
    const { mode } = setup();

    mode.restore(10, { revision: 6, state: { order: 'nope', letters: null, letterIndex: 'x' } });

    expect(mode.getDisplayData().revealedCount).toBe(0);
    expect(mode.isRevealed()).toBe(false);

    mode.cleanup();
  });
});
