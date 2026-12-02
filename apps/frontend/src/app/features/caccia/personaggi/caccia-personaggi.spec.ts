import { describe, expect, it } from 'vitest';

import {
  CACCIA_TEMA_DEFAULT,
  generePersonaggio,
  personaggioUrl,
  temaPersonaggio,
} from './caccia-personaggi';

describe('Caccia — personaggi', () => {
  it('donna e uomo usano fogli diversi dello stesso tema', () => {
    expect(personaggioUrl('palata', 'neon-cyberpunk', 'donna'))
      .toBe('/assets/treasure-hunt/palata/personaggi/neon-cyberpunk-donna.png');
    expect(personaggioUrl('palata', 'neon-cyberpunk', 'uomo'))
      .toBe('/assets/treasure-hunt/palata/personaggi/neon-cyberpunk-uomo.png');
  });

  it('un tema assente non rompe il disegno: resta il tema di partenza', () => {
    expect(temaPersonaggio(undefined)).toBe(CACCIA_TEMA_DEFAULT);
    expect(temaPersonaggio('  ')).toBe(CACCIA_TEMA_DEFAULT);
    expect(temaPersonaggio(' arctic-noir ')).toBe('arctic-noir');
  });

  it('un genere sconosciuto non inventa una terza sagoma', () => {
    expect(generePersonaggio('donna')).toBe('donna');
    expect(generePersonaggio('altro')).toBe('uomo');
  });
});
