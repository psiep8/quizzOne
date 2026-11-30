/**
 * Quiz — ripartizione dei 1000 punti fra le manche.
 *
 * Le manche sono quattro da 15 secondi: il round vale sempre 1000 punti in
 * tutto (e −1000 se si sbaglia tutto). Il peso dipende dalla difficoltà
 * (facile 1, media 2, difficile 3); l'ultima manche prende il resto, così la
 * somma resta esattamente 1000 anche con gli arrotondamenti.
 */

export type QuizDifficulty = 'facile' | 'medio' | 'difficile';

export const QUIZ_ROUND_POINTS = 1000;

export function quizWeight(difficulty: string | null | undefined): 1 | 2 | 3 {
  const text = String(difficulty ?? '').toLowerCase();
  if (text === 'facile' || text === 'easy') return 1;
  if (text === 'difficile' || text === 'hard') return 3;
  return 2;
}

export function quizManchePoints(
  difficulties: ReadonlyArray<string | null | undefined>,
): number[] {
  if (!difficulties.length) return [];
  const weights = difficulties.map((difficulty) => quizWeight(difficulty));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let assigned = 0;
  return weights.map((weight, index) => {
    if (index === weights.length - 1) return QUIZ_ROUND_POINTS - assigned;
    const points = Math.round((QUIZ_ROUND_POINTS * weight) / total);
    assigned += points;
    return points;
  });
}
