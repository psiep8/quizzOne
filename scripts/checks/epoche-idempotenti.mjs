/**
 * Prove su `epoche-distinte.mjs`:
 *  1. è idempotente: due giri consecutivi danno un file identico byte per byte;
 *  2. un'epoca che rispetta già la regola non viene sostituita;
 *  3. una frase che giudica un'opera o un progetto, non la persona, non è una
 *     candidata: la voce resta com'è anche se la frase «sembra» di standing;
 *  4. una clausola appositiva che giudica un altro (un nome proprio seguito da
 *     «considerato…») non diventa un'epoca della persona;
 *  5. una frase autonoma che attribuisce alla persona un mestiere che non è il
 *     suo («il più abile talent scout») non è una candidata, mentre
 *     un'enumerazione che nomina già la professione della persona resta;
 *  6. un episodio di sanzione o incidente («Ritenuto responsabile…, fu multato»)
 *     non è un fatto d'epoca, mentre una responsabilità positiva («responsabile
 *     della rinascita del genere») resta.
 *
 * Ogni prova lavora su una banca finta in una cartella temporanea, con cache
 * finta: nessuna richiesta a Wikipedia e nessun tocco alla banca vera.
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const script = join(root, 'scripts', 'banche', 'epoche-distinte.mjs');
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

const scrittrici = [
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

// La frase contiene un marcatore d'epoca («Novecento») e un'apertura di
// standing: senza il controllo sull'oggetto passerebbe.
const soloProgetto = [
  {
    nome: 'Ada Lovelace',
    titolo: 'Ada Lovelace',
    epoca: 'Nel 1833 conobbe Charles Babbage.',
    datata: true,
    intro: 'Considerato uno tra i progetti più ambiziosi del Novecento.',
  },
];

// La clausola dopo la virgola descrive John Hammond, non la persona: alzandone
// l'iniziale sembra un giudizio di standing e non nomina nessun'opera.
const soloAltro = [
  {
    nome: 'Ada Lovelace',
    titolo: 'Ada Lovelace',
    epoca: 'Nel 1833 conobbe Charles Babbage.',
    datata: true,
    intro: "Poiché questi non era disponibile, egli chiamò John Hammond, considerato il più abile talent scout dell'industria discografica, colui che aveva scoperto Bob Dylan e in precedenza aveva ingaggiato artisti come Billie Holiday.",
  },
];

// Frase intera, senza il nome di nessuno: il mestiere giudicato non è quello
// della persona, quindi parla d'altri anche se non nomina nessun'opera.
const soloMestiere = [
  {
    nome: 'Ada Lovelace',
    titolo: 'Ada Lovelace',
    epoca: 'Nel 1833 conobbe Charles Babbage.',
    datata: true,
    intro: "Considerato il più abile talent scout dell'industria discografica.",
  },
];

// Un episodio è un fatto puntuale, non un'epoca: la frase apre con un giudizio
// di responsabilità ma racconta una sanzione.
const soloSanzione = [
  {
    nome: 'Ada Lovelace',
    titolo: 'Ada Lovelace',
    epoca: 'Nel 1833 conobbe Charles Babbage.',
    datata: true,
    intro: "Ritenuto responsabile dell'accaduto, gli venne tolto il risultato ottenuto, fu multato di 50.000 dollari e venne messo sotto osservazione fino al termine del campionato.",
  },
  {
    nome: 'Mary Shelley',
    titolo: 'Mary Shelley',
    epoca: 'Nel 1818 pubblicò Frankenstein.',
    datata: true,
    intro: 'Considerato responsabile della rinascita del genere.',
  },
];

// Il mestiere altrui è in coda a un'enumerazione che nomina già la professione
// della persona: la frase parla di lei e va tenuta.
const mestiereEnumerato = [
  {
    nome: 'Ada Lovelace',
    titolo: 'Ada Lovelace',
    epoca: 'Nel 1833 conobbe Charles Babbage.',
    datata: true,
    intro: 'Considerata una delle più grandi scrittrici e produttrici della sua epoca.',
  },
];

const indizi = (persona, titolo) => [
  { livello: 'ampio', testo: 'Una scrittrice britannica.', fonte: `https://it.wikipedia.org/wiki/${titolo}`, verificato: true, tipo: 'professione' },
  { livello: 'ampio', testo: persona.epoca, fonte: `https://it.wikipedia.org/wiki/${titolo}`, verificato: true, tipo: 'epoca' },
  { livello: 'specifico', testo: "Ha firmato un'opera entrata nella storia della letteratura.", fonte: `https://it.wikipedia.org/wiki/${titolo}`, verificato: true, tipo: 'carriera' },
  { livello: 'specifico', testo: 'Nasce in Inghilterra nel XIX secolo.', fonte: `https://it.wikipedia.org/wiki/${titolo}`, verificato: true, tipo: 'anagrafica' },
];

function prepara(cartella, persone) {
  const banca = join(cartella, 'banca.json');
  const cache = join(cartella, 'cache.json');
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
  return { banca, cache };
}

function giro(banca, cache) {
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

function conCartella(prova) {
  const cartella = mkdtempSync(join(tmpdir(), 'epoche-idempotenti-'));
  try {
    return prova(cartella);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
}

const errori = [];

conCartella((cartella) => {
  const { banca, cache } = prepara(cartella, scrittrici);
  const prima = sha(banca);
  const primoGiro = giro(banca, cache);
  const dopoPrimo = sha(banca);
  const secondoGiro = giro(banca, cache);
  const dopoSecondo = sha(banca);

  const dopo = JSON.parse(readFileSync(banca, 'utf8')).persone.map((p) => p.indizi[1].testo);
  if (dopoPrimo === prima) errori.push('il primo giro non ha cambiato nessuna epoca');
  if (dopoSecondo !== dopoPrimo) errori.push('il secondo giro ha cambiato il file');
  if (scrittrici.some((persona, indice) => persona.datata && dopo[indice] === persona.epoca)) errori.push('una epoca datata è rimasta');
  if (scrittrici.some((persona, indice) => !persona.datata && dopo[indice] !== persona.epoca)) errori.push("un'epoca già valida è stata sostituita");
  if (!/già uguali: 3/.test(secondoGiro)) errori.push(`il secondo giro non riconosce le epoche già a posto:\n${secondoGiro}`);
  if (!/già uguali: 1/.test(primoGiro)) errori.push(`il primo giro non lascia stare l'epoca valida:\n${primoGiro}`);
});

conCartella((cartella) => {
  const { banca, cache } = prepara(cartella, soloProgetto);
  const prima = sha(banca);
  const uscita = giro(banca, cache);
  if (sha(banca) !== prima) errori.push('una frase su un progetto ha cambiato la banca');
  if (!/con candidato: 0/.test(uscita)) errori.push(`la frase su un progetto è stata accettata:\n${uscita}`);
});

conCartella((cartella) => {
  const { banca, cache } = prepara(cartella, soloAltro);
  const prima = sha(banca);
  const uscita = giro(banca, cache);
  if (sha(banca) !== prima) errori.push("una frase su un'altra persona ha cambiato la banca");
  if (!/con candidato: 0/.test(uscita)) errori.push(`la frase su un'altra persona è stata accettata:\n${uscita}`);
});

conCartella((cartella) => {
  const { banca, cache } = prepara(cartella, soloMestiere);
  const prima = sha(banca);
  const uscita = giro(banca, cache);
  if (sha(banca) !== prima) errori.push('una frase su un mestiere altrui ha cambiato la banca');
  if (!/con candidato: 0/.test(uscita)) errori.push(`la frase sul mestiere altrui è stata accettata:\n${uscita}`);
});

conCartella((cartella) => {
  const { banca, cache } = prepara(cartella, soloSanzione);
  const prima = sha(banca);
  const uscita = giro(banca, cache);
  const dopo = JSON.parse(readFileSync(banca, 'utf8')).persone.map((p) => p.indizi[1].testo);
  if (dopo[0] !== soloSanzione[0].epoca) errori.push(`la frase sulla sanzione ha cambiato la banca: ${dopo[0]}`);
  if (!/con candidato: 1; già uguali: 0; senza: 1/.test(uscita)) errori.push(`la frase sulla sanzione è stata accettata:\n${uscita}`);
  if (dopo[1] !== soloSanzione[1].intro) errori.push(`la responsabilità positiva è stata scartata: ${dopo[1]}`);
});

conCartella((cartella) => {
  const { banca, cache } = prepara(cartella, mestiereEnumerato);
  const uscita = giro(banca, cache);
  const dopo = JSON.parse(readFileSync(banca, 'utf8')).persone[0].indizi[1].testo;
  if (!/con candidato: 1/.test(uscita)) errori.push(`l'enumerazione con la professione giusta è stata scartata:\n${uscita}`);
  if (dopo !== mestiereEnumerato[0].intro) errori.push(`l'epoca dell'enumerazione non è quella attesa: ${dopo}`);
});

// PP-05: anche se il testo è già quello giusto, l'indizio d'epoca deve avere
// tipo epoca, livello ampio e verificato; gli altri campi restano intatti e il
// secondo giro non cambia più il file.
conCartella((cartella) => {
  const { banca, cache } = prepara(cartella, [scrittrici[2]]);
  const dati = JSON.parse(readFileSync(banca, 'utf8'));
  dati.persone[0].indizi[1] = {
    livello: 'specifico',
    testo: scrittrici[2].epoca,
    fonte: 'https://it.wikipedia.org/wiki/Emily_Bront%C3%AB',
    tipo: 'carriera',
    extra: 'da conservare',
  };
  writeFileSync(banca, `${JSON.stringify(dati, null, 2)}\n`, 'utf8');
  giro(banca, cache);
  const dopoPrimo = sha(banca);
  const clue = JSON.parse(readFileSync(banca, 'utf8')).persone[0].indizi[1];
  if (clue.testo !== scrittrici[2].epoca) errori.push('PP-05: il testo valido è stato cambiato');
  if (clue.tipo !== 'epoca') errori.push(`PP-05: tipo non normalizzato (${clue.tipo})`);
  if (clue.livello !== 'ampio') errori.push(`PP-05: livello non normalizzato (${clue.livello})`);
  if (clue.verificato !== true) errori.push(`PP-05: verificato non normalizzato (${clue.verificato})`);
  if (clue.extra !== 'da conservare') errori.push('PP-05: campo extra perso');
  giro(banca, cache);
  if (sha(banca) !== dopoPrimo) errori.push('PP-05: la normalizzazione non è idempotente');
});

if (errori.length) {
  for (const errore of errori) console.error(`EPOCHE — no: ${errore}`);
  process.exit(1);
}
console.log("EPOCHE — ok: due giri identici, epoca valida lasciata, frasi su un progetto, su un altro, su un mestiere altrui e su una sanzione scartate, enumerazione con la professione giusta tenuta");
