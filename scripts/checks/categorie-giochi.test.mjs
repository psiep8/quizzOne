import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CATEGORIE_AZZARDO,
  auditAzzardoCategorie,
  auditCategorieGiochi,
  auditIndovinaChiCategorie,
  auditQuizCategorie,
  auditTimelineCategorie,
  parseCategorieUfficiali,
} from './categorie-giochi.mjs';

const UFFICIALI = [
  { nome: 'Storia', timeline: true },
  { nome: 'Geografia e Viaggi', timeline: true },
  { nome: 'Natura e Animali', timeline: false },
  { nome: 'Musica', timeline: true },
  { nome: 'Cinema, Serie TV', timeline: true },
];

test('le categorie ufficiali si leggono da DataInitializer (16, con flag timeline)', () => {
  const categorie = parseCategorieUfficiali();
  assert.equal(categorie.length, 16);
  assert.ok(categorie.some((row) => row.nome === 'Musica' && row.timeline === true));
  assert.ok(categorie.some((row) => row.nome === 'Curiosità' && row.timeline === false));
  assert.ok(categorie.some((row) => row.nome === 'Natura e Animali' && row.timeline === false));
});

test('PP-05: il report per gioco è verde sui dati veri (Quiz, Indovina chi, Azzardo, Timeline)', () => {
  const report = auditCategorieGiochi();
  assert.equal(report.ok, true, JSON.stringify(report.games.flatMap((game) => game.problems), null, 2));
  assert.deepEqual(report.games.map((game) => game.id), ['quiz', 'indovina-chi', 'azzardo', 'timeline']);
  for (const game of report.games) {
    assert.equal(game.ok, true, `${game.id}: ${game.problems.join('; ')}`);
    assert.ok(game.total > 0, `${game.id}: nessuna voce`);
    assert.equal(typeof game.title, 'string');
    assert.ok(game.categories && Object.keys(game.categories).length > 0);
  }
  assert.ok(report.games.find((game) => game.id === 'indovina-chi').total >= 248);
  assert.equal(report.games.find((game) => game.id === 'azzardo').total, 360);
  assert.equal(report.games.find((game) => game.id === 'timeline').total, 222);
});

test('PP-05: una domanda Quiz in una categoria sconosciuta o con image blur incoerente è un problema', () => {
  const ok = auditQuizCategorie([
    { id: 'q1', category: 'Storia', type: 'QUIZ', question: 'Domanda?', correctAnswer: 'A', options: ['A', 'B', 'C', 'D'] },
  ], UFFICIALI, new Map([['Musica', 2]]));
  assert.equal(ok.ok, true, ok.problems.join('; '));

  const bad = auditQuizCategorie([
    { id: 'q2', category: 'Categoria inventata', type: 'QUIZ', question: 'Domanda?', correctAnswer: 'A', options: ['A', 'B', 'C', 'D'] },
    { id: 'q3', category: 'Musica', type: 'IMAGE_BLUR', question: 'Chi è questa persona?', correctAnswer: 'Vasco Rossi', options: [] },
  ], UFFICIALI, new Map([['Vasco Rossi', 1]]));
  assert.equal(bad.ok, false);
  assert.ok(bad.problems.some((problem) => /categoria sconosciuta|fuori dalle 16/.test(problem)));
  assert.ok(bad.problems.some((problem) => /image blur|ambito/.test(problem)));
});

test('PP-05: Indovina chi rifiuta ambito/sotto-ambito incoerenti e indizi col tipo sbagliato', () => {
  const ambiti = {
    ambiti: {
      1: { nome: 'Arte', sottoAmbiti: ['arte'] },
      2: { nome: 'Musica', sottoAmbiti: ['musica'] },
    },
    persone: [{ nome: 'Ada', ambito: 1, sottoAmbito: 'arte' }],
  };
  const indizi = {
    persone: [{
      nome: 'Ada', ambito: 1, sottoAmbito: 'arte', pagina: 'https://it.wikipedia.org/wiki/Ada',
      indizi: [
        { livello: 'ampio', testo: 'Una matematica.', fonte: 'https://it.wikipedia.org/wiki/Ada', verificato: true, tipo: 'professione' },
        { livello: 'ampio', testo: 'Nell Ottocento.', fonte: 'https://it.wikipedia.org/wiki/Ada', verificato: true, tipo: 'epoca' },
        { livello: 'specifico', testo: 'Scrisse un algoritmo.', fonte: 'https://it.wikipedia.org/wiki/Ada', verificato: true, tipo: 'carriera' },
        { livello: 'specifico', testo: 'Nasce nel 1815.', fonte: 'https://it.wikipedia.org/wiki/Ada', verificato: true, tipo: 'anagrafica' },
      ],
    }],
    nonRisolte: [],
  };
  assert.equal(auditIndovinaChiCategorie(ambiti, indizi).ok, true);
  const badAmbiti = structuredClone(ambiti);
  badAmbiti.persone[0].sottoAmbito = 'musica';
  assert.equal(auditIndovinaChiCategorie(badAmbiti, indizi).ok, false);
  const badClue = structuredClone(indizi);
  badClue.persone[0].indizi[1].tipo = 'professione';
  assert.equal(auditIndovinaChiCategorie(ambiti, badClue).ok, false);
});

test('PP-05: Azzardo e Timeline rifiutano voci fuori dalla categoria del round', () => {
  assert.deepEqual(CATEGORIE_AZZARDO, ['CELEBRITÀ', 'CANZONI', 'STORIA', 'PAESI']);
  const azzardoOk = [{ level: 1, category: 'CANZONI', question: 'In che anno è uscita Imagine di John Lennon?', unit: 'anno', value: 1971, step: 4 }];
  assert.equal(auditAzzardoCategorie(azzardoOk).ok, true);
  const azzardoBad = [{ level: 1, category: 'CANZONI', question: "Qual è l'anno di nascita di Albert Einstein?", unit: 'anno', value: 1879, step: 4 }];
  const badAzzardo = auditAzzardoCategorie(azzardoBad);
  assert.equal(badAzzardo.ok, false);
  assert.ok(badAzzardo.problems.some((problem) => /categoria CANZONI|non coerente/.test(problem)));

  const timelineOk = [{ label: 'Evento', year: 1990, category: 'Storia', difficulty: 2, source: 'https://x' }];
  assert.equal(auditTimelineCategorie(timelineOk, UFFICIALI).ok, true);
  const badTimeline = auditTimelineCategorie([
    { label: 'Evento', year: 1990, category: 'Natura e Animali', difficulty: 2, source: 'https://x' },
    { label: 'Evento 2', year: 1991, category: 'Categoria X', difficulty: 2, source: 'https://x' },
  ], UFFICIALI);
  assert.equal(badTimeline.ok, false);
  assert.ok(badTimeline.problems.some((problem) => /timeline/.test(problem)));
  assert.ok(badTimeline.problems.some((problem) => /sconosciuta/.test(problem)));
});
