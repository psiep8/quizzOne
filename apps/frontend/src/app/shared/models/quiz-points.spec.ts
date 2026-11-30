import { describe, expect, it } from 'vitest';

import { quizManchePoints } from './quiz-points';

describe('Quiz — quote delle quattro manches', () => {
  it('i cinque mix della banca valgono le quote concordate', () => {
    expect(quizManchePoints(['facile', 'facile', 'facile', 'medio']))
      .toEqual([200, 200, 200, 400]);
    expect(quizManchePoints(['facile', 'facile', 'medio', 'medio']))
      .toEqual([167, 167, 333, 333]);
    expect(quizManchePoints(['facile', 'medio', 'medio', 'difficile']))
      .toEqual([125, 250, 250, 375]);
    expect(quizManchePoints(['facile', 'facile', 'medio', 'difficile']))
      .toEqual([143, 143, 286, 428]);
    expect(quizManchePoints(['facile', 'medio', 'difficile', 'difficile']))
      .toEqual([111, 222, 333, 334]);
  });

  it('il massimo e il minimo del round sono ±1000', () => {
    const mixes = [
      ['facile', 'facile', 'facile', 'medio'],
      ['facile', 'facile', 'medio', 'medio'],
      ['facile', 'medio', 'medio', 'difficile'],
      ['facile', 'facile', 'medio', 'difficile'],
      ['facile', 'medio', 'difficile', 'difficile'],
    ];
    for (const mix of mixes) {
      const points = quizManchePoints(mix);
      expect(points.reduce((sum, value) => sum + value, 0)).toBe(1000);
      expect(points.reduce((sum, value) => sum - value, 0)).toBe(-1000);
    }
  });

  it('quattro manches uguali valgono 250 a testa, non 333 e un resto', () => {
    expect(quizManchePoints(['medio', 'medio', 'medio', 'medio']))
      .toEqual([250, 250, 250, 250]);
  });
});
