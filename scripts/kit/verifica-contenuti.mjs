#!/usr/bin/env node
/**
 * Controlla che il kit contenga davvero i contenuti, non solo l'etichetta.
 *
 * <p>Il core porta con sé il jar del backend e il frontend compilato: qui si
 * controlla che dentro ci siano i testi karaoke, la banca musica/foto con i
 * file scaricati e la mappa della Caccia. I contenuti generati restano fuori
 * dal repository pubblico (`.gitignore`), quindi la verifica guarda il disco
 * della macchina che prepara il pacchetto.</p>
 *
 * <p>Blocca anche le copertine segnaposto: i JPEG con il commento
 * `quizzone-segnaposto` scritto da `aggiungi-copertine-musica.py` e le copie
 * identiche usate per artisti diversi. Una copertina vera condivisa da artisti
 * diversi (per esempio un album con più artisti) si accetta con una voce
 * motivata in `scripts/kit/copertine-condivise.json`.</p>
 *
 * <pre>
 * npm run kit:contenuti
 * node scripts/kit/verifica-contenuti.mjs --jar apps/backend/target/quizzone-be-<versione>.jar
 * </pre>
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { readVersion } from '../versione.mjs';
import { elencoZip } from './zip.mjs';

export const RADICE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function file(percorso) {
  return existsSync(percorso) && statSync(percorso).isFile();
}

function leggiJson(percorso, problems, etichetta) {
  try {
    return JSON.parse(readFileSync(percorso, 'utf8'));
  } catch (error) {
    problems.push(`${etichetta}: JSON non leggibile (${error.message})`);
    return null;
  }
}

function contaFile(cartella, estensioni) {
  if (!existsSync(cartella)) return 0;
  let totale = 0;
  for (const voce of readdirSync(cartella, { withFileTypes: true })) {
    const percorso = join(cartella, voce.name);
    if (voce.isDirectory()) totale += contaFile(percorso, estensioni);
    else if (!estensioni || estensioni.some((estensione) => voce.name.toLowerCase().endsWith(estensione))) {
      totale += 1;
    }
  }
  return totale;
}

/**
 * La lobby vecchia esponeva URL, QR della regia e contatore del round. Il CSS
 * può ancora tenere le classi per compatibilità, quindi il controllo guarda il
 * JavaScript compilato: è lì che restano i testi e il markup della home.
 */
function stringheLobbyVecchia(cartella) {
  if (!existsSync(cartella)) return [];
  // Solo i testi visibili: le classi CSS legacy (.lobby-url, .pairing-card)
  // possono restare per compatibilità senza rimettere la vecchia home.
  const vecchie = ['REGIA · INQUADRA', 'NUOVO CODICE FRA'];
  const trovati = [];
  const cammina = (assoluta) => {
    for (const voce of readdirSync(assoluta, { withFileTypes: true })) {
      const percorso = join(assoluta, voce.name);
      if (voce.isDirectory()) {
        cammina(percorso);
      } else if (voce.isFile() && voce.name.endsWith('.js')) {
        const testo = readFileSync(percorso, 'utf8');
        for (const stringa of vecchie) {
          if (testo.includes(stringa)) {
            trovati.push({ stringa, file: percorso.slice(cartella.length + 1) });
          }
        }
      }
    }
  };
  cammina(cartella);
  return trovati;
}

function percorsoMedia(radice, url) {
  return join(radice, 'apps/backend/src/main/resources/static', String(url).replace(/^\/+/, ''));
}

const MARCA_SEGNAPOSTO = Buffer.from('quizzone-segnaposto');
export const FILE_COPERTINE_CONDIVISE = 'scripts/kit/copertine-condivise.json';

/** Sotto questa dimensione una clip da 30 s non può essere un brano vero. */
export const SOGLIA_TONO_BYTES = 160_000;
const MARCA_TONO = Buffer.from('quizzOne test tone');

/**
 * Clip sintetiche di prova in static/media/music: toni da 30 s scritti da
 * `scripts/autotest/genera-media-prova.mjs`. Un kit con queste clip manda in
 * sala un rumore continuo al posto delle canzoni, quindi va bloccato.
 */
export function trovaToniDiProva(radice) {
  const problemi = [];
  const cartella = join(radice, 'apps/backend/src/main/resources/static/media/music');
  if (!existsSync(cartella)) return problemi;
  for (const voce of readdirSync(cartella, { withFileTypes: true })) {
    if (!voce.isFile() || !/\.(m4a|mp3|ogg|wav)$/i.test(voce.name)) continue;
    const percorso = join(cartella, voce.name);
    const dimensione = statSync(percorso).size;
    const dati = readFileSync(percorso);
    if (dimensione < SOGLIA_TONO_BYTES || dati.includes(MARCA_TONO)) {
      problemi.push(
        `musica: ${voce.name} è un tono di prova sintetico (${dimensione} byte); ` +
          'sostituiscilo con la clip vera prima di creare il kit',
      );
    }
  }
  return problemi;
}

/**
 * Allowlist delle copertine vere condivise da artisti diversi: mappa
 * hash sha256 → motivo. Una voce senza motivo o con hash non valido non
 * accetta nulla e diventa un problema, così l'eccezione resta scritta e
 * verificabile. File assente = nessuna eccezione.
 */
export function leggiCopertineCondivise(radice, problemi = []) {
  const percorso = join(radice, FILE_COPERTINE_CONDIVISE);
  if (!file(percorso)) return new Map();
  let dati;
  try {
    dati = JSON.parse(readFileSync(percorso, 'utf8'));
  } catch (error) {
    problemi.push(`copertine condivise: ${FILE_COPERTINE_CONDIVISE} non leggibile (${error.message})`);
    return new Map();
  }
  const voci = Array.isArray(dati?.condivise) ? dati.condivise : null;
  if (!voci) {
    problemi.push(`copertine condivise: ${FILE_COPERTINE_CONDIVISE} deve avere l'elenco "condivise"`);
    return new Map();
  }
  const accettate = new Map();
  for (const [indice, voce] of voci.entries()) {
    const hash = String(voce?.hash ?? '').trim().toLowerCase();
    const motivo = String(voce?.motivo ?? '').trim();
    if (!/^[0-9a-f]{64}$/.test(hash)) {
      problemi.push(
        `copertine condivise: voce ${indice + 1} in ${FILE_COPERTINE_CONDIVISE} senza hash sha256 valido ` +
          '(64 caratteri esadecimali)',
      );
      continue;
    }
    if (!motivo) {
      problemi.push(
        `copertine condivise: voce ${indice + 1} (${hash.slice(0, 8)}…) in ${FILE_COPERTINE_CONDIVISE} senza motivo; ` +
          'scrivi perché la copertina è condivisa da artisti diversi',
      );
      continue;
    }
    if (accettate.has(hash)) {
      problemi.push(`copertine condivise: hash ${hash.slice(0, 8)}… ripetuto in ${FILE_COPERTINE_CONDIVISE}`);
      continue;
    }
    accettate.set(hash, motivo);
  }
  return accettate;
}

/**
 * Trova le copertine segnaposto: JPEG marcati dal generatore oppure lo stesso
 * file identico usato per artisti diversi (segnaposto copiato al posto delle
 * copertine vere). Le copertine dello stesso album condivise dallo stesso
 * artista restano valide; una copia condivisa tra artisti diversi passa solo
 * se il suo hash è nell'allowlist con un motivo. La marca del generatore resta
 * sempre bloccata.
 */
export function trovaCopertineSegnaposto(radice, voci, { condivise } = {}) {
  const problemi = [];
  const ammesse = condivise instanceof Map ? condivise : leggiCopertineCondivise(radice, problemi);
  const perPercorso = new Map();
  const usiPerHash = new Map();
  for (const voce of voci) {
    const percorsoRel = String(voce?.albumCover ?? '').trim();
    if (!percorsoRel) continue;
    const assoluto = percorsoMedia(radice, percorsoRel);
    if (!file(assoluto)) continue;
    let info = perPercorso.get(percorsoRel);
    if (!info) {
      const dati = readFileSync(assoluto);
      info = {
        hash: createHash('sha256').update(dati).digest('hex'),
        segnaposto: dati.includes(MARCA_SEGNAPOSTO),
      };
      perPercorso.set(percorsoRel, info);
      if (info.segnaposto) {
        problemi.push(
          `copertine segnaposto: ${percorsoRel} è un segnaposto (marca quizzone-segnaposto nel JPEG); ` +
            'metti una copertina vera',
        );
      }
    }
    if (!usiPerHash.has(info.hash)) {
      usiPerHash.set(info.hash, { percorsi: new Set(), artisti: new Set() });
    }
    const uso = usiPerHash.get(info.hash);
    uso.percorsi.add(percorsoRel);
    const artista = String(voce.artist ?? voce.artista ?? voce.nome ?? '').trim().toLowerCase();
    if (artista) uso.artisti.add(artista);
  }
  for (const [hash, uso] of usiPerHash) {
    if (uso.artisti.size <= 1) continue;
    if (ammesse.has(hash)) continue;
    const elenco = [...uso.percorsi];
    const esempi = elenco.slice(0, 3).join(', ');
    const extra = elenco.length > 3 ? ` e altre ${elenco.length - 3}` : '';
    problemi.push(
      `copertine segnaposto: ${elenco.length} file con lo stesso contenuto (${hash.slice(0, 8)}…) ` +
        `usati per ${uso.artisti.size} artisti diversi (${esempi}${extra}); sostituiscili con copertine vere ` +
        `oppure, se è davvero la stessa copertina di un album con più artisti, aggiungi in ` +
        `${FILE_COPERTINE_CONDIVISE} l'hash sha256 ${hash} con il motivo`,
    );
  }
  return problemi;
}

/** Restituisce problemi e un riepilogo leggibile dei contenuti trovati. */
export function verificaContenuti({ root = RADICE, jar, frontend } = {}) {
  const radice = resolve(root);
  const problemi = [];
  const risorse = join(radice, 'apps/backend/src/main/resources');
  const domande = join(risorse, 'questions');
  const mediaDir = join(risorse, 'static/media');
  const mappe = join(radice, 'apps/frontend/public/assets/treasure-hunt');

  // Testi karaoke: banca, scelte e brani con il file audio corrispondente.
  const karaokePath = join(domande, 'lyrics-bonus-it.json');
  if (!file(karaokePath)) {
    problemi.push('testi karaoke: manca questions/lyrics-bonus-it.json (npm run karaoke:testi)');
  }
  if (!file(join(domande, 'bonus-scelte.json'))) {
    problemi.push('testi karaoke: manca questions/bonus-scelte.json');
  }
  const karaoke = file(karaokePath) ? leggiJson(karaokePath, problemi, 'testi karaoke') : null;
  const manche = Array.isArray(karaoke?.manche) ? karaoke.manche : [];
  if (karaoke && manche.length === 0) problemi.push('testi karaoke: nessuna manche nel file');
  for (const [indice, mancheVoce] of manche.entries()) {
    for (const [numero, brano] of (mancheVoce?.brani ?? [mancheVoce]).entries()) {
      if (!brano?.file) continue;
      if (!file(percorsoMedia(radice, brano.file))) {
        problemi.push(`testi karaoke: manca il file ${brano.file} della manche ${indice + 1}, brano ${numero + 1}`);
      }
    }
  }

  // Musica e foto: indice e file veri, non solo il JSON.
  const indicePath = join(domande, 'media-it.json');
  if (!file(indicePath)) {
    problemi.push('musica/foto: manca questions/media-it.json (python scripts/generate-questions/generate_media.py)');
  }
  const indice = file(indicePath) ? leggiJson(indicePath, problemi, 'musica/foto') : null;
  const music = Array.isArray(indice?.music) ? indice.music : [];
  const people = Array.isArray(indice?.people) ? indice.people : [];
  // La banca Musica della serata è music-themes.json: media-it.json ha music
  // vuoto (MT-B04) e i brani arrivano da qui, con la copertina quando c'è.
  const temiPath = join(domande, 'music-themes.json');
  if (!file(temiPath)) {
    problemi.push('musica: manca questions/music-themes.json');
  }
  const temi = file(temiPath) ? leggiJson(temiPath, problemi, 'musica') : null;
  const braniTemi = Array.isArray(temi?.tracks) ? temi.tracks : [];
  for (const voce of [...music, ...people, ...braniTemi]) {
    for (const campo of ['file', 'albumCover']) {
      const percorso = String(voce?.[campo] ?? '').trim();
      if (!percorso) continue;
      if (!file(percorsoMedia(radice, percorso))) {
        problemi.push(`${campo === 'albumCover' ? 'copertina' : 'musica/foto'}: manca il file ${percorso}`);
      }
    }
  }
  const fileMusica = contaFile(join(mediaDir, 'music'), ['.m4a', '.mp3', '.ogg', '.wav']);
  const fileFoto = contaFile(join(mediaDir, 'people'), ['.jpg', '.jpeg', '.png', '.webp']);
  if (braniTemi.length === 0) problemi.push('musica: la banca non contiene brani');
  if (people.length === 0) problemi.push('foto: la banca non contiene volti');
  if (fileMusica < Math.max(music.length, braniTemi.length)) {
    problemi.push(`musica: ${fileMusica} file in static/media/music, ${Math.max(music.length, braniTemi.length)} in banca`);
  }
  if (fileFoto < people.length) problemi.push(`foto: ${fileFoto} file in static/media/people, ${people.length} in banca`);

  // Clip sintetiche di prova: un kit con i toni al posto delle canzoni manda
  // un rumore continuo in sala.
  problemi.push(...trovaToniDiProva(radice));

  // Copertine: i segnaposto (marca JPEG o copie identiche tra artisti diversi)
  // non devono entrare nel kit.
  problemi.push(...trovaCopertineSegnaposto(radice, [...music, ...braniTemi]));

  // Mappa: indice della Caccia e mappa Palata (la stessa che usa il frontend).
  if (!file(join(mappe, 'index.json'))) {
    problemi.push('mappa: manca apps/frontend/public/assets/treasure-hunt/index.json');
  }
  const mappaPalata = join(mappe, 'palata');
  if (!file(join(mappaPalata, 'manifest.json'))) {
    problemi.push('mappa: manca treasure-hunt/palata/manifest.json');
  }
  const chunkMappa = contaFile(join(mappaPalata, 'phone'), ['.png']);
  const personaggiMappa = contaFile(join(mappaPalata, 'personaggi'), ['.png']);
  if (chunkMappa === 0) problemi.push('mappa: nessun chunk telefono in treasure-hunt/palata/phone');

  // Il jar è la copia che parte davvero nel kit: se il backend è vecchio,
  // il pacchetto sarebbe completo solo sulla carta.
  let vociJar = [];
  const jarReale = jar ? resolve(jar) : join(radice, 'apps/backend/target', `quizzone-be-${readVersion(radice)}.jar`);
  if (file(jarReale)) {
    try {
      vociJar = elencoZip(readFileSync(jarReale)).map((voce) => voce.nome);
    } catch (error) {
      problemi.push(`jar: non riesco a leggerlo (${error.message})`);
    }
    const cerca = (suffisso) => vociJar.some((nome) => nome.endsWith(suffisso));
    if (vociJar.length && !cerca('questions/lyrics-bonus-it.json')) problemi.push('jar: mancano i testi karaoke');
    if (vociJar.length && !cerca('questions/bonus-scelte.json')) problemi.push('jar: mancano le scelte karaoke');
    if (vociJar.length && !cerca('questions/media-it.json')) problemi.push('jar: manca l’indice musica/foto');
    if (vociJar.length && !vociJar.some((nome) => nome.includes('static/media/music/'))) {
      problemi.push('jar: manca la musica in static/media/music');
    }
    if (vociJar.length && !vociJar.some((nome) => nome.includes('static/media/people/'))) {
      problemi.push('jar: mancano le foto in static/media/people');
    }
  } else if (jar) {
    problemi.push(`jar: file assente (${jarReale})`);
  }

  // Il frontend compilato è quello che il Launcher avvia; la mappa deve esserci.
  if (frontend) {
    const dist = resolve(frontend);
    if (!file(join(dist, 'index.html'))) problemi.push('frontend: manca index.html compilato');
    if (!file(join(dist, 'assets/treasure-hunt/index.json'))) {
      problemi.push('frontend: manca assets/treasure-hunt/index.json (npm run build:prod)');
    }
    if (!file(join(dist, 'assets/treasure-hunt/palata/manifest.json'))) {
      problemi.push('frontend: manca assets/treasure-hunt/palata/manifest.json');
    }
    const vecchie = stringheLobbyVecchia(dist);
    if (vecchie.length > 0) {
      const prima = vecchie[0];
      problemi.push(
        `frontend: lobby vecchia (${prima.stringa} in ${prima.file}); ` +
          'rigenera con npm run build:prod e ricompila il kit',
      );
    }
  }

  return {
    ok: problemi.length === 0,
    problemi,
    report: {
      testiKaraoke: manche.length,
      brani: braniTemi.length,
      volti: people.length,
      fileMusica,
      fileFoto,
      chunkMappa,
      personaggiMappa,
      vociJar: vociJar.length,
      jar: jarReale,
    },
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argomento = (nome) => {
    const indice = process.argv.indexOf(nome);
    return indice >= 0 ? process.argv[indice + 1] : undefined;
  };
  const esito = verificaContenuti({
    root: argomento('--root') || RADICE,
    jar: argomento('--jar'),
    frontend: process.argv.includes('--no-frontend')
      ? undefined
      : (argomento('--frontend') || join(RADICE, 'apps/frontend/dist/quizzone-fe/browser')),
  });
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(esito, null, 2));
    process.exit(esito.ok ? 0 : 1);
  }
  const r = esito.report;
  console.log(`CONTENUTI — karaoke ${r.testiKaraoke} manche · musica ${r.brani} (${r.fileMusica} file) · foto ${r.volti} (${r.fileFoto} file) · mappa ${r.chunkMappa} chunk, ${r.personaggiMappa} personaggi`);
  if (!esito.ok) {
    for (const problema of esito.problemi) console.error(`  ✗ ${problema}`);
    process.exit(1);
  }
  console.log(`  ✓ contenuti presenti nel jar (${r.vociJar} voci) e nel frontend`);
}
