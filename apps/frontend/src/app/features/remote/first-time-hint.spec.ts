import { describe, expect, it } from 'vitest';
import { firstTimeHint, manualKeyFor } from './first-time-hint';
import { demoScriptFor } from '../tv/demo-scripts';

describe('firstTimeHint — riga dalla stessa fonte della demo', () => {
  it('usa la battuta TOCCA del copione, non testo inventato', () => {
    const script = demoScriptFor('QUIZ');
    const touch = script?.beats.find((beat) => beat.kind === 'TOCCA');
    expect(touch).toBeDefined();
    expect(firstTimeHint('QUIZ')).toBe(touch!.caption.join(' '));
  });

  it('senza gioco o senza demo non inventa una riga', () => {
    expect(firstTimeHint(null)).toBeNull();
    expect(firstTimeHint('NON_ESISTE')).toBeNull();
  });
});

describe('manualKeyFor — pagina di manuale del round', () => {
  it('i giochi puntano alla propria scheda', () => {
    expect(manualKeyFor('QUIZ')).toBe('QUIZ');
    expect(manualKeyFor('MUSIC')).toBe('MUSIC');
  });

  it('Sette e Mezzo porta al bonus dopo l’atto 2', () => {
    expect(manualKeyFor('SETTE_E_MEZZO')).toBe('BONUS_SETTE_E_MEZZO');
    expect(manualKeyFor('BONUS_KARAOKE')).toBe('BONUS_KARAOKE');
  });

  it('un round senza scheda non apre il manuale', () => {
    expect(manualKeyFor('NON_ESISTE')).toBeNull();
    expect(manualKeyFor(null)).toBeNull();
  });
});
