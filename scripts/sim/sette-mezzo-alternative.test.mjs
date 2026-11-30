import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RULES, optimalPolicy, simulate, table } from './sette-mezzo-alternative.mjs';

/**
 * B2 — le alternative sono misurate, non raccontate.
 *
 * I numeri a 100 000 mani stanno nel registro; qui si fissa la direzione:
 * la regola attuale è la più dura per la squadra, il pareggio alla squadra
 * aiuta, le soglie fisse aiutano di più, e i premi più alti non cambiano le
 * probabilità (cambiano solo l'esperienza attesa).
 */
test('B2: con 20 000 mani la regola attuale resta al 37–38%', () => {
  const rule = RULES['A · attuale (pareggio al banco)'];
  const result = simulate(rule, optimalPolicy(rule), 20_000);
  assert.ok(
    result.winRate > 0.36 && result.winRate < 0.39,
    `vittorie ${(result.winRate * 100).toFixed(1)}%`,
  );
});

test('B2: pareggio alla squadra e soglie fisse alzano la vittoria, in quest’ordine', () => {
  const rows = table(20_000);
  const [a, b, c, d] = rows.map((row) => row.best.winRate);
  assert.ok(b > a, `pareggio alla squadra ${b} deve battere ${a}`);
  assert.ok(c > a, `soglia 5,5 ${c} deve battere ${a}`);
  assert.ok(d > c, `soglia 6 ${d} deve battere la soglia 5,5 ${c}`);
  assert.ok(d < 0.50, `soglia 6 non deve regalare la serata (${d})`);
});

test('B2: i premi più alti non cambiano le probabilità, solo l’attesa', () => {
  const rule = RULES['A · attuale (pareggio al banco)'];
  const result = simulate(rule, optimalPolicy(rule), 20_000);
  assert.ok(result.evStandard < 0, 'con 250/250 la squadra perde punti in media');
  assert.ok(result.evAlto > 0, 'con 500/1000 la squadra guadagna punti in media');
  assert.equal(result.naturalRate > 0, true);
});
