import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRegolaBanco, readLiveFiles, normalize, RULE_FILES } from './regola-banco.mjs';

/**
 * B1 — la regola del banco è una sola, e il controllo non è vuoto.
 *
 * Il primo test guarda i file veri del repository; il secondo dimostra che il
 * controllo fallisce davvero quando un documento dice il contrario, altrimenti
 * sarebbe una scorciatoia verde sempre.
 */
test('B1: nessun documento vivo dice «7,25» o il banco che si ferma da 3 e mezzo', () => {
  const errors = checkRegolaBanco(readLiveFiles());
  assert.deepEqual(errors, [], `fuori regola:\n${errors.join('\n')}`);
});

test('B1: ogni documento che parla al giocatore dice la regola vera', () => {
  const files = readLiveFiles();
  for (const file of RULE_FILES) {
    const text = normalize(files.get(file) ?? '');
    assert.match(text, /banco (?:che )?gioca dopo/i, `${file}: manca «il banco gioca dopo»`);
    assert.match(text, /pareggio (?:è|e') suo/i, `${file}: manca «il pareggio è suo»`);
  }
});

test('B1: il controllo si accende su una soglia finta', () => {
  const fake = new Map([
    ['CHANGELOG.md', 'Tavolo 1v1 al banco a 7,25. Il banco gioca dopo, il pareggio è suo.'],
  ]);
  const errors = checkRegolaBanco(fake, ['CHANGELOG.md']);
  assert.ok(errors.some((error) => error.includes('7,25')), 'la soglia 7,25 deve far fallire');
});

test('B1: il controllo si accende su un documento che non dice la regola', () => {
  const fake = new Map([['CHANGELOG.md', 'Il bonus si gioca con le carte napoletane.']]);
  const errors = checkRegolaBanco(fake, ['CHANGELOG.md']);
  assert.ok(errors.some((error) => error.includes('gioca dopo')), 'la frase mancante deve far fallire');
  assert.ok(errors.some((error) => error.includes('pareggio')), 'il pareggio mancante deve far fallire');
});
