#!/usr/bin/env node
/**
 * PP-05 — ogni voce sta nella categoria del suo round.
 *
 * Controlla i giochi basati su categorie oltre alla Musica:
 *  - Quiz: le domande usano una delle 16 categorie ufficiali (DataInitializer) e
 *    le domande IMAGE_BLUR dichiarano l'ambito della persona;
 *  - Indovina chi: ambito e sotto-ambito coerenti con `celebrita-ambiti.json`,
 *    quattro indizi con livello e tipo nell'ordine giusto (professione, epoca,
 *    carriera, anagrafica);
 *  - Azzardo: CELEBRITÀ, CANZONI, STORIA, PAESI, con la domanda coerente col
 *    titolo della categoria;
 *  - Timeline: solo le categorie ufficiali con flag timeline.
 *
 * Uso: node scripts/checks/categorie-giochi.mjs [--write]
 * `--write` aggiorna docs/CATEGORIE-GIOCHI.md (report per gioco).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const QUESTIONS_DIR = 'apps/backend/src/main/resources/questions';
export const DATA_INITIALIZER = 'apps/backend/src/main/java/com/quizzone/config/DataInitializer.java';
export const REPORT_PATH = 'docs/CATEGORIE-GIOCHI.md';
export const CATEGORIE_AZZARDO = ['CELEBRITÀ', 'CANZONI', 'STORIA', 'PAESI'];

const AMBITO_BY_QUIZ_CATEGORY = {
  'Musica': 2,
  'Cinema, Serie TV': 3,
  'TV e Spettacolo': 3,
  'Sport': 4,
  'Motori': 4,
  'Arte e Architettura': 1,
  'Storia': 1,
  'Scienza e Spazio': 1,
  'Lingua e Letteratura': 1,
};
const CELEBRITA_LIVELLI = ['ampio', 'ampio', 'specifico', 'specifico'];
const CELEBRITA_TIPI = ['professione', 'epoca', 'carriera', 'anagrafica'];

function norm(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Le 16 categorie ufficiali (nome + flag timeline) lette da DataInitializer. */
export function parseCategorieUfficiali(source = readFileSync(resolve(ROOT, DATA_INITIALIZER), 'utf8')) {
  const pattern = /new CategorySeed\("([^"]+)",\s*"(?:[^"\\]|\\.)*",\s*"(?:[^"\\]|\\.)*",\s*(true|false),/g;
  const categories = [];
  let match;
  while ((match = pattern.exec(source)) !== null) {
    categories.push({ nome: match[1], timeline: match[2] === 'true' });
  }
  if (!categories.length) throw new Error('nessuna categoria ufficiale trovata in DataInitializer');
  return categories;
}

export function auditQuizCategorie(questions, ufficiali, ambitiByAnswer = new Map()) {
  const officialNames = new Set(ufficiali.map((row) => row.nome));
  const problems = [];
  const categories = {};
  for (const question of questions) {
    const category = String(question?.category ?? '').trim();
    categories[category || '(assente)'] = (categories[category || '(assente)'] ?? 0) + 1;
    if (!category) {
      problems.push(`${question?.id ?? '(senza id)'}: categoria mancante`);
    } else if (!officialNames.has(category)) {
      problems.push(`${question?.id ?? '(senza id)'}: categoria sconosciuta «${category}» (fuori dalle 16 ufficiali)`);
    }
    if (question?.type === 'IMAGE_BLUR') {
      const answer = String(question.correctAnswer ?? '').trim();
      if (ambitiByAnswer.size > 0 && ambitiByAnswer.has(answer)) {
        const ambito = Number(ambitiByAnswer.get(answer));
        const expected = AMBITO_BY_QUIZ_CATEGORY[category] ?? 0;
        if (expected && expected !== ambito) {
          problems.push(
            `${question.id}: image blur in «${category}» ma ${answer} è nell'ambito ${ambito}, atteso ${expected}`,
          );
        }
      }
    }
  }
  return { ok: problems.length === 0, total: questions.length, categories, problems };
}

export function auditIndovinaChiCategorie(ambitiFile, indiziFile) {
  const problems = [];
  const config = ambitiFile?.ambiti ?? {};
  const rows = Array.isArray(ambitiFile?.persone) ? ambitiFile.persone : [];
  const cluesRows = Array.isArray(indiziFile?.persone) ? indiziFile.persone : [];
  const nonRisolte = Array.isArray(indiziFile?.nonRisolte) ? indiziFile.nonRisolte : [];
  const classified = new Map();
  const categories = {};
  const sotto = {};

  for (const row of rows) {
    const nome = String(row?.nome ?? '').trim();
    const key = norm(nome);
    if (!key) {
      problems.push('persona senza nome in celebrita-ambiti');
      continue;
    }
    if (classified.has(key)) problems.push(`${nome}: persona ripetuta in celebrita-ambiti`);
    classified.set(key, row);
    const ambito = Number(row.ambito);
    const sottoAmbito = String(row.sottoAmbito ?? '').trim();
    const conf = config[String(ambito)];
    if (!conf) {
      problems.push(`${nome}: ambito ${row.ambito} inesistente`);
      continue;
    }
    if (!Array.isArray(conf.sottoAmbiti) || !conf.sottoAmbiti.includes(sottoAmbito)) {
      problems.push(`${nome}: sotto-ambito «${sottoAmbito}» fuori dall'ambito ${ambito}`);
    }
    const label = `${ambito} — ${conf.nome}`;
    categories[label] = (categories[label] ?? 0) + 1;
    sotto[sottoAmbito] = (sotto[sottoAmbito] ?? 0) + 1;
  }

  const seenClues = new Set();
  let cluesTotal = 0;
  for (const persona of cluesRows) {
    const nome = String(persona?.nome ?? '').trim();
    const key = norm(nome);
    const classe = classified.get(key);
    if (!classe) {
      problems.push(`${nome}: persona con indizi non classificata nei quattro ambiti`);
    } else {
      if (Number(classe.ambito) !== Number(persona.ambito)
        || String(classe.sottoAmbito ?? '') !== String(persona.sottoAmbito ?? '')) {
        problems.push(`${nome}: ambito/sotto-ambito degli indizi diverso da celebrita-ambiti`);
      }
    }
    seenClues.add(key);
    const indizi = Array.isArray(persona?.indizi) ? persona.indizi : [];
    cluesTotal += 1;
    if (indizi.length !== 4) {
      problems.push(`${nome}: ${indizi.length} indizi invece di 4`);
      continue;
    }
    indizi.forEach((indizio, index) => {
      const livello = String(indizio?.livello ?? '').trim();
      const tipo = String(indizio?.tipo ?? '').trim();
      if (livello !== CELEBRITA_LIVELLI[index]) {
        problems.push(`${nome}: indizio ${index + 1} con livello «${livello}», atteso «${CELEBRITA_LIVELLI[index]}»`);
      }
      if (tipo !== CELEBRITA_TIPI[index]) {
        problems.push(`${nome}: indizio ${index + 1} con tipo «${tipo}», atteso «${CELEBRITA_TIPI[index]}»`);
      }
      if (!String(indizio?.testo ?? '').trim()) problems.push(`${nome}: indizio ${index + 1} vuoto`);
      if (!String(indizio?.fonte ?? '').startsWith('https://')) problems.push(`${nome}: indizio ${index + 1} senza fonte`);
    });
  }
  for (const row of rows) {
    const key = norm(row?.nome);
    if (!seenClues.has(key) && !nonRisolte.some((item) => norm(item?.nome) === key)) {
      problems.push(`${String(row?.nome ?? '(senza nome)')}: classificata ma senza indizi né motivo tra le non risolte`);
    }
  }
  for (const persona of nonRisolte) {
    if (!String(persona?.nome ?? '').trim()) problems.push('non risolta senza nome');
    if (!String(persona?.motivo ?? '').trim()) problems.push(`${String(persona?.nome ?? '')}: non risolta senza motivo`);
  }
  return {
    ok: problems.length === 0,
    total: rows.length,
    cluesTotal,
    nonRisolte: nonRisolte.length,
    categories,
    sotto,
    problems,
  };
}

export function auditAzzardoCategorie(rows) {
  const problems = [];
  const categories = {};
  const allowed = new Set(CATEGORIE_AZZARDO);
  const patterns = {
    'CELEBRITÀ': /anno di nascita/i,
    'CANZONI': /in che anno è uscit[ao]/i,
    'STORIA': /in che anno/i,
    'PAESI': /^quanti\b/i,
  };
  for (const row of rows) {
    const category = String(row?.category ?? '').trim();
    const question = String(row?.question ?? '').trim();
    categories[category || '(assente)'] = (categories[category || '(assente)'] ?? 0) + 1;
    if (!allowed.has(category)) {
      problems.push(`${question || '(senza domanda)'}: categoria Azzardo sconosciuta «${category}»`);
      continue;
    }
    if (!patterns[category].test(question)) {
      problems.push(`${question}: categoria ${category} non coerente con la domanda`);
    }
    if (!Number.isFinite(Number(row?.value))) problems.push(`${question}: valore non numerico`);
    if (!Number.isFinite(Number(row?.step)) || Number(row?.step) <= 0) {
      problems.push(`${question}: step non valido`);
    }
  }
  return { ok: problems.length === 0, total: rows.length, categories, problems };
}

export function auditTimelineCategorie(events, ufficiali) {
  const problems = [];
  const official = new Map(ufficiali.map((row) => [row.nome, row.timeline === true]));
  const categories = {};
  for (const event of events) {
    const category = String(event?.category ?? '').trim();
    const label = String(event?.label ?? '').trim();
    categories[category || '(assente)'] = (categories[category || '(assente)'] ?? 0) + 1;
    if (!category) {
      problems.push(`${label || '(senza etichetta)'}: categoria mancante`);
    } else if (!official.has(category)) {
      problems.push(`${label}: categoria sconosciuta «${category}»`);
    } else if (!official.get(category)) {
      problems.push(`${label}: categoria «${category}» non è una categoria timeline`);
    }
    if (!label) problems.push('(senza etichetta): etichetta mancante');
    if (!Number.isInteger(event?.year) || event.year <= 0) problems.push(`${label}: anno non valido`);
    if (!String(event?.source ?? '').startsWith('https://')) problems.push(`${label}: fonte mancante`);
  }
  return { ok: problems.length === 0, total: events.length, categories, problems };
}

export function auditCategorieGiochi(root = ROOT) {
  const readJson = (name) => JSON.parse(readFileSync(join(root, QUESTIONS_DIR, name), 'utf8'));
  const ufficiali = parseCategorieUfficiali(readFileSync(join(root, DATA_INITIALIZER), 'utf8'));
  const questions = readJson('questions-it.json').questions ?? [];
  const ambiti = readJson('celebrita-ambiti.json');
  const indizi = readJson('celebrita-indizi.json');
  const azzardo = readJson('azzardo-it.json');
  const timeline = readJson('timeline-it.json').events ?? [];
  const ambitiByAnswer = new Map((ambiti.persone ?? []).map((row) => [String(row.nome).trim(), Number(row.ambito)]));

  const quiz = auditQuizCategorie(questions, ufficiali, ambitiByAnswer);
  const indovina = auditIndovinaChiCategorie(ambiti, indizi);
  const azzardoReport = auditAzzardoCategorie(azzardo);
  const timelineReport = auditTimelineCategorie(timeline, ufficiali);

  const games = [
    { id: 'quiz', title: 'Quiz (domande per categoria)', ...quiz },
    { id: 'indovina-chi', title: 'Indovina chi (ambiti, indizi, epoche)', ...indovina },
    { id: 'azzardo', title: 'Azzardo (categorie numeriche)', ...azzardoReport },
    { id: 'timeline', title: 'Timeline (eventi per categoria)', ...timelineReport },
  ];
  return {
    ok: games.every((game) => game.ok),
    games,
    ufficiali,
  };
}

function table(headers, rows) {
  return [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row.join(' | ')} |`),
  ].join('\n');
}

export function renderReport(report) {
  const lines = [
    '# Categorie dei round — report per gioco',
    '',
    '> **Versione di gioco 4.0.8 — 19 dicembre 2026.**',
    '',
    'Generato da `scripts/checks/categorie-giochi.mjs` con `npm run check:categorie-giochi -- --write`.',
    'Ogni voce deve stare nella categoria del titolo del round; il controllo è automatico e blocca la CI.',
    '',
  ];
  for (const game of report.games) {
    lines.push(`## ${game.title}`);
    lines.push('');
    lines.push(`- Voci controllate: **${game.total}**`);
    lines.push(`- Esito: **${game.ok ? 'verde' : 'rosso'}** (${game.problems.length} problemi)`);
    if (game.id === 'indovina-chi') {
      lines.push(`- Indizi: **${game.cluesTotal}** persone con 4 indizi, **${game.nonRisolte}** non risolte dichiarate`);
    }
    lines.push('');
    lines.push(table(['Categoria', 'Voci'], Object.entries(game.categories).sort(([a], [b]) => a.localeCompare(b, 'it')).map(([name, count]) => [name, count])));
    if (game.id === 'indovina-chi') {
      lines.push('');
      lines.push('I quattro casi segnalati dall\'audit Wikipedia (`docs/AUDIT-CELEBRITA.md`) sono stati rivisti: Harry Styles, Luciano Ligabue e Selena Gomez restano in Musica (cantanti), Federica Pellegrini in Sport (nuoto).');
    }
    if (game.problems.length) {
      lines.push('');
      lines.push('Problemi:');
      for (const problem of game.problems) lines.push(`- ${problem}`);
    }
    lines.push('');
  }
  lines.push('## Note');
  lines.push('');
  lines.push('- Quiz: le 16 categorie ufficiali vengono lette da `DataInitializer.java`; le domande `IMAGE_BLUR` devono dichiarare l\'ambito della persona.');
  lines.push('- Indovina chi: ambito e sotto-ambito vengono da `celebrita-ambiti.json`; gli indizi hanno livello e tipo nell\'ordine professione, epoca, carriera, anagrafica.');
  lines.push('- Azzardo: CELEBRITÀ (anno di nascita), CANZONI (anno di uscita), STORIA (anno), PAESI (confinanti/abitanti).');
  lines.push('- Timeline: solo le categorie ufficiali con flag timeline (`Natura e Animali` e `Curiosità` restano fuori, come nel Quiz).');
  lines.push('');
  return lines.join('\n');
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const report = auditCategorieGiochi();
  for (const game of report.games) {
    console.log(`${game.id}: ${game.total} voci, ${game.problems.length} problemi — ${game.ok ? 'ok' : 'ROSso'}`);
    for (const problem of game.problems.slice(0, 20)) console.log(`  - ${problem}`);
  }
  if (process.argv.includes('--write')) {
    const target = resolve(ROOT, REPORT_PATH);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, renderReport(report), 'utf8');
    console.log(`Report scritto in ${REPORT_PATH}`);
  }
  if (!report.ok) process.exitCode = 1;
}
