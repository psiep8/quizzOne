import { BONUS_TYPES } from '../../shared/enums/bonus-type';
import { scoringRuleFor } from '../../shared/models/scoring-rules';
import { scheduledModes } from '../../shared/schedule';
import { DEMO_ORDER, DEMO_SCRIPTS, demoScriptFor } from './demo-scripts';

describe('demo scripts', () => {
  it('covers the intro, every scheduled mode and every bonus', () => {
    const expected = ['INTRO', ...scheduledModes(), ...BONUS_TYPES.map((type) => `BONUS_${type}`)];

    expect([...DEMO_ORDER].sort()).toEqual([...expected].sort());
    expect(DEMO_ORDER).not.toContain('BONUS_BASKET');
    for (const key of expected) {
      expect(demoScriptFor(key), `demo mancante: ${key}`).not.toBeNull();
    }
  });

  it('does not repeat a demo in the recommended order', () => {
    expect(new Set(DEMO_ORDER).size).toBe(DEMO_ORDER.length);
  });

  it('shows three cards for the Quiz and four to six scenes for the other demos [N-53]', () => {
    expect(DEMO_SCRIPTS['QUIZ'].scenes).toHaveLength(3);
    for (const [key, script] of Object.entries(DEMO_SCRIPTS)) {
      if (key === 'QUIZ') continue;
      expect(script.scenes.length, key).toBeGreaterThanOrEqual(4);
      expect(script.scenes.length, key).toBeLessThanOrEqual(6);
    }
  });

  it('reads every score row from SCORING_RULES', () => {
    for (const [key, script] of Object.entries(DEMO_SCRIPTS)) {
      if (script.kind === 'INTRO') {
        expect(script.scoring).toEqual([]);
        continue;
      }

      const rule = scoringRuleFor(key);
      expect(rule, `regola mancante: ${key}`).not.toBeNull();
      expect(script.scoring, key).toEqual([
        { label: 'Corretto', value: rule!.correct, tone: 'good' },
        { label: 'Sbagliato', value: rule!.wrong, tone: 'bad' },
        { label: 'Non risposta', value: rule!.missed, tone: 'neutral' },
      ]);
    }
  });

  it('spiega fiches, copertura e penalità nella demo Azzardo [N-39]', () => {
    const script = demoScriptFor('AZZARDO');
    expect(script).not.toBeNull();
    const text = [script!.ruleLine, ...script!.scenes.flatMap((scene) => scene.lines)].join(' ');

    expect(text).toContain('dodici fiches');
    expect(text).toContain('tutte puntate');
    expect(text).toContain('×0,67');
    expect(text).toContain('non puntate');
    expect(text).toContain('500 punti');
    expect(text).toContain('450');
    expect(text).toContain('400');
  });

  it('spiega i tre formati della Timeline [N-23]', () => {
    const script = demoScriptFor('TIMELINE');
    expect(script).not.toBeNull();
    const text = [script!.ruleLine, ...script!.scenes.flatMap((scene) => scene.lines)].join(' ');

    expect(text).toContain('4 eventi');
    expect(text).toContain('6 eventi');
    expect(text).toContain('8 eventi');
    expect(text).toContain('+200');
    expect(text).toContain('+300');
    expect(text).toContain('+400');
    expect(text).toContain('−200');
  });

  it('has a real example scene in every game and bonus demo', () => {
    for (const script of Object.values(DEMO_SCRIPTS)) {
      if (script.kind === 'INTRO' || script.key === 'QUIZ') continue;

      expect(script.scenes[4].kicker).toBe('ESEMPIO');
      expect(script.scenes[4].lines.length).toBeGreaterThan(0);
    }
  });
});
