#!/usr/bin/env node
/**
 * `npm run docs:pdf` — rigenera i PDF dei documenti stampabili.
 *
 * <p>Quattro uscite, tutte dallo stesso Chromium headless già installato per
 * Playwright: `manuale-serata.pdf`, `manuale-serata-bn.pdf` (dai rispettivi
 * HTML, che restano la fonte) e i due copioni `presentatore.pdf` e
 * `presentatore-bn.pdf`, costruiti da `docs/PRESENTATORE.md` con un
 * convertitore Markdown minimo: stessa pagina, due inchiostri.</p>
 *
 * <p>Uso: `npm run docs:pdf` (o `node scripts/docs/pdf.mjs --check` per sapere
 * solo se i PDF sono più vecchi dei sorgenti).</p>
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DOCS = join(ROOT, 'docs');
const checkOnly = process.argv.includes('--check');

const HTML = [
  { src: join(DOCS, 'manuale-serata.html'), out: join(DOCS, 'manuale-serata.pdf') },
  { src: join(DOCS, 'manuale-serata-bn.html'), out: join(DOCS, 'manuale-serata-bn.pdf') },
  { src: join(DOCS, 'checklist-serata.html'), out: join(DOCS, 'checklist-serata.pdf') },
];

const PRESENTATORE_MD = join(DOCS, 'PRESENTATORE.md');

/** Il copione in due versioni: colori e bianco e nero, dallo stesso Markdown. */
const COPIONI = [
  { bn: false, html: join(DOCS, 'presentatore.html'), pdf: join(DOCS, 'presentatore.pdf') },
  { bn: true, html: join(DOCS, 'presentatore-bn.html'), pdf: join(DOCS, 'presentatore-bn.pdf') },
];

/* ---------------------------------------------------------------- markdown */

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Grassetti, corsivi, codice e link: quanto basta a PRESENTATORE.md. */
function inline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])\*([^*]+)\*/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
}

function renderMarkdown(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let paragraph = [];
  let list = null;
  let table = null;
  let quote = null;
  let code = null;

  const flushParagraph = () => {
    if (paragraph.length) out.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  // La lista si chiude solo quando il documento cambia blocco: le voci di un
  // elenco puntato dentro un elenco numerato restano annidate nel loro <li>,
  // altrimenti la numerazione riparte da 1 a metà sezione.
  const renderList = (node) => {
    const start = node.tag === 'ol' && node.start > 1 ? ` start="${node.start}"` : '';
    const items = node.items
      .map((item) => `<li>${inline(item.text)}${item.sub ? renderList(item.sub) : ''}</li>`)
      .join('');
    return `<${node.tag}${start}>${items}</${node.tag}>`;
  };
  const flushList = () => {
    if (list) out.push(renderList(list));
    list = null;
  };
  /** Voce più interna della lista aperta: le righe di continuazione vanno lì. */
  const lastItem = () => {
    const head = list?.items[list.items.length - 1];
    if (!head) return null;
    return head.sub ? head.sub.items[head.sub.items.length - 1] : head;
  };
  const flushTable = () => {
    if (!table) return;
    const [head, ...rows] = table;
    out.push(
      '<table><thead><tr>' + head.map((cell) => `<th>${inline(cell)}</th>`).join('') + '</tr></thead><tbody>'
        + rows.map((row) => '<tr>' + row.map((cell) => `<td>${inline(cell)}</td>`).join('') + '</tr>').join('')
        + '</tbody></table>',
    );
    table = null;
  };
  // `>` è sintassi markdown, non testo: senza questo blocco finiva stampato
  // alla lettera in mezzo alle frasi del copione.
  const flushQuote = () => {
    if (quote) out.push(`<blockquote><p>${inline(quote.join(' '))}</p></blockquote>`);
    quote = null;
  };
  const flushAll = () => {
    flushParagraph();
    flushList();
    flushTable();
    flushQuote();
  };

  for (const line of lines) {
    if (code) {
      if (line.startsWith('```')) {
        out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
        code = null;
      } else {
        code.push(line);
      }
      continue;
    }
    if (line.startsWith('```')) {
      flushAll();
      code = [];
      continue;
    }

    const quoted = /^\s*>\s?(.*)$/.exec(line);
    if (quoted) {
      flushParagraph();
      flushList();
      flushTable();
      quote = quote ?? [];
      if (quoted[1].trim()) quote.push(quoted[1].trim());
      continue;
    }
    flushQuote();

    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      flushAll();
      const level = heading[1].length;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      flushAll();
      out.push('<hr>');
      continue;
    }

    if (line.startsWith('|')) {
      flushParagraph();
      flushList();
      const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
      if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) continue;
      table = table ?? [];
      table.push(cells);
      continue;
    }
    flushTable();

    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      flushParagraph();
      const tag = bullet ? 'ul' : 'ol';
      if (!list) {
        const first = numbered ? Number.parseInt(numbered[0], 10) : 1;
        list = { tag, start: Number.isFinite(first) ? first : 1, items: [] };
      } else if (list.tag !== tag) {
        // Puntato dentro un numerato: è una sotto-voce, non una lista nuova.
        if (tag === 'ul' && list.tag === 'ol') {
          const parent = list.items[list.items.length - 1];
          parent.sub = parent.sub ?? { tag: 'ul', start: 1, items: [] };
          parent.sub.items.push({ text: bullet[1], sub: null });
          continue;
        }
        flushList();
        const first = numbered ? Number.parseInt(numbered[0], 10) : 1;
        list = { tag, start: Number.isFinite(first) ? first : 1, items: [] };
      }
      list.items.push({ text: (bullet ?? numbered)[1], sub: null });
      continue;
    }

    // Riga di continuazione di una voce: resta dentro il <li>. Prima veniva
    // staccata, la voce finiva a metà e la numerazione ripartiva da 1.
    const open = lastItem();
    if (open && line.trim()) {
      open.text += ` ${line.trim()}`;
      continue;
    }
    flushList();

    if (!line.trim()) {
      flushParagraph();
      continue;
    }
    paragraph.push(line.trim());
  }
  flushAll();
  if (code) out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
  return out.join('\n');
}

const styleFor = (bn) => `
  :root{${bn
    ? '--paper:#fff;--paper-hi:#f2f2f2;--coal:#15150f;--muted:#4a4a4a;--tomato:#15150f;'
    : '--paper:#fbf4e4;--paper-hi:#fffdf7;--coal:#15150f;--muted:#5e594d;--tomato:#d9482b;'}
    --mono:"Consolas","Courier New",monospace;--display:Impact,"Arial Black","Arial Narrow",sans-serif;
    --sans:"Trebuchet MS","Segoe UI",Arial,sans-serif}
  @page{size:A4 portrait;margin:14mm 15mm}
  *{box-sizing:border-box}
  html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{margin:0;background:var(--paper);color:var(--coal);font:10.2pt/1.45 var(--sans)}
  h1,h2,h3,h4{font-family:var(--display);text-transform:uppercase;line-height:.96;margin:6mm 0 2mm}
  h1{font-size:30pt;border-bottom:3px solid var(--coal);padding-bottom:3mm}
  h2{font-size:19pt;margin-top:4.5mm;page-break-after:avoid}
  h3{font-size:13pt;page-break-after:avoid}
  h4{font-size:11pt;letter-spacing:.04em;page-break-after:avoid}
  p{margin:0 0 2.4mm}
  blockquote{margin:0 0 3mm;padding:1mm 0 1mm 4mm;border-left:3px solid var(--tomato);break-inside:avoid}
  blockquote p{margin:0}
  b{font-weight:800}
  code{font-family:var(--mono);font-size:9pt;background:var(--paper-hi);border:1px solid var(--coal);padding:0 2px}
  pre{border:2px solid var(--coal);background:var(--paper-hi);box-shadow:4px 4px 0 var(--coal);
    padding:3mm 4mm;overflow:hidden;page-break-inside:avoid}
  pre code{border:0;background:none}
  ul,ol{margin:0 0 3mm;padding-left:6mm}
  li{margin-bottom:1mm}
  hr{border:0;border-top:2px solid var(--coal);margin:5mm 0}
  table{width:100%;border-collapse:collapse;margin:0 0 3mm;font-size:9pt;page-break-inside:auto}
  tr{page-break-inside:avoid}
  th,td{border:1.5px solid var(--coal);padding:1.4mm 2mm;text-align:left;vertical-align:top}
  th{background:var(--paper-hi);font-family:var(--mono);font-size:8pt;letter-spacing:.06em;text-transform:uppercase}
  a{color:var(--tomato);text-decoration:none;border-bottom:1px solid currentColor}
`;

function presentatoreHtml(bn = false) {
  const markdown = readFileSync(PRESENTATORE_MD, 'utf8');
  // Nel B/N i glifi emoji stampano a colori e questo Chromium non conosce
  // `font-variant-emoji` (provato: nessun effetto). Si tolgono i simboli
  // decorativi — le parole restano, l'icona accanto era ridondante. Con loro
  // va via anche la freccia circolare di «↺ RIVEDI INTRO»: non è un'emoji,
  // quindi il filtro per `Extended_Pictographic` la lasciava passare.
  const testo = bn
    ? markdown.replace(/[\p{Extended_Pictographic}\u21BA\u21BB\uFE0F\u200D]+ ?/gu, '')
    : markdown;
  const titolo = bn
    ? 'quizzOne — Copione del presentatore (B/N)'
    : 'quizzOne — Copione del presentatore';
  return `<!doctype html>
<html lang="it"><head><meta charset="utf-8">
<title>${titolo}</title><style>${styleFor(bn)}</style></head>
<body>${renderMarkdown(testo)}</body></html>`;
}

/* --------------------------------------------------------------------- pdf */

/**
 * Le sezioni sono già fogli A4 con `overflow:hidden`: il CSS dei manuali vale
 * così com'è, senza ritocchi che ne cambierebbero la gabbia.
 */
async function pdfFrom(page, source, out, scale) {
  await page.goto(pathToFileURL(source).href, { waitUntil: 'load' });
  await page.emulateMedia({ media: 'print' });
  await page.pdf({ path: out, printBackground: true, preferCSSPageSize: true, scale });
}

function vecchio(sorgente, uscita) {
  if (!existsSync(uscita)) return true;
  return statSync(sorgente).mtimeMs > statSync(uscita).mtimeMs + 1000;
}

async function main() {
  // L'HTML si riscrive solo se cambia davvero: altrimenti il suo mtime nuovo
  // farebbe sembrare vecchio il PDF a ogni `docs:pdf:check`.
  const copioni = COPIONI.map((voce) => {
    const contenuto = presentatoreHtml(voce.bn);
    const attuale = existsSync(voce.html) ? readFileSync(voce.html, 'utf8') : '';
    return { ...voce, contenuto, stantio: contenuto !== attuale };
  });

  const lavori = [
    // 94%: due pagine sono più alte di 278 mm di una manciata di millimetri e
    // senza la scala finivano su due fogli ciascuna.
    ...HTML.map((voce) => ({ ...voce, pdf: voce.out, scala: 0.94, stantio: false })),
    // I copioni sono testo che scorre, non fogli A4 fissi: a 94% la riga più
    // lunga finiva tagliata dal margine destro. Una voce per inchiostro.
    ...copioni.map((voce) => ({ src: voce.html, out: voce.pdf, scala: 1, stantio: voce.stantio })),
  ];

  // `--check` non scrive niente e non apre Chromium: elenca i PDF vecchi ed
  // esce 1, così dentro `npm test` un PDF stantio fa fallire i controlli.
  if (checkOnly) {
    const vecchi = lavori
      .filter((voce) => voce.stantio || vecchio(voce.src, voce.out))
      .map((voce) => voce.out.replace(ROOT + '/', ''));
    if (!vecchi.length) {
      console.log('PDF già aggiornati rispetto ai sorgenti.');
      return;
    }
    console.error(`PDF da rigenerare (${vecchi.length}): ${vecchi.join(', ')}`);
    console.error('Lancia `npm run docs:pdf` e ricontrolla.');
    process.exit(1);
  }

  for (const voce of copioni) {
    if (voce.stantio) writeFileSync(voce.html, voce.contenuto, 'utf8');
  }

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const voce of lavori) {
      await pdfFrom(page, voce.src, voce.out, voce.scala);
      const kb = Math.round(statSync(voce.out).size / 1024);
      console.log(`scritto ${voce.out.replace(ROOT + '/', '')} (${kb} KB)`);
    }
  } finally {
    await browser.close();
  }
}

await main();
