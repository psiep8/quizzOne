#!/usr/bin/env node
/**
 * N-22 — l'indizio d'epoca non ripete la professione.
 *
 * La banca generata scriveva il secondo indizio come «Secolo: professione»,
 * cioè la stessa cosa del primo con un secolo davanti. Qui ogni epoca diventa
 * un fatto d'epoca distinto, preso dalla stessa voce di Wikipedia: una frase
 * ancorata a un periodo (secolo, decennio, anno, movimento) che non ripete né
 * la professione, né la carriera, né la nascita.
 *
 * Regole, le stesse del controllo Java:
 *  - `verificato` resta vero solo se la frase compare nella voce, dopo la
 *    normalizzazione (senza parentesi, come fa il generatore);
 *  - la frase non nomina la persona e non è una data di nascita;
 *  - condivide meno di quattro parole piene, o meno del 60 per cento delle
 *    parole dell'indizio più breve, con gli altri tre indizi.
 *
 * Uso:
 *   node scripts/banche/epoche-distinte.mjs --report [--limit 20] [--only "Nome"]
 *   node scripts/banche/epoche-distinte.mjs --scrivi
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const args = process.argv.slice(2);
const opzione = (nome) => {
  const unito = args.find((argomento) => argomento.startsWith(`--${nome}=`));
  if (unito) return unito.slice(nome.length + 3);
  const indice = args.indexOf(`--${nome}`);
  return indice >= 0 ? args[indice + 1] : '';
};
// Banca e cache fuori dal repository servono alla verifica di idempotenza.
const bancaPath = opzione('banca')
  ? resolve(opzione('banca'))
  : join(root, 'apps', 'backend', 'src', 'main', 'resources', 'questions', 'celebrita-indizi.json');

const scrivi = args.includes('--scrivi');
const soloReport = args.includes('--report') || !scrivi;
const onlyIndex = args.indexOf('--only');
const only = onlyIndex >= 0 ? String(args[onlyIndex + 1] ?? '').toLowerCase() : '';
const limitIndex = args.indexOf('--limit');
const limite = limitIndex >= 0 ? Number(args[limitIndex + 1]) : 0;

const API = 'https://it.wikipedia.org/w/api.php';
const UA = 'quizzOneCelebrityBank/1.0 (banca indizi per una serata privata; no crawl)';
const BLOCCO = 20;

const SECOLI = /^(Primo|Secondo|Terzo|Quarto|Quinto|Sesto|Settimo)?\s*secolo|^(Trecento|Quattrocento|Cinquecento|Seicento|Settecento|Ottocento|Novecento|Duemila)/i;
const ANCORA = /\b(1[0-9]{3}|20[0-2][0-9])\b|\b\d{1,3}\s*a\.\s*C\.|\b(secolo|secoli|Trecento|Quattrocento|Cinquecento|Seicento|Settecento|Ottocento|Novecento|Duemila)\b|\banni\s+(dieci|venti|trenta|quaranta|cinquanta|sessanta|settanta|ottanta|novanta)\b|\b(decennio|periodo|epoca|dopoguerra|anteguerra|Rinascimento|Barocco|Illuminismo|Romanticismo|Medioevo|Belle Époque|Restaurazione|Risorgimento|Verismo|Naturalismo|Simbolismo|Cubismo|Surrealismo|Futurismo|Impressionismo|Espressionismo)\b/i;
const PERIODO_PIENO = /\b(secolo|secoli|decennio|periodo|epoca|dopoguerra|anteguerra|Rinascimento|Barocco|Illuminismo|Romanticismo|Medioevo|Belle Époque|Restaurazione|Risorgimento|Verismo|Naturalismo|Simbolismo|Cubismo|Surrealismo|Futurismo|Impressionismo|Espressionismo)\b/i;
// Contesto storico o artistico: movimento, epoca, stile, posizione nella storia
// del genere. Un evento datato non basta e non viene mai scelto.
const CONTESTO = /\b(Rinascimento|Barocco|Illuminismo|Romanticismo|Neoclassicismo|Verismo|Naturalismo|Simbolismo|Decadentismo|Futurismo|Cubismo|Surrealismo|Impressionismo|Espressionismo|Pop art|Belle Époque|Risorgimento|dopoguerra|secolo|secoli|epoca|periodo|generazione|corrente|movimento|avanguardia|scena|genere|stile|influenz|considerat[oa]|ritenut[oa]|pionier|padre|caposcuola|esponente|icona)\b/i;
// Per il corpo servono marcatori forti: «periodo» da solo pesca trame di film.
const CONTESTO_FORTE = /\b(Rinascimento|Barocco|Illuminismo|Romanticismo|Neoclassicismo|Verismo|Naturalismo|Simbolismo|Decadentismo|Futurismo|Cubismo|Surrealismo|Impressionismo|Espressionismo|Pop art|Belle Époque|Risorgimento|dopoguerra|secolo|secoli|generazione|corrente|movimento|avanguardia|considerat[oa]|ritenut[oa]|pionier|caposcuola|esponente|icona)\b/i;

const fold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const loose = (value) => fold(value).replace(/[^a-z0-9]+/g, ' ').trim();
const words = (value) => loose(value);

const VUOTE = new Set(`di a da in con su per tra fra il lo la i gli le un uno una e ed che chi cui ha hanno nel nella nelle nei negli del della delle dei degli al alla alle allo ai agli si sono piu come dopo anche ma non o anni anno suo sua suoi sue fu essere stato stata stati state viene venne dalla dal dell all nell sull`.split(' '));
const piene = (value) => [...new Set(words(value).split(' ').filter((w) => w.length >= 4 && !VUOTE.has(w)))];
const passaggioComune = (a, b) => {
  const x = words(a).split(' ');
  const y = words(b).split(' ');
  let best = 0;
  for (let i = 0; i < x.length; i += 1) {
    for (let j = 0; j < y.length; j += 1) {
      let k = 0;
      while (i + k < x.length && j + k < y.length && x[i + k] === y[j + k]) k += 1;
      if (k > best) best = k;
    }
  }
  return best;
};

/** Stesso metro del test: contenuto, copertura delle parole piene, passaggio comune. */
function ripete(primo, secondo) {
  const a = words(primo);
  const b = words(secondo);
  if (a.length < 25 || b.length < 25) return false;
  if (a.includes(b) || b.includes(a)) return true;
  const A = piene(a);
  const B = piene(b);
  const comuni = A.filter((w) => B.includes(w)).length;
  const minimo = Math.min(A.length, B.length);
  if (comuni >= 4 && minimo > 0 && comuni / minimo >= 0.6) return true;
  return passaggioComune(a, b) >= 6;
}

const PARTICLES = new Set(['de', 'del', 'della', 'di', 'da', 'dos', 'du', 'la', 'le', 'van', 'von', 'jr', 'sr', 'ii', 'iii', 'iv']);

/** La voce senza il nome: il generatore fa lo stesso prima di confrontare. */
function senzaNomeLoose(testo, nome) {
  let out = fold(String(testo ?? '').replace(/\([^()]*\)/g, ' '));
  for (const token of fold(nome).split(/[^\p{L}0-9]+/u)) {
    if (token.length < 3 || PARTICLES.has(token)) continue;
    out = out.replace(new RegExp(`(?<!\\p{L})${token}(?!\\p{L})`, 'gu'), ' ');
  }
  return out.replace(/[^a-z0-9]+/g, ' ').trim();
}
function mentionsName(text, name) {
  const haystack = fold(text);
  for (const token of fold(name).split(/[^\p{L}0-9]+/u)) {
    if (token.length < 3 || PARTICLES.has(token)) continue;
    const pattern = new RegExp(`(?<!\\p{L})${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'u');
    if (pattern.test(haystack)) return true;
  }
  return false;
}

function senzaParentesi(value) {
  let text = String(value ?? '');
  for (let giro = 0; giro < 5; giro += 1) {
    const next = text.replace(/\([^()]*\)/g, ' ');
    if (next === text) break;
    text = next;
  }
  return text;
}

function pulisci(value) {
  return String(value ?? '')
    .replace(/={2,}[^=]*={2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:–—-]+/, '')
    .replace(/[\s,;:–—-]+$/, '')
    .trim();
}

const ANAFORA = /^(Nel frattempo|In questo periodo|In tale periodo|In quel periodo|In quello stesso periodo|Sempre|Risale|Qui|Ivi|Egli|Ella|Esso|Essa|Dopo di che|Poco dopo|In seguito|Successivamente|Contemporaneamente|Tale|Questo|Questa|Ciò)\b/i;
const BIBLIOGRAFIA = /vol\.|\bed\.\b|a cura di|ISBN|doi:|https?:\/\/|Citazione|Template:|^\d{3,4}\s*:|pubblicato nel \d{4}\.$/i;
// Una lettera, un ricordo di famiglia o un necrologio non sono fatti d'epoca.
const NON_EPOCA = /["«»“”]|\b(Come puoi|puoi vedere|ho |mio |mia |nonno|nonna|padre|madre|fratello|sorella|figli|figlio|figlia|genitori|famiglia|moglie|marito|nipote|zio|zia|cugino|morì|muore|funerale|morte|decedette|scomparve)\b/i;
// Vita privata e frasi monche («Nel 1475 con Margherita di…»): non sono indizi.
const PRIVATO = /\b(sposò|sposato|sposata|si spos|conobbe|incontrò|amò|fidanz|amante|tradimenti|divorziò|convivenza)\b/i;
const MONCA = /^(Nel|Negli|Nell')\s+\d{3,4}(-\d{3,4})?\s+(con|il|la|i|gli|le)\s+[A-ZÀ-Ü]/;

/**
 * `severo` vale per il corpo della voce: lì una frase può iniziare con «Nel
 * frattempo» o essere una riga di bibliografia, e senza il resto del paragrafo
 * non si capisce. Si accettano solo frasi che aprono con un tempo esplicito.
 */
function frasiDi(extract, nome, severo = false) {
  // «H. G. Wells», «Mr.», «ecc.»: un punto dopo un'iniziale non chiude la frase.
  const protetto = senzaParentesi(extract)
    .replace(/\b([A-Z])\.\s(?=[A-Z])/g, '$1 ')
    .replace(/\b(Mr|Mrs|Sig|Sigg|Dott|Prof|Ing|Avv|ecc|cfr)\.\s/gi, '$1 ');
  return protetto
    .split(/(?<=[.!?;])\s+|\n+/)
    .map(pulisci)
    .filter((frase) => frase.length >= 40)
    .filter((frase) => !/^(AFI|In (latino|greco|egizio|ebraico|arabo|inglese)|Pronuncia|Trascrizione|Note|Bibliografia|Voci correlate|Altri progetti|Collegamenti esterni)/i.test(frase))
    .filter((frase) => !/^[*|!]/.test(frase))
    .filter((frase) => !/Categoria:|File:|Immagine:|\[\[|\]\]/.test(frase))
    .filter((frase) => !ANAFORA.test(frase))
    .filter((frase) => !BIBLIOGRAFIA.test(frase))
    .filter((frase) => !PRIVATO.test(frase))
    .filter((frase) => !MONCA.test(frase))
    .filter((frase) => !/^(Nasce|Nacque|Nato|Nata|È nato|È nata)\b/i.test(frase))
    .filter((frase) => !mentionsName(frase, nome))
    .filter((frase) => !/^(nato|nata|al secolo|pseudonimo di)\b/i.test(frase))
    .map((frase) => frase.replace(/[;,]$/, ''))
    .map((frase) => `${frase.charAt(0).toUpperCase()}${frase.slice(1)}`)
    .flatMap((frase) => conClausole(frase));
}

function punteggio(frase, indice) {
  let punti = 0;
  if (PERIODO_PIENO.test(frase)) punti += 3;
  // Il contesto storico-artistico vale più del singolo evento datato.
  if (/\b(Rinascimento|Barocco|Illuminismo|Romanticismo|Neoclassicismo|Verismo|Naturalismo|Simbolismo|Decadentismo|Futurismo|Cubismo|Surrealismo|Impressionismo|Espressionismo|Pop art|Belle Époque|Risorgimento|dopoguerra)\b/i.test(frase)) punti += 2;
  if (/\banni\s+(dieci|venti|trenta|quaranta|cinquanta|sessanta|settanta|ottanta|novanta)\b/i.test(frase)) punti += 2;
  if (/\b(1[0-9]{3}|20[0-2][0-9])\b/.test(frase) || /\ba\.\s*C\./.test(frase)) punti += 1;
  if (frase.length >= 60 && frase.length <= 150) punti += 0.5;
  punti += Math.max(0, 10 - indice) * 0.1;
  return punti;
}

/**
 * Coda della prima frase: dopo l'elenco delle professioni, l'introduzione
 * aggiunge il contesto («caposaldo del movimento della Pop art», «considerato
 * uno dei fondatori dell'Impressionismo»). È l'indizio d'epoca migliore, e non
 * è la professione.
 */
function clausoleContesto(extract, nome) {
  const prima = senzaParentesi(String(extract ?? '')).split(/(?<=[.!?])\s+/)[0] ?? '';
  const verbo = /\s(?:è|fu)\s+(?:stato|stata|stati|state|un|una|uno|il|lo|la|i|gli|le)\s+/i.exec(prima);
  if (!verbo) return [];
  const pezzi = pulisci(prima.slice(verbo.index + verbo[0].length)).split(/,\s+/).filter(Boolean);
  const risultati = [];
  for (let k = pezzi.length - 1; k >= 0; k -= 1) {
    const testo = pulisci(pezzi.slice(k).join(', '));
    if (testo.length < 40) continue;
    if (testo.length > 178) break;
    if (mentionsName(testo, nome)) continue;
    if (NON_EPOCA.test(testo) || PRIVATO.test(testo) || BIBLIOGRAFIA.test(testo)) continue;
    risultati.push(`${testo.charAt(0).toUpperCase()}${testo.slice(1)}${/[.!?]$/.test(testo) ? '' : '.'}`);
  }
  return risultati;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Cache locale: un giro interrotto non rifà le richieste già spese.
const cachePath = opzione('cache') ? resolve(opzione('cache')) : join(root, '.tmp-epoche-cache.json');
let cache = {};
try {
  cache = JSON.parse(readFileSync(cachePath, 'utf8'));
} catch {
  cache = {};
}
const salvaCache = () => writeFileSync(cachePath, JSON.stringify(cache), 'utf8');

async function fetchIntro(titoli) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', redirects: '1',
    prop: 'extracts', explaintext: '1', exintro: '1', exlimit: 'max',
    titles: titoli.join('|'),
  });
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(`${API}?${params}`, { headers: { 'user-agent': UA, accept: 'application/json' } });
    if (response.status === 429 || response.status >= 500) {
      await wait(6000 * (attempt + 1));
      continue;
    }
    if (!response.ok) return {};
    const json = await response.json();
    const pages = new Map(Object.values(json?.query?.pages ?? {})
      .filter((page) => page && page.missing === undefined)
      .map((page) => [fold(page.title), page]));
    const result = {};
    for (const titolo of titoli) {
      const page = pages.get(fold(titolo));
      if (page && String(page.extract ?? '').trim()) result[titolo] = String(page.extract);
    }
    return result;
  }
  return {};
}

/** Wikitext leggibile: via template, tabelle, ref, file e link. */
function daWikitext(value) {
  let testo = String(value ?? '');
  testo = testo.replace(/<!--[\s\S]*?-->/g, ' ');
  testo = testo.replace(/<ref[^>]*\/>/g, ' ').replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, ' ');
  for (let giro = 0; giro < 8; giro += 1) {
    const prima = testo;
    testo = testo.replace(/\{\{[^{}]*\}\}/g, ' ').replace(/\{\|[\s\S]*?\|\}/g, ' ');
    if (testo === prima) break;
  }
  testo = testo.replace(/\[\[(?:File|Immagine|Image):[^\]]*\]\]/gi, ' ');
  testo = testo.replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1');
  testo = testo.replace(/\[\[([^\]]*)\]\]/g, '$1');
  testo = testo.replace(/\[https?:\/\/[^\]]*\]/g, ' ');
  testo = testo.replace(/'{2,}/g, '');
  testo = testo.replace(/^=+.*?=+$/gm, ' ');
  return testo;
}

/** Il corpo si legge in blocchi da 50 voci: una richiesta ogni cinquanta. */
async function fetchCorpi(titoli) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', redirects: '1',
    prop: 'revisions', rvprop: 'content', rvslots: 'main',
    titles: titoli.join('|'),
  });
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(`${API}?${params}`, { headers: { 'user-agent': UA, accept: 'application/json' } });
    if (response.status === 429 || response.status >= 500) {
      await wait(6000 * (attempt + 1));
      continue;
    }
    if (!response.ok) return {};
    const json = await response.json();
    const pages = Object.values(json?.query?.pages ?? {});
    const byTitle = new Map(pages.filter((page) => page?.title).map((page) => [fold(page.title), page]));
    const alias = new Map();
    for (const row of json?.query?.normalized ?? []) alias.set(fold(row.from), row.to);
    for (const row of json?.query?.redirects ?? []) alias.set(fold(row.from), row.to);
    const risolvi = (titolo) => {
      let chiave = fold(titolo);
      for (let giro = 0; giro < 5; giro += 1) {
        const prossimo = alias.get(chiave);
        if (!prossimo) break;
        chiave = fold(prossimo);
      }
      return byTitle.get(chiave);
    };
    const result = {};
    for (const titolo of titoli) {
      const content = risolvi(titolo)?.revisions?.[0]?.slots?.main?.['*'];
      if (content) result[titolo] = daWikitext(content);
    }
    return result;
  }
  return {};
}

// Solo frasi che aprono con un giudizio di standing o d’epoca: «Nel 1970
// fondò…» o «Durante la guerra…» sono eventi, non contesto.
const APERTURA = /^(È (considerat|ritenut|annoverat|definit|ricordat)|Considerat|Ritenut|Annoverat|Definit|Ricordat|Figura|Caposaldo|Protagonista|Esponente|Pioniere|Icona|Simbolo|Padre|Leader|Uno dei|Una delle|Fu protagonista)/i;

/**
 * Una frase lunga contiene spesso il contesto in una sua clausola: «Ritenuta
 * una delle esponenti della nuova generazione del soul bianco…». Si tengono sia
 * la frase intera (se sta nel limite) sia le clausole che ci stanno.
 */
function conClausole(frase) {
  if (frase.length <= 178) return [frase];
  return frase
    .split(/,\s+/)
    .map((pezzo) => pezzo.replace(/^[\s,;:–—-]+/, '').replace(/[\s,;:–—-]+$/, '').trim())
    .filter((pezzo, indice) => indice === 0 || !PARTICIPIO.test(pezzo))
    .filter((pezzo) => pezzo.length >= 40 && pezzo.length <= 178)
    .filter((pezzo) => !/^(Che|Il quale|La quale|I quali|Le quali|Cui|Ne |Ma |Anche se|Dopo che|Quando|Poiché|Infatti|Tuttavia|Inoltre|Pertanto|Quindi|Per questo|Perciò|Nonostante|Mentre|Se )/i.test(pezzo))
    .map((pezzo) => `${pezzo.charAt(0).toUpperCase()}${pezzo.slice(1)}`)
    .map((pezzo) => (/[.!?]$/.test(pezzo) ? pezzo : `${pezzo}.`));
}

// Un giudizio su un'opera, un progetto, una corsa o un incontro non descrive la
// persona: la frase va scartata anche quando sembra di standing. Conta solo se
// l'oggetto cade nelle prime otto parole (soggetto giudicato).
const OGGETTO = /\b(oper[ae]|album|disc(?:o|hi)|bran[oi]|canzon[ei]|singol[oi]|film|serie|romanz[oi]|libr[oi]|progett[oi]|cors[ae]|gar[ae]|partit[ae]|incontr[oi]|torne[oi]|concert[oi]|tour|programm[ai]|spettacol[oi]|festival|classific(?:a|he)|tormenton[ei]|vertice)\b/i;

// Dopo la virgola un participio descrive ciò che lo precede: «John Hammond,
// considerato il più abile talent scout dell'industria discografica…». Alzandone
// l'iniziale sembra un giudizio sulla persona, ma parla d'altri e non nomina
// nessun'opera: la clausola non si stacca.
const PARTICIPIO = /^(considerat[oaie]|ritenut[oaie]|annoverat[oaie]|definit[oaie]|ricordat[oaie]|descrit[toe]|indicat[oaie]|nominat[oaie]|chiamat[oaie]|conosciut[oaie]|not[oaie]|famigerat[oaie]|acclamat[oaie]|celebrat[oaie]|apprezzat[oaie]|stimat[oaie]|insignit[oaie]|premiat[oaie]|eletto|eletta)\b/i;

// Stessa cosa per un mestiere che non è quello della persona: «Considerato il
// più abile talent scout dell'industria discografica» non può parlare di un
// cantautore. La frase resta se il mestiere è suo («il più grande produttore»
// per un produttore) o se una professione è già nominata prima, come in
// «cantautori e produttori».
const MESTIERI_ALTRI = /\b(scout|scopritor[ei]|produttor[ei]|manager|impresari[oi]|agent[ei]|editor[ei]|dirigent[ei]|amministrator[ei]|mecenat[ei]|procurator[ei])\b/i;
const radici = (testo) => fold(testo)
  .split(/[^a-z0-9]+/)
  .filter((parola) => parola.length >= 4)
  .map((parola) => parola.slice(0, 5));

/** Una parola di cinque lettere in comune fra il testo e le radici date. */
function condivideRadice(testo, radiciProfessione) {
  const mie = radici(testo);
  return radiciProfessione.some((radice) => mie.includes(radice));
}

// Una sanzione o un incidente non sono un fatto d'epoca: «Ritenuto responsabile
// dell'accaduto, gli venne tolto il risultato ottenuto, fu multato…». L'apertura
// di standing è vera, il soggetto è la persona, ma la frase racconta un episodio.
// «Responsabile» da solo non basta: «considerato responsabile della rinascita
// del genere» è un merito, e resta.
const COLPA = /^(?:Ritenut|Considerat|Giudicat|Dichiarat|Accusat)[oaie]\s+(?:colpevol|re[oaie]\b|corresponsabil|coinvolt)/i;
const RESPONSABILE = /^(?:Ritenut|Considerat|Giudicat|Dichiarat|Accusat)[oaie]\s+responsabil/i;
const SANZIONE = /\b(multat[oaie]|squalificat[oaie]|penalizzat[oaie]|radiat[oaie]|condannat[oaie]|sospes[oaie]|esclus[oaie]|ammenda|sanzione|doping|incidente|collisione|accaduto|provvedimento)\b|tolto il risultato/i;

const ERA = new Set(['Rinascimento', 'Barocco', 'Illuminismo', 'Romanticismo', 'Neoclassicismo', 'Verismo', 'Naturalismo', 'Simbolismo', 'Decadentismo', 'Futurismo', 'Cubismo', 'Surrealismo', 'Impressionismo', 'Espressionismo', 'Risorgimento', 'Novecento', 'Ottocento', 'Settecento', 'Seicento', 'Cinquecento', 'Quattrocento', 'Trecento', 'Duemila', 'Medioevo']);

/** Nel corpo una frase con un nome proprio altrui parla d'altro: fuori. */
function parlaDAltri(frase) {
  const parole = frase.split(/\s+/).slice(1);
  return parole.some((parola) => /^[A-ZÀ-Ü][\p{L}]+$/u.test(parola) && !ERA.has(parola));
}

const banca = JSON.parse(readFileSync(bancaPath, 'utf8'));
const persone = (banca.persone ?? []).filter((p) => !only || fold(p.nome) === only);
const daFare = args.includes('--tutte')
  ? persone
  : persone.filter((p) => SECOLI.test(words(p.indizi[1].testo)));
const scelte = limite ? daFare.slice(0, limite) : daFare;
const titoloDi = (p) => decodeURIComponent(String(p.pagina).split('/wiki/')[1] ?? '').replace(/_/g, ' ');

const testi = new Map();
const daScaricare = scelte.map(titoloDi).filter((titolo) => !cache[`intro:${titolo}`]);
for (let i = 0; i < daScaricare.length; i += BLOCCO) {
  const blocco = daScaricare.slice(i, i + BLOCCO);
  const got = await fetchIntro(blocco);
  for (const [titolo, testo] of Object.entries(got)) cache[`intro:${titolo}`] = testo;
  salvaCache();
  process.stderr.write(`  intro ${Math.min(i + BLOCCO, daScaricare.length)}/${daScaricare.length}\n`);
  await wait(1200);
}
for (const persona of scelte) testi.set(titoloDi(persona), cache[`intro:${titoloDi(persona)}`] ?? '');

// Il corpo serve solo a chi non ha una frase d'epoca nell'introduzione, ma si
// scarica per tutti in blocchi da cinquanta: chiedere una voce alla volta urta
// il rate limit e il giro non finisce più.
const senzaCorpo = scelte.map(titoloDi).filter((titolo) => !cache[`body:${titolo}`]);
for (let i = 0; i < senzaCorpo.length; i += 50) {
  const got = await fetchCorpi(senzaCorpo.slice(i, i + 50));
  for (const [titolo, testo] of Object.entries(got)) cache[`body:${titolo}`] = testo;
  salvaCache();
  process.stderr.write(`  corpi ${Math.min(i + 50, senzaCorpo.length)}/${senzaCorpo.length}\n`);
  await wait(1500);
}

// Il seme non contiene le epoche: sono proprio quelle che stiamo per
// sostituire. Se ci restassero, un secondo giro rifiuterebbe la frase che ha
// appena scritto e sceglierebbe un'altra candidata (giro non idempotente).
const testiUnici = new Set(
  (banca.persone ?? []).flatMap((p) => (p.indizi ?? []).filter((_, indice) => indice !== 1).map((c) => loose(c.testo))),
);
const risultati = [];
let sostituite = 0;
let invarianti = 0;
let senzaCandidato = 0;

// Chi non ha una frase utile nella voce: il fatto è scritto a mano sulla voce
// stessa, come per i primi indizi curati del generatore.
const EPOCHE_MANUALI = new Map([
  ['Claude Monet', "I suoi lavori si distinguono per la rappresentazione della sua immediata percezione dei soggetti, in modo particolare per quanto riguarda la paesaggistica e la pittura en plein air."],
  ['Frida Kahlo', 'Per un breve periodo nelle sue opere gli elementi della tradizione messicana classica si uniscono a quelli della produzione surrealista.'],
  ['Leonardo da Vinci', "Uomo d'ingegno e talento universale del Rinascimento, considerato uno dei più grandi geni dell'umanità."],
  ['Alessandro Manzoni', 'Passato dalla temperie neoclassica a quella romantica.'],
  ['Dante Alighieri', 'La sua fama è dovuta alla paternità della Comedìa, divenuta celebre come Divina Commedia.'],
  ['Gianmarco Tamberi', "Detentore del record nazionale della specialità sia all'aperto sia indoor."],
  ['George Orwell', 'La sua grande fama è dovuta in particolar modo a due romanzi, scritti verso la fine della sua vita negli anni quaranta.'],
  ['Lev Tolstoj', 'Divenuto celebre in patria grazie a una serie di racconti giovanili sulla realtà della guerra.'],
  ['Alexander Fleming', 'È autore, inoltre, di numerosi articoli scientifici di batteriologia, immunologia e chemioterapia.'],
  ['Pericle', 'Sostenne la democrazia a tal punto che i critici contemporanei lo definiscono un populista.'],
  ['Eliud Kipchoge', "La prestazione, tuttavia, non costituisce record in quanto non è stata ottenuta in una vera gara, bensì nel corso di un evento appositamente costruito ed in condizioni non regolamentari."],
  ['Filippo Tortu', 'Primo italiano capace di scendere sotto i 10 secondi sui 100 metri piani.'],
  ['Jesse Owens', 'È stato il primo atleta della storia a superare la barriera degli otto metri nel salto in lungo.'],
  ['Bruce Springsteen', "È uno degli artisti più conosciuti e rappresentativi nell'ambito della musica rock."],
  ['Claudio Baglioni', "Annoverato fra gli esponenti di maggior successo commerciale della musica leggera italiana."],
  ['Luciano Ligabue', "È uno tra gli artisti italiani contemporanei più amati e di maggior successo."],
  ['The Weeknd', "È stato definito «l'artista più popolare al mondo» dal Guinness World Records."],
  ['Rafael Nadal', "In virtù dei record, dei titoli conseguiti e del completo repertorio di gioco, è riconosciuto come uno dei migliori tennisti di tutti i tempi, nonché uno dei più grandi atleti nella storia dello sport."],
  ['Gabriel García Márquez', 'Tra i più celebri scrittori in lingua spagnola.'],
  ['Enrico Fermi', "Noto principalmente per gli studi teorici e sperimentali nell'ambito della meccanica quantistica e della fisica nucleare."],
  ['Eddy Merckx', "È universalmente considerato il più forte ciclista di tutti i tempi."],
  ['Johannes Vermeer', "Fu maestro nel ritrarre ambienti della vita quotidiana borghese."],
  ['Federica Sciarelli', "Segue i maggiori partiti politici, i lavori parlamentari, poi diventa inviata."],
  ['Stefano De Martino', "Ha fatto i primi passi nel settore della danza all'età di dieci anni."],
  ['Alex Zanardi', "Da bambino si trasferì con la famiglia a Castel Maggiore, a pochi chilometri dal capoluogo emiliano: qui sviluppò la passione per i motori, appassionandosi alla Formula 1."],
]);

for (const persona of scelte) {
  const titolo = titoloDi(persona);
  const altri = persona.indizi.filter((_, indice) => indice !== 1).map((c) => c.testo);
  const radiciProfessione = radici(persona.indizi[0]?.testo ?? '');
  // Solo contesto: niente eventi datati. Una frase con un anno è un traguardo
  // di carriera o una curiosità, non un fatto d'epoca.
  const scarta = (frase, dalCorpo = false) => {
    // Un anno va bene solo dentro una frase di contesto: da solo è un evento.
    if (!APERTURA.test(frase)) return true;
    if (COLPA.test(frase) || (RESPONSABILE.test(frase) && SANZIONE.test(frase))) return true;
    // Solo se l'oggetto è il soggetto giudicato: «Considerato uno tra i progetti
    // più ambiziosi». Più avanti nella frase un «romanzo» può essere un dettaglio
    // della persona, non il soggetto.
    if (OGGETTO.test(frase.split(/\s+/, 8).join(' '))) return true;
    // Un mestiere che non è quello della persona parla d'altri: conta nelle
    // prime otto parole, salvo che lì una professione sia già nominata.
    const parole = frase.split(/\s+/, 8);
    const ruolo = parole.findIndex((parola) => MESTIERI_ALTRI.test(parola));
    if (ruolo >= 0
      && !condivideRadice(parole[ruolo], radiciProfessione)
      && !condivideRadice(parole.slice(0, ruolo).join(' '), radiciProfessione)) return true;
    if (/\b(1[0-9]{3}|20[0-2][0-9])\b/.test(frase) && !CONTESTO_FORTE.test(frase)) return true;
    if (dalCorpo ? !CONTESTO_FORTE.test(frase) : !CONTESTO.test(frase)) return true;
    if (dalCorpo && parlaDAltri(frase)) return true;
    if (testiUnici.has(loose(frase))) return true;
    if (altri.some((altro) => ripete(frase, altro))) return true;
    return false;
  };

  const intro = testi.get(titolo) ?? '';
  let candidati = [
    ...clausoleContesto(intro, persona.nome).map((frase, indice) => ({ frase, punti: 8 - indice * 0.1 })),
    ...frasiDi(intro, persona.nome).map((frase, indice) => ({ frase, punti: punteggio(frase, indice) })),
  ]
    .filter(({ frase }) => !scarta(frase))
    .sort((a, b) => b.punti - a.punti);

  if (!candidati.length) {
    const corpo = cache[`body:${titolo}`];
    if (corpo) {
      candidati = frasiDi(corpo, persona.nome)
        .map((frase, indice) => ({ frase, punti: punteggio(frase, indice) }))
        .filter(({ frase }) => !scarta(frase, true))
        .sort((a, b) => b.punti - a.punti);
    }
  }

  const manuale = EPOCHE_MANUALI.get(persona.nome);
  if (manuale && !altri.some((altro) => ripete(manuale, altro))) candidati = [{ frase: manuale, punti: 99 }, ...candidati];

  // Un'epoca che rispetta già la regola resta: sostituirla con un'altra frase
  // valida è un cambiamento gratuito e romperebbe il punto fisso della banca.
  const attuale = persona.indizi[1].testo;
  if (!manuale && !scarta(attuale) && !altri.some((altro) => ripete(attuale, altro))) {
    candidati = [{ frase: attuale, punti: 98 }, ...candidati];
  }

  const scelta = candidati[0];
  // La punteggiatura finale non deve dipendere dal ramo che ha prodotto la
  // frase (frase intera, clausola, fatto scritto a mano): senza punto, due
  // giri sembrano diversi solo per il punto.
  if (scelta && !/[.!?]$/.test(scelta.frase)) scelta.frase = `${scelta.frase}.`;
  risultati.push({ nome: persona.nome, vecchia: persona.indizi[1].testo, nuova: scelta?.frase ?? '', punti: scelta?.punti ?? 0 });
  if (scelta) {
    if (EPOCHE_MANUALI.has(persona.nome)) {
      const fonte = `${testi.get(titolo) ?? ''} ${cache[`body:${titolo}`] ?? ''}`;
      scelta.verificata = senzaNomeLoose(fonte, persona.nome).includes(words(scelta.frase));
      if (!scelta.verificata) process.stderr.write(`  ATTENZIONE non trovata nella voce: ${persona.nome}\n`);
    }
    const giaUguale = persona.indizi[1].testo === scelta.frase;
    const verificato = scelta.verificata !== undefined ? scelta.verificata : true;
    const attualeClue = persona.indizi[1];
    // PP-05: l'indizio d'epoca resta nel suo posto e con il suo tipo/livello
    // (secondo indizio, ampio, tipo epoca). Normalizzare anche quando il testo
    // è già valido evita che un tipo sbagliato sopravviva a una rigenerazione.
    const needsUpdate = !giaUguale
      || attualeClue.tipo !== 'epoca'
      || attualeClue.livello !== 'ampio'
      || attualeClue.verificato !== verificato;
    if (scrivi && needsUpdate) {
      persona.indizi[1] = {
        ...attualeClue,
        testo: scelta.frase,
        verificato,
        tipo: 'epoca',
        livello: 'ampio',
      };
    }
    // Anche quando il testo è già quello giusto: il seme deve contenere le
    // scelte del giro, altrimenti al secondo giro un'altra persona potrebbe
    // prendersi la stessa frase e il risultato cambierebbe.
    testiUnici.add(loose(scelta.frase));
    sostituite += 1;
    if (giaUguale) invarianti += 1;
  } else {
    senzaCandidato += 1;
  }
}

if (soloReport) {
  for (const r of risultati) {
    console.log(`${r.nome}\n  PRIMA: ${r.vecchia}\n  DOPO:  ${r.nuova || '(nessun candidato)'}  [${r.punti.toFixed(2)}]`);
  }
}

console.log(`\nepoche da sostituire: ${scelte.length}; con candidato: ${sostituite}; già uguali: ${invarianti}; senza: ${senzaCandidato}`);

if (scrivi) {
  writeFileSync(bancaPath, `${JSON.stringify(banca, null, 2)}\n`, 'utf8');
  console.log(`Scritto ${bancaPath}`);
}
