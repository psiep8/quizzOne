/**
 * Genera `apps/sito/public/giochi.html` da `apps/sito/giochi.json`.
 *
 * <p>Un solo file di testi (`giochi.json`) alimenta schede, indice e sezioni
 * in cima. Il generatore non consulta il gioco: i numeri e i testi sono stati
 * verificati nelle fonti citate in `giochi.json` (`scoring-rules.ts`,
 * `game-timings.ts`, `schedule.ts`, `manual-content.ts`).</p>
 *
 * Uso: node scripts/docs/giochi.mjs [--check]
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const JSON_PATH = resolve(ROOT, 'apps/sito/giochi.json');
export const HTML_PATH = resolve(ROOT, 'apps/sito/public/giochi.html');

export function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const ICONE = {
  qr: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true" focusable="false"><rect x="5" y="5" width="15" height="15"/><rect x="28" y="5" width="15" height="15"/><rect x="5" y="28" width="15" height="15"/><path d="M28 28h6v6h-6zM38 28h5M28 38h6M38 38h5"/></svg>`,
  nome: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true" focusable="false"><rect x="4" y="9" width="40" height="30"/><circle cx="17" cy="22" r="5"/><path d="M9 34c1-5 4-7 8-7s7 2 8 7M29 19h10M29 26h10M29 32h6"/></svg>`,
  selfie: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true" focusable="false"><path d="M6 15h9l3-5h12l3 5h9v25H6z"/><circle cx="24" cy="27" r="8"/><circle cx="37" cy="20" r="1.5"/></svg>`,
  attesa: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="19"/><path d="M24 12v12l8 6"/></svg>`,
  risposta: `<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true" focusable="false"><rect x="12" y="4" width="24" height="40"/><path d="M12 34h24M20 39h8"/><circle cx="24" cy="22" r="5"/></svg>`,
};

function tagVoce(voce) {
  return voce.tipo === 'bonus'
    ? `<span class="tag alt">Bonus · Atto ${esc(voce.atto)}</span>`
    : `<span class="tag">Gioco · ${esc(voce.round)} round</span>`;
}

function attiVoce(voce) {
  if (voce.tipo === 'bonus') return `Bonus dell'atto ${voce.atto}.`;
  const atti = voce.atti.join(', ');
  return `In scaletta negli atti ${atti}.`;
}

function renderScheda(voce) {
  const base = `assets/img/giochi/${voce.slug}`;
  const how = voce.comeSiGioca.map((riga) => `                <li>${esc(riga)}</li>`).join('\n');
  return `            <article class="card scheda-gioco" id="gioco-${esc(voce.slug)}" tabindex="-1" data-tipo="${esc(voce.tipo)}" data-atti="${esc(voce.tipo === 'bonus' ? voce.atto : voce.atti.join(' '))}" aria-labelledby="nome-${esc(voce.slug)}">
              <header class="scheda-testa">
                ${tagVoce(voce)}
                <h3 id="nome-${esc(voce.slug)}">${esc(voce.nome)}</h3>
                <p class="scheda-atti">${esc(attiVoce(voce))}</p>
              </header>
              <div class="scheda-immagini">
                <figure class="foto-tv">
                  <picture>
                    <source type="image/webp" srcset="${base}-tv.webp" />
                    <img
                      src="${base}-tv.jpg"
                      width="1280"
                      height="720"
                      loading="lazy"
                      decoding="async"
                      alt="${esc(voce.immagine.tv)}"
                    />
                  </picture>
                  <figcaption>TV · 1280×720</figcaption>
                </figure>
                <figure class="foto-telefono">
                  <picture>
                    <source type="image/webp" srcset="${base}-telefono.webp" />
                    <img
                      src="${base}-telefono.jpg"
                      width="390"
                      height="844"
                      loading="lazy"
                      decoding="async"
                      alt="${esc(voce.immagine.telefono)}"
                    />
                  </picture>
                  <figcaption>Telefono · 390×844</figcaption>
                </figure>
              </div>
              <dl class="scheda-dettagli">
                <div>
                  <dt>Come si gioca</dt>
                  <dd>
                    <ul>
${how}
                    </ul>
                  </dd>
                </div>
                <div>
                  <dt>Dal telefono</dt>
                  <dd>${esc(voce.dalTelefono)}</dd>
                </div>
                <div>
                  <dt>Come si fanno i punti</dt>
                  <dd>${esc(voce.punti)}</dd>
                </div>
                <div>
                  <dt>Durata</dt>
                  <dd>${esc(voce.durata)}</dd>
                </div>
              </dl>
            </article>`;
}

function renderPassi(dati) {
  const passi = dati.telefono.passi
    .map(
      (passo, indice) => `            <li class="card passo">
              <span class="stamp">${String(indice + 1).padStart(2, '0')}</span>
              <span class="passo-icona" aria-hidden="true">${ICONE[passo.icona] ?? ''}</span>
              <h3>${esc(passo.titolo)}</h3>
              <p>${esc(passo.testo)}</p>
            </li>`,
    )
    .join('\n');
  const note = dati.telefono.note.map((nota) => `            <li>${esc(nota)}</li>`).join('\n');
  return `        <section class="section" id="telefono">
          <div class="wrap">
            <div class="section-head">
              <h2>${esc(dati.telefono.titolo)}</h2>
              <p>${esc(dati.telefono.introduzione)}</p>
            </div>
            <ol class="passi-telefono">
${passi}
            </ol>
            <div class="notice info note-telefono">
              <h3>Da sapere</h3>
              <ul>
${note}
              </ul>
            </div>
          </div>
        </section>`;
}

function renderPunti(dati) {
  const regole = dati.punti.regole
    .map(
      (regola) => `            <article class="card regola">
              <h3>${esc(regola.titolo)}</h3>
              <p>${esc(regola.testo)}</p>
            </article>`,
    )
    .join('\n');
  return `        <section class="section section-alt" id="punti">
          <div class="wrap">
            <div class="section-head">
              <h2>${esc(dati.punti.titolo)}</h2>
              <p>Le regole valgono per tutte le squadre. I punti li calcola il server e restano in classifica.</p>
            </div>
            <div class="grid g2 regole-punti">
${regole}
            </div>
          </div>
        </section>`;
}

export function renderGiochi(dati) {
  const voci = dati.voci;
  const indiceVoci = voci
    .map(
      (voce) =>
        `              <li><a href="#gioco-${esc(voce.slug)}" data-indice="${esc(voce.slug)}">${esc(voce.nome)}</a></li>`,
    )
    .join('\n');
  const schede = voci.map(renderScheda).join('\n');
  return `<!doctype html>
<html lang="it">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Giochi e bonus — quizzOne</title>
    <meta
      name="description"
      content="Le schede dei 13 giochi e dei 5 bonus di quizzOne: come si gioca dal telefono, come si fanno i punti, quanto dura ogni round e le immagini di TV e telefono."
    />
    <link rel="stylesheet" href="style.css" />
    <link rel="stylesheet" href="giochi.css" />
    <link rel="icon" href="favicon.svg" type="image/svg+xml" />
    <script src="giochi.js" defer></script>
  </head>
  <body>
    <a class="skip" href="#main">Salta al contenuto</a>

    <header class="top">
      <div class="wrap">
        <a class="logo" href="index.html">quizz<b>O</b>ne <small>serate quiz</small></a>
        <nav aria-label="Principale">
          <a href="index.html">Home</a>
          <a href="giochi.html" aria-current="page">Giochi</a>
          <a href="guida.html">Guida</a>
          <a href="kit.html">Kit</a>
        </nav>
      </div>
    </header>

    <main id="main">
      <section class="hero compact">
        <div class="wrap">
          <span class="kicker">13 giochi · 5 bonus · 5 atti</span>
          <h1>Tredici giochi,<br /><em>cinque bonus.</em></h1>
          <p class="lead">
            Quaranta round in cinque atti da otto. Ogni scheda dice come si gioca, cosa si tocca sul
            telefono, come si fanno i punti e quanto dura. Le immagini sono schermate di partita con
            squadre di prova.
          </p>
        </div>
      </section>

      <div class="strip" aria-hidden="true"></div>

      <nav class="giochi-indice" aria-label="Indice della pagina">
        <div class="wrap">
          <div class="indice-riga">
            <div class="indice-sezioni">
              <a href="#telefono">Dal telefono</a>
              <a href="#punti">Risposte e punti</a>
              <a href="#schede">Schede</a>
            </div>
            <div class="filtri" role="group" aria-label="Filtra le schede">
              <div class="filtro-gruppo" role="group" aria-label="Tipo di scheda">
                <button type="button" class="filtro" data-filtro-tipo="tutti" aria-pressed="true">Tutti</button>
                <button type="button" class="filtro" data-filtro-tipo="gioco" aria-pressed="false">Giochi</button>
                <button type="button" class="filtro" data-filtro-tipo="bonus" aria-pressed="false">Bonus</button>
              </div>
              <div class="filtro-gruppo" role="group" aria-label="Atto">
                <button type="button" class="filtro" data-filtro-atto="" aria-pressed="true">Tutti gli atti</button>
                <button type="button" class="filtro" data-filtro-atto="1" aria-pressed="false">Atto 1</button>
                <button type="button" class="filtro" data-filtro-atto="2" aria-pressed="false">Atto 2</button>
                <button type="button" class="filtro" data-filtro-atto="3" aria-pressed="false">Atto 3</button>
                <button type="button" class="filtro" data-filtro-atto="4" aria-pressed="false">Atto 4</button>
                <button type="button" class="filtro" data-filtro-atto="5" aria-pressed="false">Atto 5</button>
              </div>
            </div>
          </div>
          <ul class="indice-voci" aria-label="Voci dei giochi e dei bonus">
${indiceVoci}
          </ul>
        </div>
      </nav>

${renderPassi(dati)}

${renderPunti(dati)}

        <section class="section" id="schede">
          <div class="wrap">
            <div class="section-head">
              <h2>Schede di giochi e bonus</h2>
              <p>
                Scorri le schede in orizzontale con le frecce o con la tastiera (sinistra e destra).
                I filtri mostrano tutti i giochi, i bonus o le schede di un atto.
              </p>
            </div>
            <noscript>
              <div class="notice info">
                <p>
                  JavaScript è disattivato: filtri, frecce e scorrimento a scatti non sono attivi.
                  Tutte le schede sono elencate qui sotto, in ordine, con le immagini.
                </p>
              </div>
            </noscript>
            <div class="schede-barra">
              <p id="filtro-stato" class="small strong" role="status" aria-live="polite">${voci.length} schede · Tutti · Tutti gli atti</p>
              <div class="frecce" aria-label="Scorri le schede">
                <button type="button" class="freccia" data-scorri="-1" aria-label="Scheda precedente">← Precedente</button>
                <button type="button" class="freccia" data-scorri="1" aria-label="Scheda successiva">Successiva →</button>
              </div>
            </div>
            <div class="carosello" id="carosello" tabindex="0" role="region" aria-label="Schede di giochi e bonus" aria-roledescription="carosello">
              <div class="schede-lista">
${schede}
              </div>
            </div>
          </div>
        </section>
    </main>

    <footer>
      <div class="wrap">
        <div class="foot-grid">
          <div>
            <b>quizzOne</b> · gioco a punti, senza denaro.<br />
            Nessun cookie, nessun tracciamento.
          </div>
          <div class="foot-links">
            <a href="index.html">Home</a>
            <a href="guida.html">Guida</a>
            <a href="kit.html">Kit</a>
            <a href="privacy.html">Privacy</a>
            <a href="contatti.html">Contatti</a>
            <a href="crediti.html">Crediti</a>
          </div>
        </div>
        <p class="fine">
          Le immagini mostrano partite di prova con squadre di fantasia. I punteggi vengono da
          <span class="mono">scoring-rules.ts</span>, i tempi da <span class="mono">game-timings.ts</span>
          e dalla scaletta del gioco.
        </p>
      </div>
    </footer>
  </body>
</html>
`;
}

export function leggiDati() {
  return JSON.parse(readFileSync(JSON_PATH, 'utf8'));
}

export function genera({ check = false } = {}) {
  const dati = leggiDati();
  const html = renderGiochi(dati);
  if (check) {
    const attuale = readFileSync(HTML_PATH, 'utf8');
    if (attuale !== html) throw new Error('giochi.html non è aggiornato: esegui npm run docs:giochi');
    return html;
  }
  mkdirSync(dirname(HTML_PATH), { recursive: true });
  writeFileSync(HTML_PATH, html);
  return html;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  genera({ check });
  console.log(check ? 'giochi.html aggiornato' : 'giochi.html scritto');
}
