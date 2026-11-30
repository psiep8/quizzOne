import { buildPaperConfetti } from './paper-confetti';

function value(style: string, name: string): string {
  const match = style.match(new RegExp(`${name}:([^;]+)`));
  if (!match) throw new Error(`manca ${name} in ${style}`);
  return match[1]!;
}

describe('buildPaperConfetti', () => {
  it('costruisce ritagli deterministici: stesso seme, stessi coriandoli', () => {
    const first = buildPaperConfetti();
    const second = buildPaperConfetti();

    expect(first).toHaveLength(28);
    expect(second).toEqual(first);
    expect(first.map((scrap) => scrap.index)).toEqual([...Array(28).keys()]);
  });

  it('resta dentro la copertina e usa solo i token del tema', () => {
    const palette = ['var(--acid)', 'var(--tomato)', 'var(--mustard)', 'var(--cobalt)', 'var(--mint)'];

    for (const scrap of buildPaperConfetti()) {
      const x = Number.parseFloat(value(scrap.style, '--x'));
      const y = Number.parseFloat(value(scrap.style, '--y'));
      const width = Number.parseFloat(value(scrap.style, '--w'));
      const height = Number.parseFloat(value(scrap.style, '--h'));

      expect(x).toBeGreaterThanOrEqual(4);
      expect(x).toBeLessThanOrEqual(96);
      expect(y).toBeGreaterThanOrEqual(6);
      expect(y).toBeLessThanOrEqual(72);
      // Ritagli piccoli: carta, non coriandoli da carnevale.
      expect(width).toBeGreaterThanOrEqual(5);
      expect(width).toBeLessThanOrEqual(9);
      expect(height).toBeGreaterThan(width);
      expect(height).toBeLessThanOrEqual(16);
      expect(palette).toContain(value(scrap.style, '--c').trim());
    }
  });

  it('riempie un colore diverso per ogni ritaglio della palette', () => {
    const used = new Set(buildPaperConfetti().map((scrap) => value(scrap.style, '--c').trim()));
    expect(used.size).toBe(5);
  });

  it('accetta un numero diverso di ritagli', () => {
    expect(buildPaperConfetti(8)).toHaveLength(8);
  });
});
