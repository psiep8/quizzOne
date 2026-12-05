import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scegliJar } from './build.mjs';

const voce = (name, size, mtimeMs) => ({ name, size, mtimeMs, path: `target/${name}` });

test('sceglie il jar della versione anche se è il più piccolo', () => {
  // Il 5 dicembre 2026 il 3.9.1 rimasto in target/ era cinque byte più grosso
  // del 4.0.0 appena compilato: la suite girò sul backend vecchio.
  const scelto = scegliJar(
    [voce('quizzone-be-3.9.1.jar', 63_637_499, 2), voce('quizzone-be-4.0.0.jar', 63_637_494, 1)],
    '4.0.0',
  );
  assert.equal(scelto.name, 'quizzone-be-4.0.0.jar');
});

test('senza il jar della versione prende il più recente, non il più grosso', () => {
  const scelto = scegliJar(
    [voce('quizzone-be-3.9.1.jar', 900, 1), voce('quizzone-be-4.1.0.jar', 500, 9)],
    '4.0.0',
  );
  assert.equal(scelto.name, 'quizzone-be-4.1.0.jar');
});

test('ignora sources, javadoc e i file che non sono jar', () => {
  const scelto = scegliJar(
    [
      voce('quizzone-be-4.0.0-sources.jar', 100, 9),
      voce('quizzone-be-4.0.0-javadoc.jar', 100, 9),
      voce('quizzone-be-4.0.0.jar.original', 100, 9),
      voce('quizzone-be-4.0.0.jar', 50, 1),
    ],
    '4.0.0',
  );
  assert.equal(scelto.name, 'quizzone-be-4.0.0.jar');
});

test('senza jar restituisce null', () => {
  assert.equal(scegliJar([], '4.0.0'), null);
  assert.equal(scegliJar([voce('quizzone-be-4.0.0.jar.original', 10, 1)], '4.0.0'), null);
});
