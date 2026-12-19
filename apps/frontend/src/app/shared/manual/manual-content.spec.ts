import { BONUS_TYPES } from '../enums/bonus-type';
import { scheduledModes } from '../schedule';
import { MANUAL_BONUSES, MANUAL_ENTRIES, MANUAL_GAMES, MANUAL_SECTIONS } from './manual-content';

describe('manual content', () => {
  it('has a card for every mode in the schedule', () => {
    const keys = MANUAL_GAMES.map((entry) => entry.key).sort();
    const expected = scheduledModes().sort();

    expect(keys).toEqual(expected);
  });

  it('has a card for every bonus', () => {
    const keys = MANUAL_BONUSES.map((entry) => entry.key).sort();

    expect(keys).toEqual(BONUS_TYPES.map((type) => `BONUS_${type}`).sort());
  });

  it('does not duplicate entries', () => {
    const keys = MANUAL_ENTRIES.map((entry) => entry.key);

    expect(new Set(keys).size).toBe(keys.length);
  });

  it('keeps every score row tied to the real scoring rules', () => {
    for (const entry of MANUAL_ENTRIES) {
      expect(entry.scoring.correct.length).toBeGreaterThan(0);
      expect(entry.scoring.wrong.length).toBeGreaterThan(0);
      expect(entry.scoring.missed.length).toBeGreaterThan(0);
      expect(entry.scoring.note.length).toBeGreaterThan(0);
    }
  });

  it('spiega fiches, copertura e penalità dell’Azzardo [N-39]', () => {
    const entry = MANUAL_ENTRIES.find((item) => item.key === 'AZZARDO');
    expect(entry).toBeDefined();
    const text = [entry!.summary, entry!.objective, ...entry!.phone, entry!.tip].join(' ');

    expect(text).toContain('12 fiches');
    expect(text).toContain('tutte');
    expect(text).toContain('12/12');
    expect(text).toContain('1,5 secondi');
    expect(text).toContain('ANNULLA');
    expect(text).not.toContain('CONFERMA LA PUNTATA');
    expect(text).toContain('×0,67');
    expect(text).toContain('500 punti');
    expect(text).toContain('450');
    expect(text).toContain('400');
    expect(text).toContain('4+4+4');
  });

  it('spiega i tre formati della Timeline [N-23]', () => {
    const entry = MANUAL_GAMES.find((item) => item.key === 'TIMELINE');
    expect(entry).toBeDefined();
    const text = [entry!.summary, entry!.objective, ...entry!.phone, entry!.tip, entry!.scoring.note].join(' ');

    expect(text).toContain('4 eventi');
    expect(text).toContain('6 eventi');
    expect(text).toContain('8 eventi');
    expect(text).toContain('+200');
    expect(text).toContain('+300');
    expect(text).toContain('+400');
    expect(text).toContain('−200');
  });

  it('writes the real numbers in the generated general sections', () => {
    const lines = MANUAL_SECTIONS.flatMap((section) => section.lines).join(' ');

    expect(lines).toContain('40 round');
    expect(lines).toContain('5 atti da 8');
    expect(lines).toContain('atto 1 KARAOKE');
    expect(lines).not.toContain('BASKET');
    expect(MANUAL_BONUSES.map((entry) => entry.key)).not.toContain('BONUS_BASKET');
  });
});
