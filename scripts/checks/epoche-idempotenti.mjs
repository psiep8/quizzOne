/**
 * Prova che `epoche-distinte.mjs` è idempotente: due giri consecutivi sulla
 * stessa banca danno un file identico byte per byte, e un'epoca che rispetta
 * già la regola non viene sostituita.
 *
 * Lavora su una copia in una cartella temporanea, con banca e cache finte:
 * nessuna richiesta a Wikipedia e nessun tocco alla banca vera.
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const script = join(root, 'scripts', 'banche', 'epoche-distinte.mjs');

// Due epoche datate da sostituire, una già di standing da lasciare com'è.
const persone = [
  {
    nome: 'Ada Lovelace',
    titolo: 'Ada Lovelace',
    epoca: 'Nel 1833 conobbe Charles Babbage.',
    datata: true,
    intro: "È considerata la prima programmatrice della storia dell'informatica.",
  },
  {
    nome: 'Mary Shelley',
    titolo: 'Mary Shelley',
    epoca: 'Nel 1818 pubblicò Frankenstein.',
    datata: true,
    intro: 'Figura di spicco del Romanticismo inglese, è ricordata per il suo romanzo gotico.',
  },
  {
    nome: 'Emily Brontë',
    titolo: 'Emily Brontë',
    epoca: 'È considerata una delle principali scrittrici del Romanticismo inglese.',
    datata: false,
    // Nessuna frase di standing nel testo: l'unica scelta valida è quella attuale.
    intro: 'Nel 1847 pubblicò il suo unico romanzo, firmato con uno pseudonimo maschile.',
  },
];

const indizi = (persona, titolo) => [
  { livello: 'ampio', testo: 'Una scrittrice britannica.', fonte: `https://it.wikipedia.org/wiki/${titolo}`, verificato: true, tipo: 'professione' },
  { livello: 'ampio', testo: persona.epoca, fonte: `https://it.wikipedia.org/wiki/${titolo}`, verificato: true, tipo: 'epoca' },
  { livello: 'specifico', testo: "Ha firmato un'opera entrata nella storia della letteratura.", fonte: `https://it.wikipedia.org/wiki/${titolo}`, verificato: true, tipo: 'carriera' },
  { livello: 'specifico', testo: 'Nasce in Inghilterra nel XIX secolo.', fonte: `https://it.wikipedia.org/wiki/${titolo}`, verificato: true, tipo: 'anagrafica' },
];

const cartella = mkdtempSync(join(tmpdir(), 'epoche-idempotenti-'));
const banca = join(cartella, 'banca.json');
const cache = join(cartella, 'cache.json');
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

function prepara() {
  writeFileSync(
    banca,
    `${JSON.stringify(
      {
        persone: persone.map((persona) => ({
          nome: persona.nome,
          ambito: 1,
          sottoAmbito: 'letteratura',
          pagina: `https://it.wikipedia.org/wiki/${persona.titolo}`,
          indizi: indizi(persona, persona.titolo),
        })),
      },
      null,
      2,
    )}\n`,
    'utf8',
  );
  const dati = {};
  for (const persona of persone) {
    dati[`intro:${persona.titolo}`] = persona.intro;
    dati[`body:${persona.titolo}`] = 'Corpo della voce, senza altre frasi utili.';
  }
  writeFileSync(cache, JSON.stringify(dati), 'utf8');
}

function giro() {
  const esito = spawnSync(
    process.execPath,
    [script, '--scrivi', '--tutte', `--banca=${banca}`, `--cache=${cache}`],
    { encoding: 'utf8' },
  );
  if (esito.status !== 0) {
    throw new Error(`epoche-distinte è uscito ${esito.status}\n${esito.stderr}`);
  }
  return esito.stdout;
}

let errore = '';
try {
  prepara();
  const prima = sha(banca);
  const primoGiro = giro();
  const dopoPrimo = sha(banca);
  const secondoGiro = giro();
  const dopoSecondo = sha(banca);

  const dopo = JSON.parse(readFileSync(banca, 'utf8')).persone.map((p) => p.indizi[1].testo);
  const datateRimaste = persone.some((persona, indice) => persona.datata && dopo[indice] === persona.epoca);
  const validaCambiata = persone.some((persona, indice) => !persona.datata && dopo[indice] !== persona.epoca);

  if (dopoPrimo === prima) errore = 'il primo giro non ha cambiato nessuna epoca';
  else if (dopoSecondo !== dopoPrimo) errore = 'il secondo giro ha cambiato il file';
  else if (datateRimaste) errore = 'una epoca datata è rimasta';
  else if (validaCambiata) errore = "un'epoca già valida è stata sostituita";
  else if (!/già uguali: 3/.test(secondoGiro)) errore = `il secondo giro non riconosce le epoche già a posto:\n${secondoGiro}`;
  else if (!/già uguali: 1/.test(primoGiro)) errore = `il primo giro non lascia stare l'epoca valida:\n${primoGiro}`;
} catch (e) {
  errore = e instanceof Error ? e.message : String(e);
} finally {
  rmSync(cartella, { recursive: true, force: true });
}

if (errore) {
  console.error(`EPOCHE — no: ${errore}`);
  process.exit(1);
}
console.log('EPOCHE — ok: due giri consecutivi danno la stessa banca (2 epoche sostituite, 1 valida lasciata, testo invariato al secondo giro)');
