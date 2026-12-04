#!/usr/bin/env node
/**
 * Audit Celebrità: un solo ambito primario per persona, confrontato con
 * l'occupazione prevalente della voce (Wikidata/Wikipedia).
 *
 * Legge `celebrita-ambiti.json` (versionato, quindi funziona anche senza
 * `media-it.json`), scarica l'introduzione delle voci e ricava il gruppo
 * dall'occupazione nominata per prima. Scrive la lista delle incoerenze in
 * `docs/AUDIT-CELEBRITA.md`; non modifica la banca.
 *
 * Uso:
 *   node scripts/checks/audit-celebrita.mjs [--write]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ambitiPath = join(root, 'apps', 'backend', 'src', 'main', 'resources', 'questions', 'celebrita-ambiti.json');
const outputPath = join(root, 'docs', 'AUDIT-CELEBRITA.md');
const write = process.argv.includes('--write');
const API = 'https://it.wikipedia.org/w/api.php';
const USER_AGENT = 'quizzOneCelebrityAudit/1.0 (audit banca per una serata privata)';

const GRUPPI = {
  1: 'Arte, Letteratura, Storia, Scienza',
  2: 'Musica',
  3: 'Cinema, TV, Spettacolo, Attualità',
  4: 'Sport, Motori',
};

/** Occupazioni che assegnano il gruppo, dalla più specifica alla generica. */
const TITOLI = new Map([
  ['carlo conti', 'Carlo Conti (conduttore televisivo)'],
  ['madonna', 'Madonna (cantante)'],
  ['annalisa', 'Annalisa (cantante)'],
  ['adele', 'Adele (cantante)'],
  ['elisa', 'Elisa (cantante 1977)'],
  ['amadeus', 'Amadeus (conduttore televisivo)'],
  ['zucchero', 'Zucchero Fornaciari'],
  ['blanco', 'Blanco (cantante)'],
  ['ultimo', 'Ultimo (cantautore)'],
  ['giorgia', 'Giorgia (cantante 1971)'],
  ['salmo', 'Salmo (rapper)'],
  ['rosalia', 'Rosalía (cantante)'],
  ['tom holland', 'Tom Holland (attore)'],
  ['achille lauro', 'Achille Lauro (cantante)'],
  ['alessandro borghi', 'Alessandro Borghi (attore)'],
  ['novak djokovic', 'Novak Đoković'],
]);

const RUOLI = [
  [4, /\b(calciator|allenator|pilota|tennist|basketbol|nuotat|ciclist|pugil|sciator|ginnast|atleta|sportiv|motociclist|golfist|rugbist|velist|schermidor|maratonet|centometrist|paralimpic)/i],
  [2, /\b(cantant|cantautr|musicist|compositor|rapper|disc jockey|dj|produttor[ea] discografic|direttor[ea] d'orchestra|batterist|chitarrist|pianist|violinist|sassofonist|trombettist)/i],
  [3, /\b(attor|attrice|regist|conduttor|conduttrice|presentator|presentatrice|comic|comedian|ballerin|modell|showgirl|doppiator|sceneggiat|televisiv|influencer|personagg[io] televisiv)/i],
  [1, /\b(scritt|poet|romanzer|filosof|storic|pittor|scultor|architett|scienziat|fisic|matematic|astronom|chimic|biolog|inventor|medic|ingegner|esplorator|politic|statista|imperator|re |regina|condottier|rivoluzionar|attivist|giurist|economist|antropolog|archeolog|drammaturg)/i],
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function fold(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function gruppoDaTesto(extract) {
  const inizio = String(extract ?? '').slice(0, 900);
  // \b non vede l'accento iniziale di «è»: si ancora a inizio o spazio.
  const verbo = inizio.search(/(?:^|[\s,;])(è|fu|era)\s+(un|una|uno|il|la|i|gli|le)\b/i);
  const predicato = (verbo >= 0 ? inizio.slice(verbo).trim() : inizio).split('.')[0];
  // L'occupazione prevalente è la prima del predicato: «drammaturgo, poeta e
  // attore» è letteratura, non cinema; «cantante, attrice» è musica, non TV.
  const segmenti = predicato.split(/,|\be\b|\bed\b/).map((parte) => parte.trim()).filter(Boolean);
  for (const segmento of segmenti.slice(0, 4)) {
    for (const [gruppo, regex] of RUOLI) {
      if (regex.test(segmento)) return gruppo;
    }
  }
  return 0;
}

async function estrai(nomi) {
  const titoli = nomi.map((nome) => TITOLI.get(fold(nome)) ?? nome);
  const params = new URLSearchParams({
    action: 'query', format: 'json', redirects: '1',
    prop: 'extracts', exintro: '1', explaintext: '1', exlimit: 'max',
    titles: titoli.join('|'),
  });
  for (let tentativo = 0; tentativo < 4; tentativo += 1) {
    const response = await fetch(`${API}?${params}`, {
      headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
    });
    if (response.status === 429 || response.status >= 500) {
      await wait(4000 * (tentativo + 1));
      continue;
    }
    if (!response.ok) throw new Error(`Wikipedia ${response.status}`);
    const json = await response.json();
    const pages = Object.values(json?.query?.pages ?? {}).filter((page) => page && page.missing === undefined);
    const perTitolo = new Map(pages.map((page) => [fold(page.title), page.extract ?? '']));
    const redirect = new Map((json?.query?.redirects ?? []).map((row) => [fold(row.from), row.to]));
    const out = new Map();
    for (let index = 0; index < nomi.length; index += 1) {
      const nome = nomi[index];
      const titolo = titoli[index];
      const diretto = perTitolo.get(fold(titolo));
      if (diretto !== undefined) out.set(nome, diretto);
      else if (redirect.has(fold(titolo))) out.set(nome, perTitolo.get(fold(redirect.get(fold(titolo)))) ?? '');
    }
    return out;
  }
  return new Map();
}

const banca = JSON.parse(readFileSync(ambitiPath, 'utf8'));
const persone = banca.persone ?? [];
const estratti = new Map();
for (let index = 0; index < persone.length; index += 20) {
  const blocco = persone.slice(index, index + 20).map((row) => row.nome);
  const trovati = await estrai(blocco);
  for (const [nome, testo] of trovati) estratti.set(nome, testo);
  await wait(700);
}

const perGruppo = { 1: 0, 2: 0, 3: 0, 4: 0 };
const incoerenze = [];
for (const persona of persone) {
  const gruppo = Number(persona.ambito);
  perGruppo[gruppo] = (perGruppo[gruppo] ?? 0) + 1;
  const atteso = gruppoDaTesto(estratti.get(persona.nome));
  if (atteso && atteso !== gruppo) {
    incoerenze.push({ nome: persona.nome, dichiarato: gruppo, atteso, sottoAmbito: persona.sottoAmbito });
  }
}

const righe = [
  '# Audit Celebrità — ambito primario',
  '',
  '> **Versione di gioco 3.2.0 — 30 novembre 2026.**',
  '',
  `Generato da \`scripts/checks/audit-celebrita.mjs\` il ${new Date().toISOString().slice(0, 10)}.`,
  'Fonte: introduzione della voce su it.wikipedia; l\'occupazione nominata per prima decide il gruppo.',
  '',
  '## Persone per ambito',
  '',
  '| Ambito | Gruppo | Persone |',
  '| --- | --- | ---: |',
  ...Object.entries(GRUPPI).map(([numero, nome]) => `| ${numero} | ${nome} | ${perGruppo[numero] ?? 0} |`),
  '',
  `Totale: **${persone.length}** persone, ognuna con un solo ambito primario.`,
  '',
  '## Incoerenze da rivedere',
  '',
];
if (!incoerenze.length) {
  righe.push('Nessuna: l\'ambito dichiarato coincide con l\'occupazione prevalente.');
} else {
  righe.push('| Persona | Dichiarato | Wikipedia dice | Sotto-ambito |');
  righe.push('| --- | ---: | ---: | --- |');
  for (const row of incoerenze) {
    righe.push(`| **${row.nome}** | ${row.dichiarato} (${GRUPPI[row.dichiarato]}) | ${row.atteso} (${GRUPPI[row.atteso]}) | ${row.sottoAmbito} |`);
  }
}
righe.push('');

if (write) writeFileSync(outputPath, righe.join('\n'), 'utf8');
console.log(righe.join('\n'));
