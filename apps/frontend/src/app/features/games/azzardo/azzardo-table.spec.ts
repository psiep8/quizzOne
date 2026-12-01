import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AZZARDO_CHIPS,
  AZZARDO_CHIP_VALUE,
  AZZARDO_COVERAGE_MULTIPLIERS,
  AZZARDO_MAX_LOSS_WITH_CORRECT_PER_MANCHE,
  AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT_PER_MANCHE,
  AZZARDO_PRIMARY_MISS_PENALTY,
  chipsBreakdown,
  coveredAnswers,
  coverageMultiplierFor,
  maxLossFor,
} from './azzardo-rules';

/**
 * La tabella è un documento per la sala: il PDF è comodo da leggere, il JSON
 * è il suo sorgente. Il test rigenera le 455 combinazioni dalle regole e
 * confronta ogni singolo esito con il JSON, così il PDF non può mostrare
 * punteggi diversi da quelli del gioco.
 */
const JSON_PATH = '../../docs/TABELLA-AZZARDO.json';
const PDF_PATH = '../../docs/TABELLA-AZZARDO.pdf';
const LEVEL = 2;
const MANCHE = 0;
const AVAILABLE = 500;

interface TableOutcome {
  win: number;
  loss: number;
  points: number;
  primaryPenalty: number;
}

interface TableRow {
  n: number;
  chips: number[];
  covered: number;
  coverageMultiplier: number;
  outcomes: TableOutcome[];
}

interface TableSource {
  version: string;
  level: number;
  manche: number;
  available: number;
  chips: number;
  chipValue: number;
  odds: number;
  lossPercent: number;
  coverageMultipliers: number[];
  primaryMissPenalty: number;
  maxLossWithCorrect: number;
  maxLossWithMultipleCorrect: number;
  rows: TableRow[];
}

/** Stesso ordine del generatore: A, poi B, poi C, D per complemento. */
function combinations(total = AZZARDO_CHIPS): number[][] {
  const rows: number[][] = [];
  for (let a = total; a >= 0; a -= 1) {
    for (let b = total - a; b >= 0; b -= 1) {
      for (let c = total - a - b; c >= 0; c -= 1) {
        rows.push([a, b, c, total - a - b - c]);
      }
    }
  }
  return rows;
}

function expectedOutcomes(chips: number[]): TableOutcome[] {
  return [0, 1, 2, 3].map((answerIndex) => {
    const breakdown = chipsBreakdown({
      chips,
      answerIndex,
      level: LEVEL,
      manche: MANCHE,
      available: AVAILABLE,
    });
    return {
      win: breakdown.win,
      loss: breakdown.loss,
      points: breakdown.points,
      primaryPenalty: breakdown.primaryPenalty,
    };
  });
}

describe('tabella Azzardo', () => {
  const source = JSON.parse(readFileSync(JSON_PATH, 'utf8')) as TableSource;

  it('il PDF esiste ed è il documento della tabella', () => {
    const pdf = readFileSync(PDF_PATH, 'utf8');
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf.length).toBeGreaterThan(10_000);
  });

  it('rigenera tutte le 455 combinazioni e confronta ogni esito con il JSON sorgente', () => {
    expect(source.rows).toHaveLength(455);
    expect(source.version).toBe(readFileSync('../../VERSION', 'utf8').trim());
    expect(source.level).toBe(LEVEL);
    expect(source.manche).toBe(MANCHE);
    expect(source.available).toBe(AVAILABLE);
    expect(source.chips).toBe(AZZARDO_CHIPS);
    expect(source.chipValue).toBe(AZZARDO_CHIP_VALUE);
    expect(source.odds).toBe(LEVEL + 1);
    expect(source.lossPercent).toBe(100);
    expect(source.coverageMultipliers).toEqual([...AZZARDO_COVERAGE_MULTIPLIERS]);
    expect(source.primaryMissPenalty).toBe(AZZARDO_PRIMARY_MISS_PENALTY);
    expect(source.maxLossWithCorrect).toBe(AZZARDO_MAX_LOSS_WITH_CORRECT_PER_MANCHE);
    expect(source.maxLossWithMultipleCorrect).toBe(AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT_PER_MANCHE);

    // La distribuzione segnalata in sala: con 3 o 2 fiche sulla giusta il
    // malus è −400, non più lo stesso −450 della risposta con una fiche.
    const spread = source.rows.find((row) => row.chips.join('-') === '3-2-6-1');
    expect(spread, 'riga 3-2-6-1').toBeDefined();
    expect(spread!.outcomes[0]).toMatchObject({ loss: 400, points: -400 });
    expect(spread!.outcomes[1]).toMatchObject({ loss: 400, points: -400 });
    expect(spread!.outcomes[3]).toMatchObject({ loss: 450, points: -450 });

    const chips = combinations();
    expect(chips).toHaveLength(455);
    expect(new Set(chips.map((row) => row.join('-'))).size).toBe(455);

    source.rows.forEach((row, index) => {
      const distribution = chips[index];
      expect(row.n, `riga ${index + 1}`).toBe(index + 1);
      expect(row.chips, `riga ${index + 1}: distribuzione`).toEqual(distribution);
      expect(row.covered, `riga ${index + 1}: copertura`).toBe(coveredAnswers(distribution));
      expect(row.coverageMultiplier, `riga ${index + 1}: moltiplicatore`)
        .toBeCloseTo(coverageMultiplierFor(row.covered), 12);
      expect(row.outcomes, `riga ${index + 1}: quattro esiti`).toHaveLength(4);
      expect(row.outcomes, `riga ${index + 1}: punti`).toEqual(expectedOutcomes(distribution));
      row.outcomes.forEach((outcome, answerIndex) => {
        const correctChips = distribution[answerIndex];
        if (correctChips > 0) {
          const cap = maxLossFor(correctChips);
          expect(outcome.loss, `riga ${index + 1}, risposta ${answerIndex + 1}: malus oltre il tetto`)
            .toBeLessThanOrEqual(cap);
          expect(outcome.points, `riga ${index + 1}, risposta ${answerIndex + 1}: saldo minimo con fiche giuste`)
            .toBeGreaterThanOrEqual(-cap);
        } else {
          expect(outcome.loss, `riga ${index + 1}, risposta ${answerIndex + 1}: giusta vuota`)
            .toBe(500);
          expect(outcome.points, `riga ${index + 1}, risposta ${answerIndex + 1}: saldo con giusta vuota`)
            .toBe(-500);
        }
      });
    });
  });
});
