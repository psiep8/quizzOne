#!/usr/bin/env node
/**
 * N-21: porta la banca Celebrità a quattro ambiti e aggiunge le persone
 * necessarie per averne almeno sessanta per ambito.
 *
 * Lo script è idempotente: chi c'è già non viene duplicato e lo sport passa
 * dall'ambito 3 (vecchio raggruppamento) all'ambito 4.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const path = join(root, 'apps', 'backend', 'src', 'main', 'resources', 'questions', 'celebrita-ambiti.json');
const banca = JSON.parse(readFileSync(path, 'utf8'));

const nuove = [
  // Ambito 1 — arte
  ['Caravaggio', 1, 'arte'], ['Diego Velázquez', 1, 'arte'], ['Francisco Goya', 1, 'arte'],
  ['Henri Matisse', 1, 'arte'], ['Johannes Vermeer', 1, 'arte'], ['Raffaello Sanzio', 1, 'arte'],
  ['Rembrandt', 1, 'arte'],
  // Ambito 1 — letteratura
  ['Franz Kafka', 1, 'letteratura'], ['Gabriel García Márquez', 1, 'letteratura'],
  ['George Orwell', 1, 'letteratura'], ['Giacomo Leopardi', 1, 'letteratura'],
  ['Italo Calvino', 1, 'letteratura'], ['Jane Austen', 1, 'letteratura'],
  ['Lev Tolstoj', 1, 'letteratura'],
  // Ambito 1 — scienza
  ['Ada Lovelace', 1, 'scienza'], ['Alan Turing', 1, 'scienza'], ['Alexander Fleming', 1, 'scienza'],
  ['Enrico Fermi', 1, 'scienza'], ['Gregor Mendel', 1, 'scienza'], ['Guglielmo Marconi', 1, 'scienza'],
  ['Rita Levi-Montalcini', 1, 'scienza'],
  // Ambito 1 — storia
  ['Alessandro Magno', 1, 'storia'], ["Giovanna d'Arco", 1, 'storia'], ['Lenin', 1, 'storia'],
  ['Marco Polo', 1, 'storia'], ['Pericle', 1, 'storia'], ['Ramses II', 1, 'storia'],
  ['Simón Bolívar', 1, 'storia'],
  // Ambito 4 — sport e motori
  ['Alex Zanardi', 4, 'sport'], ['Ayrton Senna', 4, 'sport'], ['Carl Lewis', 4, 'sport'],
  ['Eddy Merckx', 4, 'sport'], ['Eliud Kipchoge', 4, 'sport'], ['Fabio Cannavaro', 4, 'sport'],
  ['Filippo Tortu', 4, 'sport'], ['Gino Bartali', 4, 'sport'], ['Gregorio Paltrinieri', 4, 'sport'],
  ['Javier Zanetti', 4, 'sport'], ['Jesse Owens', 4, 'sport'], ['Jury Chechi', 4, 'sport'],
  ['Kobe Bryant', 4, 'sport'], ['Marco Pantani', 4, 'sport'], ['Megan Rapinoe', 4, 'sport'],
  ['Nadia Comăneci', 4, 'sport'], ['Pelé', 4, 'sport'], ['Ronaldo Nazário', 4, 'sport'],
  ['Tadej Pogačar', 4, 'sport'], ['Valentino Rossi', 4, 'sport'], ['Zinédine Zidane', 4, 'sport'],
  ['Alberto Ascari', 4, 'sport'], ['Babe Ruth', 4, 'sport'], ['Floyd Mayweather', 4, 'sport'],
  ['Paavo Nurmi', 4, 'sport'], ['Kevin De Bruyne', 4, 'sport'], ['Muhammad Ali', 4, 'sport'],
];

// Lo sport lascia il vecchio ambito 3: ora ha una manche tutta sua.
for (const persona of banca.persone) {
  if (persona.sottoAmbito === 'sport' && persona.ambito === 3) persona.ambito = 4;
}

const presenti = new Set(banca.persone.map((persona) => persona.nome.toLowerCase()));
for (const [nome, ambito, sottoAmbito] of nuove) {
  if (presenti.has(nome.toLowerCase())) continue;
  banca.persone.push({ nome, ambito, sottoAmbito });
  presenti.add(nome.toLowerCase());
}

banca.ambiti = {
  '1': { nome: 'Arte, Letteratura, Storia, Scienza', sottoAmbiti: ['arte', 'letteratura', 'scienza', 'storia'] },
  '2': { nome: 'Musica', sottoAmbiti: ['musica'] },
  '3': { nome: 'Cinema, TV, Spettacolo, Attualità', sottoAmbiti: ['cinema', 'tv', 'spettacolo', 'attualità'] },
  '4': { nome: 'Sport, Motori', sottoAmbiti: ['sport'] },
};
banca.nota = 'Riclassificazione delle persone nei quattro ambiti delle manche di Indovina chi. Ambito 1 = Arte, Letteratura, Storia, Scienza; 2 = Musica; 3 = Cinema, TV, Spettacolo, Attualità; 4 = Sport, Motori. File versionato perché media-it.json è locale: l\'audit conta le persone per ambito anche in CI.';

writeFileSync(path, `${JSON.stringify(banca, null, 2)}\n`, 'utf8');
const conteggi = {};
for (const persona of banca.persone) conteggi[persona.ambito] = (conteggi[persona.ambito] ?? 0) + 1;
console.log(`${banca.persone.length} persone, per ambito: ${JSON.stringify(conteggi)}`);