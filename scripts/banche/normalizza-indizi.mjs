#!/usr/bin/env node
/**
 * N-22: normalizza la banca indizi già scritta.
 *
 * Regole: quattro tipi diversi (professione, epoca, carriera, anagrafica),
 * al massimo un indizio anagrafico, mai nei primi due. Il vecchio terzo indizio
 * (data e luogo di nascita) passa in fondo; il fatto di carriera sale al terzo
 * posto. Il secondo indizio perde il luogo di nascita e tiene secolo e ruolo.
 * Riscrive anche il campione di 30 persone in `docs/DOMANDE-DA-REVISIONARE.md`.
 *
 * Dopo questo passaggio, `epoche-distinte.mjs` sostituisce le epoche costruite
 * come «Secolo: professione» con fatti d'epoca presi dalla stessa voce.
 *
 * Uso: node scripts/banche/normalizza-indizi.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const bancaPath = join(root, 'apps', 'backend', 'src', 'main', 'resources', 'questions', 'celebrita-indizi.json');
const reviewPath = join(root, 'docs', 'DOMANDE-DA-REVISIONARE.md');
const banca = JSON.parse(readFileSync(bancaPath, 'utf8'));

const SECOLO = /(?:Primo|Secondo|Terzo|Quarto|Quinto|Sesto|Settimo)?\s*secolo(?:\s*a\.C\.)?|Trecento|Quattrocento|Cinquecento|Seicento|Settecento|Ottocento|Novecento|Duemila/i;

function senzaLuogo(testo) {
  const colon = testo.indexOf(': ');
  if (colon < 0) return testo;
  const prefisso = testo.slice(0, colon);
  if (!SECOLO.test(prefisso)) return testo;
  const secolo = prefisso.split(', ').find((parte) => SECOLO.test(parte));
  return `${secolo}: ${testo.slice(colon + 2)}`;
}

const TIPI = ['professione', 'epoca', 'carriera', 'anagrafica'];
const giaNormalizzate = new Set();
for (const persona of banca.persone ?? []) {
  // Lo sport lascia il vecchio ambito 3: la quarta manche è sua.
  if (persona.sottoAmbito === 'sport') persona.ambito = 4;
  // Già normalizzata: non si rimescola una seconda volta.
  if (persona.indizi[2]?.tipo === 'carriera' && persona.indizi[3]?.tipo === 'anagrafica') {
    giaNormalizzate.add(persona.nome);
    continue;
  }
  const [professione, epoca, anagrafica, carriera] = persona.indizi;
  persona.indizi = [
    { ...professione, tipo: TIPI[0] },
    { ...epoca, testo: senzaLuogo(epoca.testo), tipo: TIPI[1] },
    { ...carriera, tipo: TIPI[2] },
    { ...anagrafica, tipo: TIPI[3] },
  ];
}

// Chi aveva un'epoca generica ripeteva la carriera. Qui c'è un fatto distinto,
// preso dalla stessa voce Wikipedia, per ognuna delle persone toccate.
const FATTI_DISTINTI = new Map([
  ['Achille Lauro', "Nel 2022 ha rappresentato San Marino all'Eurovision Song Contest dopo aver vinto Una voce per San Marino con il brano Stripper."],
  ['Annalisa', 'Tra il 2001 e il 2003 ha preso parte a svariati concorsi letterari, vincendone tre.'],
  ['Biagio Antonacci', 'Il secondo album viene pubblicato nel 1991.'],
  ['Elodie', 'Nel 2008, a diciotto anni, ha fatto un provino per X Factor, ma è stata esclusa prima dei live show.'],
  ['Emma Marrone', "Nel 2014 è stata scelta come rappresentante dell'Italia all'Eurovision Song Contest con il brano La mia città."],
  ['Fabrizio De André', "In quasi quarant'anni di attività ha inciso quattordici album in studio, più canzoni pubblicate solo come singoli."],
  ['Gianna Nannini', 'Nel 1987 ha venduto oltre un milione di copie con la compilation Maschi e altri.'],
  ['Laura Pausini', 'Ha collaborato con i più grandi artisti di fama internazionale.'],
  ['Marco Mengoni', "Nel 2014 è stato eletto Miglior cantante italiano ai Nickelodeon Kids' Choice Awards."],
  ['Max Pezzali', "Nel 1993 ha scritto Aeroplano per Caterina Rappoccio e L'ultimo bicchiere per Nikki."],
  ['Miley Cyrus', 'Alla fine del 2009 Billboard la inserisce al quarto posto tra le artiste più remunerate.'],
  ['Renato Zero', 'Ha scritto più di cinquecento canzoni, oltre a numerosi testi e musiche per altri interpreti.'],
  ['Sabrina Carpenter', "Il sesto album Short n' Sweet (2024) ha raggiunto la vetta della Billboard 200 e vinto due Grammy Awards."],
  ['Tananai', 'Nel febbraio 2023 ha partecipato per la seconda volta al Festival di Sanremo con il brano Tango, classificandosi quinto.'],
  ['Tiziano Ferro', 'Nel corso della carriera ha venduto oltre 20 milioni di dischi, soprattutto in Europa e in America Latina.'],
  ['Ultimo', 'Nel 2018 ha vinto il Festival di Sanremo nella sezione Nuove Proposte con Il ballo delle incertezze.'],
  ['Vasco Rossi', 'Definitosi «provocautore», è considerato uno dei più rappresentativi esponenti del rock italiano.'],
  ['Zucchero', "Nel 1987 è uscito l'album Blue's, con cui ha vinto il Festivalbar."],
  ['Brad Pitt', "Ha ricevuto altre due candidature all'Oscar come miglior film per La grande scommessa e F1 - Il film."],
  ['Denzel Washington', 'È stato un frequente collaboratore di registi come Spike Lee, Antoine Fuqua e Tony Scott.'],
  ['Dwayne Johnson', 'Ha vinto diciannove titoli in WWE, di cui dieci mondiali.'],
  ['Johnny Depp', "Nel 1987 è stato scelto per il ruolo dell'agente Tom Hanson ne I quattro della scuola di polizia."],
  ['Meryl Streep', 'Nel 1980 ha vinto il suo primo Premio Oscar come miglior attrice non protagonista per Kramer contro Kramer.'],
  ['Scarlett Johansson', "Si è imposta all'attenzione internazionale nel 1998 con il ruolo della giovane Grace ne L'uomo che sussurrava ai cavalli."],
  ['Sydney Sweeney', 'Nel 2022 ha ricevuto due candidature ai Primetime Emmy, una per Euphoria e una per The White Lotus.'],
  ['Tom Cruise', 'Ha raggiunto la fama internazionale nel 1986 con il ruolo in Top Gun.'],
  ['Vin Diesel', 'Nel 1994 ha scritto e diretto il cortometraggio Multi-Facial, presentato al Festival di Cannes nel 1995.'],
  ['Zendaya', 'Nel 2010 è stata tra le protagoniste della sitcom A tutto ritmo su Disney Channel.'],
  ['Andrea Pirlo', 'Soprannominato il Maestro e il Metronomo, è considerato uno dei più grandi centrocampisti di tutti i tempi.'],
  ['Francesco Totti', "Con le nazionali giovanili ha segnato 18 gol e vinto l'Europeo Under-21 nel 1996."],
  ['Gianluigi Buffon', 'Detiene il record di imbattibilità in Serie A: 974 minuti nella stagione 2015-2016.'],
  ['Paolo Maldini', 'Con la maglia azzurra ha detenuto i record di presenze totali (126) e da capitano (74).'],
  ['Roberto Baggio', 'Occupa la 16ª posizione, primo italiano, nella classifica dei migliori calciatori del XX secolo di World Soccer.'],
  ['Amadeus', 'Per cinque edizioni consecutive, dal 2020 al 2024, è stato conduttore e direttore artistico del Festival di Sanremo.'],
  ['Carlo Conti', 'Ha condotto il Festival di Sanremo nel 2016, nel 2017 e nel 2025.'],
  ['Gerry Scotti', 'Ha condotto Chi vuol essere milionario? dal 2000 al 2011.'],
  ['Fabio Cannavaro', 'Campione del mondo nel 2006 con la nazionale italiana, della quale è stato capitano.'],
  ['Federica Brignone', 'Nel 2020 ha vinto la Coppa del Mondo generale di sci alpino.'],
  ['Alessandro Magno', "È considerato uno dei principali condottieri della storia e uno dei più geniali strateghi e valorosi condottieri, con tattiche tutt'ora studiate e valorizzate in quanto grandi esempi di genio militare."],
  ['Cristoforo Colombo', 'Fu tra i più importanti protagonisti delle grandi scoperte geografiche europee a cavallo tra il XV e il XVI secolo.'],
]);

// Due ex calciatori avevano la stessa professione: Cannavaro è un difensore.
const PROFESSIONI_DISTINTE = new Map([
  ['Fabio Cannavaro', 'Un allenatore ed ex difensore italiano.'],
  ['Federica Brignone', 'Una sciatrice alpina italiana, specialista di supergigante e slalom gigante.'],
]);

const ANAGRAFICHE_DISTINTE = new Map([
  ['Alessandro Magno', 'Nasce a Pella il 20 o 21 luglio 356 a.C.'],
]);

const CARRIERE_DISTINTE = new Map([
  ['Federica Brignone', 'Campionessa olimpica nel supergigante e nello slalom gigante a Milano Cortina 2026.'],
]);

const EPOCA_GENERICA = /^(?:Considerato|È ritenuto|È considerato|Definitosi)\b/;
for (const persona of banca.persone ?? []) {
  // Una banca già normalizzata può avere fatti d'epoca più recenti
  // (epoche-distinte.mjs): si sostituisce solo l'epoca generica di standing.
  const fatto = FATTI_DISTINTI.get(persona.nome);
  if (fatto && (!giaNormalizzate.has(persona.nome) || EPOCA_GENERICA.test(persona.indizi[1]?.testo ?? ''))) {
    persona.indizi[1].testo = fatto;
  }
  const professione = PROFESSIONI_DISTINTE.get(persona.nome);
  if (professione) persona.indizi[0].testo = professione;
  const carriera = CARRIERE_DISTINTE.get(persona.nome);
  if (carriera) persona.indizi[2].testo = carriera;
  const anagrafica = ANAGRAFICHE_DISTINTE.get(persona.nome);
  if (anagrafica) persona.indizi[3].testo = anagrafica;
}

// Lo spazio prima della punteggiatura arriva dal testo di Wikipedia: via.
for (const persona of banca.persone ?? []) {
  for (const indizio of persona.indizi ?? []) {
    indizio.testo = indizio.testo.replace(/\s+([.,;:!?])/g, '$1');
  }
}

banca.version = 3;
banca.nota = 'Quattro indizi per persona, di tipi diversi: professione, epoca, carriera e al massimo un dato anagrafico, mai nei primi due. `verificato` dice che il testo è ricavato dalla voce citata e vi compare; la revisione umana resta a campione su trenta persone.';
writeFileSync(bancaPath, `${JSON.stringify(banca, null, 2)}\n`, 'utf8');

// Campione di trenta, distribuito fra i quattro ambiti.
const perAmbito = new Map();
for (const persona of banca.persone ?? []) {
  if (!perAmbito.has(persona.ambito)) perAmbito.set(persona.ambito, []);
  perAmbito.get(persona.ambito).push(persona);
}
const campione = [];
for (let giro = 0; campione.length < 30 && giro < 20; giro += 1) {
  for (const gruppo of [1, 2, 3, 4]) {
    const persona = perAmbito.get(gruppo)?.[giro];
    if (persona && campione.length < 30) campione.push(persona);
  }
}

const inizio = '<!-- CELEBRITA-INDIZI:INIZIO -->';
const fine = '<!-- CELEBRITA-INDIZI:FINE -->';
const righe = [inizio, '', '## Banca indizi Celebrità (revisione a campione)', ''];
righe.push('Generata da `scripts/banche/genera-indizi.mjs` e normalizzata da');
righe.push('`scripts/banche/normalizza-indizi.mjs`: quattro tipi diversi per persona');
righe.push(`(professione, epoca, carriera, anagrafica), con al massimo un dato di nascita e mai nei primi due.`);
righe.push('Campione di **30 persone**, distribuito fra i quattro ambiti, dalla voce di it.wikipedia citata su ogni riga.');
righe.push('');
righe.push('| Persona | Ambito | Indizi (professione → anagrafica) |');
righe.push('| --- | --- | --- |');
for (const persona of campione) {
  const indizi = persona.indizi
    .map((clue, index) => `${index + 1}. ${clue.testo} _(${clue.tipo})_`)
    .join('<br>');
  righe.push(`| **${persona.nome}** | ${persona.ambito} · ${persona.sottoAmbito} | ${indizi} |`);
}
righe.push('', fine);

const blocco = righe.join('\n');
const corrente = readFileSync(reviewPath, 'utf8');
const start = corrente.indexOf(inizio);
const end = corrente.indexOf(fine);
const prossimo = start >= 0 && end > start
  ? `${corrente.slice(0, start)}${blocco}${corrente.slice(end + fine.length)}`
  : `${corrente.trimEnd()}\n\n${blocco}\n`;
writeFileSync(reviewPath, prossimo, 'utf8');

const conteggi = {};
for (const persona of banca.persone ?? []) conteggi[persona.ambito] = (conteggi[persona.ambito] ?? 0) + 1;
console.log(`${banca.persone.length} persone normalizzate, campione ${campione.length}, per ambito ${JSON.stringify(conteggi)}`);