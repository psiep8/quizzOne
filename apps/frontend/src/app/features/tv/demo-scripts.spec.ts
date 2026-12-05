import { BONUS_TYPES } from '../../shared/enums/bonus-type';
import { scoringRuleFor } from '../../shared/models/scoring-rules';
import { scheduledModes } from '../../shared/schedule';
import { DEMO_BEAT_MS, DEMO_ORDER, DEMO_SCRIPTS, demoScriptFor } from './demo-scripts';
import { DEMO_STAGES } from './demo/demo-stages';

/** Righe e parole: la demo si guarda da tre metri, non si legge da vicino. */
const MAX_LINES = 3;
const MAX_WORDS = 10;

function textOf(key: string): string {
  const script = DEMO_SCRIPTS[key];
  return [
    script.title,
    ...script.beats.flatMap((beat) => beat.caption),
    ...script.points.map((row) => `${row.label} ${row.value}`),
    script.presenter,
    script.note,
  ].join(' ');
}

function numbersIn(value: string): string[] {
  return (value.match(/\d+/g) ?? []).filter((digits) => digits !== '0');
}

describe('demo scripts', () => {
  it('copre l’introduzione, ogni gioco della scaletta e ogni bonus', () => {
    const expected = ['INTRO', ...scheduledModes(), ...BONUS_TYPES.map((type) => `BONUS_${type}`)];

    expect([...DEMO_ORDER].sort()).toEqual([...expected].sort());
    expect(DEMO_ORDER).not.toContain('BONUS_BASKET');
    for (const key of expected) {
      expect(demoScriptFor(key), `demo mancante: ${key}`).not.toBeNull();
      expect(DEMO_STAGES[key], `scene mancanti: ${key}`).toBeTruthy();
    }
    expect(new Set(DEMO_ORDER).size).toBe(DEMO_ORDER.length);
  });

  it('ogni gioco e ogni bonus hanno le tre battute GUARDA / TOCCA / PUNTI', () => {
    for (const key of DEMO_ORDER) {
      const script = DEMO_SCRIPTS[key];
      if (script.kind === 'INTRO') {
        expect(script.beats, key).toHaveLength(5);
        continue;
      }
      expect(script.beats.map((beat) => beat.kind), key).toEqual(['GUARDA', 'TOCCA', 'PUNTI']);
      for (const beat of script.beats) {
        expect(beat.caption.length, `${key} ${beat.kind}`).toBeGreaterThan(0);
        expect(beat.caption.length, `${key} ${beat.kind}`).toBeLessThanOrEqual(MAX_LINES);
        for (const line of beat.caption) {
          expect(line.trim(), `${key} ${beat.kind}`).not.toBe('');
          expect(line.trim().split(/\s+/).length, `${key} ${beat.kind}: «${line}»`)
            .toBeLessThanOrEqual(MAX_WORDS);
        }
        expect(beat.ms, `${key} ${beat.kind}`).toBeGreaterThanOrEqual(4_000);
      }
      expect(script.beats[0].ms).toBe(DEMO_BEAT_MS.GUARDA);
      expect(script.beats[1].ms).toBe(DEMO_BEAT_MS.TOCCA);
      expect(script.beats[2].ms).toBe(DEMO_BEAT_MS.PUNTI);
    }
  });

  it('le tre cifre dei punti vengono da SCORING_RULES, non da un numero a mano', () => {
    for (const key of DEMO_ORDER) {
      const script = DEMO_SCRIPTS[key];
      if (script.kind === 'INTRO') {
        expect(script.points).toEqual([]);
        continue;
      }
      const rule = scoringRuleFor(key);
      expect(rule, `regola mancante: ${key}`).not.toBeNull();
      expect(script.points.map((row) => row.label), key).toEqual(['GIUSTO', 'SBAGLIATO', 'NON RISPOSTA']);
      expect(script.points.map((row) => row.tone), key).toEqual(['good', 'bad', 'neutral']);

      const prose = `${rule!.correct} ${rule!.wrong} ${rule!.missed} ${rule!.note}`;
      for (const row of script.points) {
        if (row.value === 'PREMIO') {
          expect(rule!.correct.toLowerCase(), key).toContain('premio');
          continue;
        }
        for (const digits of numbersIn(row.value)) {
          expect(prose, `${key}: ${row.value} non compare nella regola`)
            .toContain(digits);
        }
      }
    }
  });

  it('la Caccia ha solo tesori in positivo, dai 100 ai 500', () => {
    const caccia = DEMO_SCRIPTS['BONUS_CACCIA'];
    expect(caccia).toBeTruthy();
    expect(caccia.kind).toBe('BONUS');
    expect(caccia.points[0].value).toBe('+500');
    expect(caccia.points[1].value).toBe('0');
    expect(textOf('BONUS_CACCIA')).toContain('cinquecento');
  });

  it('il Casino è a sette manche, non a cinque [D-3]', () => {
    const casino = DEMO_SCRIPTS['BONUS_CASINO'];
    expect(casino).toBeTruthy();
    expect(casino.title).toContain('7');
    expect(textOf('BONUS_CASINO')).toContain('sette manche');
    expect(casino.points[0].value).toBe('+1500');
  });

  it('non nomina più il Blackjack, il Casino a 5 manche o il sette e mezzo come «.5»', () => {
    for (const key of DEMO_ORDER) {
      const text = textOf(key);
      expect(text.toLowerCase(), key).not.toContain('blackjack');
      expect(text.toLowerCase(), key).not.toContain('casino 5 manche');
      expect(text, key).not.toContain('.5');
    }
  });

  it('il copione del presentatore non finisce nel sottotitolo pubblico', () => {
    for (const key of DEMO_ORDER) {
      const script = DEMO_SCRIPTS[key];
      const captions = script.beats.flatMap((beat) => beat.caption).join(' ');
      expect(script.presenter.trim(), key).not.toBe('');
      expect(captions, key).not.toContain(script.presenter);
      expect(captions.toLowerCase(), key).not.toContain('copione');
    }
  });
});
