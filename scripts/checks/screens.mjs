#!/usr/bin/env node
/**
 * Cattura le schermate principali ai cinque viewport della serata e cerca
 * overflow, testi troppo piccoli (dimensione reale, zoom compreso), testi
 * tagliati nelle demo e bersagli sotto i 44 px.
 *
 * Uso: BASE_URL=http://127.0.0.1:4210 node scripts/checks/screens.mjs
 * Filtri facoltativi: `SCREENS=demo` (solo le demo) e `VIEWPORTS=tv|phone`
 * (solo i formati indicati), per un giro mirato mentre si lavora su una scena.
 * Richiede `playwright` (devDependency) e `npx playwright install chromium`.
 * Le immagini finiscono in docs/AUDIT-GRAFICO/screens/<viewport>/<schermata>.png,
 * il referto in docs/AUDIT-GRAFICO/screens/report.json e report.md.
 */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4210';
const OUT = path.resolve('docs/AUDIT-GRAFICO/screens');

const viewports = [
  { id: 'tv-1920x1080', width: 1920, height: 1080, phone: false },
  { id: 'tv-1600x900', width: 1600, height: 900, phone: false },
  { id: 'tv-1366x768', width: 1366, height: 768, phone: false },
  { id: 'tv-1280x720', width: 1280, height: 720, phone: false },
  { id: 'tv-1024x768', width: 1024, height: 768, phone: false },
  { id: 'phone-360x640', width: 360, height: 640, phone: true },
  { id: 'phone-390x844', width: 390, height: 844, phone: true },
  { id: 'phone-412x915', width: 412, height: 915, phone: true },
];

/**
 * Le demo della serata, nell'ordine di `DEMO_ORDER` in `demo-scripts.ts`.
 * Sono aperte con `?demo=<chiave>`, la via che la TV usa per l'anteprima.
 * Se una demo nuova sfugge a questo elenco, il referto la segnala come mancante.
 */
const DEMO_KEYS = [
  'INTRO',
  'QUIZ',
  'MUSIC',
  'IMAGE_BLUR',
  'WHEEL_OF_FORTUNE',
  'TIMELINE',
  'TIME_BUZZER',
  'BOMBA',
  'SPEED_RUSH',
  'TENNIS_BATTLE',
  'ARENA',
  'ULTIMA_SPIAGGIA',
  'AZZARDO',
  'BIGLIE',
  'BONUS_KARAOKE',
  'BONUS_SETTE_E_MEZZO',
  'BONUS_CACCIA',
  'BONUS_CAVALLO',
  'BONUS_CASINO',
];

const screens = [
  // L'intro si chiude da sola dopo 1,5 s con reduced-motion: l'orologio
  // fermo la tiene in scena per la foto e per il controllo.
  { id: 'tv-intro', path: '/tv', for: 'tv', holdIntro: true },
  { id: 'tv-lobby', path: '/tv', for: 'tv', click: '.intro-start' },
  // `quad=1` è la via che la regia usa per aprire un telefono in un browser
  // desktop: senza, la guardia mobile rimanda a /tv.
  { id: 'play', path: '/play?quad=1', for: 'phone' },
  { id: 'audio', path: '/audio', for: 'phone' },
  { id: 'bonus-preview', path: '/bonus-preview', for: 'tv' },
  { id: 'admin', path: '/admin', for: 'tv' },
  // Ogni demo, nei cinque formati TV: area sicura, nessuno scroll, testo ≥ 20 px.
  ...DEMO_KEYS.map((key) => ({
    id: `demo-${key.toLowerCase().replaceAll('_', '-')}`,
    path: `/tv?demo=${key}&regia=1`,
    for: 'tv',
    demo: true,
  })),
];

const auditScript = ({ phone, demo }) => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const describe = (el) => {
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${cls ? '.' + cls : ''}`;
  };
  const textOf = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const overflow = [];
  const smallTargets = [];
  const tinyText = [];
  const outsideSafeArea = [];
  const smallDemoText = [];
  const clippedDemoText = [];

  // Demo: l'area sicura è .demo-safe (inset 5% di .demo-stage); testata,
  // didascalia e pager sono cornice. Si guarda tutto il demo-frame: la lobby
  // che resta dietro non è in onda. Un elemento della scena deve stare in
  // .demo-safe con il box intero, non solo con la parte visibile.
  const frame = demo ? document.querySelector('.demo-frame') : null;
  const stage = frame ? frame.querySelector('.demo-stage') : null;
  const scene = stage ? stage.querySelector('.demo-safe') : null;
  // Una demo che non si apre non deve passare per «nessun problema»: la
  // pagina vuota è il guasto più facile da non vedere in un referto.
  const demoFrameMissing = !!demo && (!frame || !scene);
  const safeBox = scene ? scene.getBoundingClientRect() : null;
  // Con html/body fissi il documento non scorre mai: l'overflow vero è quello
  // della cornice demo e della scena, che hanno overflow: hidden.
  const overflowOf = (el) => {
    if (!el) return null;
    const x = Math.max(0, el.scrollWidth - el.clientWidth);
    const y = Math.max(0, el.scrollHeight - el.clientHeight);
    return x > 1 || y > 1 ? { where: describe(el), x, y } : null;
  };
  const demoScrolls = demo ? [overflowOf(frame), overflowOf(stage)].filter(Boolean) : [];
  // Fattore di scala reale: zoom e transform (scale) di tutti gli antenati,
  // compreso l'elemento. `getComputedStyle().fontSize` ignora lo zoom: senza
  // questo prodotto un testo dichiarato a 20 px ma ridotto a .39 misura ancora 20.
  const scaleCache = new WeakMap();
  const scaleOf = (el) => {
    const cached = scaleCache.get(el);
    if (cached !== undefined) return cached;
    const style = getComputedStyle(el);
    let scale = 1;
    const zoom = parseFloat(style.zoom);
    if (Number.isFinite(zoom) && zoom > 0) scale *= zoom;
    const transform = style.transform;
    if (transform && transform !== 'none') {
      const match = transform.match(/^matrix(3d)?\(([^)]+)\)$/);
      if (match) {
        const values = match[2].split(',').map(Number);
        if (match[1]) {
          const sx = Math.hypot(values[0], values[1], values[2]);
          const sy = Math.hypot(values[4], values[5], values[6]);
          if (sx > 0 && sy > 0) scale *= Math.min(sx, sy);
        } else {
          const sx = Math.hypot(values[0], values[1]);
          const sy = Math.hypot(values[2], values[3]);
          if (sx > 0 && sy > 0) scale *= Math.min(sx, sy);
        }
      }
    }
    if (style.scale && style.scale !== 'none') {
      const parts = style.scale.trim().split(/\s+/).map(Number).filter((n) => Number.isFinite(n));
      if (parts.length) {
        scale *= Math.min(parts[0], parts[1] ?? parts[0], parts[2] ?? parts[0]);
      }
    }
    const parent = el.parentElement;
    const total = scale * (parent ? scaleOf(parent) : 1);
    scaleCache.set(el, total);
    return total;
  };
  // Ritaglia un rettangolo contro i contenitori con overflow (padding box).
  // Con `includeSelf` conta anche l'overflow dell'elemento stesso.
  const clipRect = (el, rect, includeSelf = false) => {
    let left = rect.left;
    let right = rect.right;
    let top = rect.top;
    let bottom = rect.bottom;
    for (let node = includeSelf ? el : el.parentElement; node && node !== document.documentElement; node = node.parentElement) {
      const ps = getComputedStyle(node);
      const clipsX = /(hidden|clip|auto|scroll)/.test(ps.overflowX);
      const clipsY = /(hidden|clip|auto|scroll)/.test(ps.overflowY);
      if (!clipsX && !clipsY) continue;
      const pr = node.getBoundingClientRect();
      const z = scaleOf(node);
      if (clipsX) {
        left = Math.max(left, pr.left + (parseFloat(ps.borderLeftWidth) || 0) * z);
        right = Math.min(right, pr.right - (parseFloat(ps.borderRightWidth) || 0) * z);
      }
      if (clipsY) {
        top = Math.max(top, pr.top + (parseFloat(ps.borderTopWidth) || 0) * z);
        bottom = Math.min(bottom, pr.bottom - (parseFloat(ps.borderBottomWidth) || 0) * z);
      }
    }
    return { left, right, top, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  };

  // Nelle demo conta solo la scena: la lobby che resta dietro non è in onda.
  for (const el of (demo && frame ? frame : document.body).querySelectorAll('*')) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    // `shown` è la parte del box che sopravvive al ritaglio degli antenati.
    const shown = demo ? clipRect(el, rect) : rect;
    const isText = textOf(el).length > 0 && el.children.length === 0;
    const clippedAway = demo && (shown.width <= 0 || shown.height <= 0);
    if (clippedAway && isText) {
      clippedDemoText.push({
        selector: describe(el),
        text: textOf(el),
        why: 'fuori dal ritaglio',
        cut: Math.round(rect.width) + '×' + Math.round(rect.height) + ' → 0',
      });
    }

    const bleedsRight = rect.right > vw + 1;
    const bleedsLeft = rect.left < -1;
    const scrolls = el.scrollWidth > el.clientWidth + 1 && /visible|auto|scroll/.test(style.overflowX);
    if (!demo && (bleedsRight || bleedsLeft || (scrolls && el.clientWidth > 0))) {
      overflow.push({
        selector: describe(el),
        text: textOf(el),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        width: Math.round(rect.width),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        why: bleedsRight ? 'esce a destra' : bleedsLeft ? 'esce a sinistra' : 'scroll orizzontale',
      });
    }

    if (phone && /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
      if (rect.width < 44 || rect.height < 44) {
        smallTargets.push({
          selector: describe(el),
          text: textOf(el) || el.getAttribute('aria-label') || el.getAttribute('href') || '',
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    }

    if (phone && textOf(el).length > 0 && el.children.length === 0) {
      const size = parseFloat(style.fontSize);
      if (size > 0 && size < 12) {
        tinyText.push({ selector: describe(el), text: textOf(el), fontSize: size });
      }
    }

    if (safeBox && scene && scene.contains(el)) {
      // Il box intero deve stare nell'area sicura: non basta la parte che
      // sopravvive al ritaglio di .demo-safe, altrimenti un elemento che
      // sborda ma viene tagliato passerebbe per «dentro».
      const inside = rect.left >= safeBox.left - 1
        && rect.right <= safeBox.right + 1
        && rect.top >= safeBox.top - 1
        && rect.bottom <= safeBox.bottom + 1;
      if (!inside) {
        outsideSafeArea.push({
          selector: describe(el),
          text: textOf(el),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          top: Math.round(rect.top),
          bottom: Math.round(rect.bottom),
        });
      }
    }

    if (demo && isText) {
      const declared = parseFloat(style.fontSize);
      const size = Math.round(declared * scaleOf(el) * 100) / 100;
      if (declared > 0 && size < 20) {
        smallDemoText.push({
          selector: describe(el),
          text: textOf(el),
          fontSize: declared,
          realFontSize: size,
        });
      }

      if (clippedAway) continue; // già segnalato come «fuori dal ritaglio»
      // Testo tagliato. Orizzontale: il rettangolo del Range esce dal proprio
      // box (ellissi e overflow compresi) o da un antenato con overflow.
      // Verticale: il box dell'elemento esce da un contenitore, oppure il
      // testo è esteso oltre il proprio box (line-clamp). Il Range non si usa
      // in verticale: include il leading del font e segnerebbe tagliato ogni
      // testo a line-height 1.
      const range = document.createRange();
      range.selectNodeContents(el);
      const tr = range.getBoundingClientRect();
      if (tr.width > 0) {
        const textShown = clipRect(el, tr, true);
        if (tr.width - textShown.width > 1) {
          clippedDemoText.push({
            selector: describe(el),
            text: textOf(el),
            why: 'taglio orizzontale',
            cut: Math.round(tr.width) + ' → ' + Math.round(textShown.width) + ' px',
          });
        }
      }
      let cutY = false;
      if (rect.width - shown.width > 1 || rect.height - shown.height > 1) {
        cutY = rect.height - shown.height > 1;
        clippedDemoText.push({
          selector: describe(el),
          text: textOf(el),
          why: cutY ? 'taglio verticale' : 'taglio orizzontale (box)',
          cut: Math.round(rect.width) + '×' + Math.round(rect.height) + ' → '
            + Math.round(shown.width) + '×' + Math.round(shown.height),
        });
      }
      // Il box dei glifi può sporgere dal line-box di ~0,2em: la tolleranza
      // evita falsi positivi, mentre una riga tagliata sporge di almeno un
      // line-height (molto più della tolleranza).
      const leading = Math.max(3, declared * 0.4);
      if (!cutY && /(hidden|clip)/.test(style.overflowY)
        && el.scrollHeight > el.clientHeight + leading) {
        clippedDemoText.push({
          selector: describe(el),
          text: textOf(el),
          why: 'taglio verticale (box)',
          cut: el.scrollHeight + ' > ' + el.clientHeight,
        });
      }
    }
  }

  const doc = document.documentElement;
  return {
    url: location.href,
    viewport: { width: vw, height: vh },
    horizontalOverflow: doc.scrollWidth > vw + 1,
    documentScrollWidth: doc.scrollWidth,
    overflow,
    smallTargets,
    tinyText,
    demo: !!demo,
    demoFrameMissing,
    outsideSafeArea,
    smallDemoText,
    clippedDemoText,
    demoScrolls,
  };
};

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const results = [];

const screensFilter = (process.env.SCREENS || '').trim();
const viewportFilter = (process.env.VIEWPORTS || '').trim();
const chosenScreens = screensFilter === 'demo'
  ? screens.filter((screen) => screen.demo)
  : screensFilter === 'base'
    ? screens.filter((screen) => !screen.demo)
    : screens;
const chosenViewports = viewportFilter === 'tv'
  ? viewports.filter((vp) => !vp.phone)
  : viewportFilter === 'phone'
    ? viewports.filter((vp) => vp.phone)
    : viewportFilter
      ? viewports.filter((vp) => vp.id === viewportFilter)
      : viewports;

for (const vp of chosenViewports) {
  const contextOptions = {
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  };
  const context = await browser.newContext(contextOptions);
  const dir = path.join(OUT, vp.id);
  await mkdir(dir, { recursive: true });

  for (const screen of chosenScreens) {
    if (screen.for === 'tv' && vp.phone) continue;
    if (screen.for === 'phone' && !vp.phone) continue;

    // L'orologio di Playwright vale per tutto il contesto: chi lo ferma
    // prende un contesto suo, così le schermate dopo non restano congelate.
    const screenContext = screen.holdIntro ? await browser.newContext(contextOptions) : context;
    const page = await screenContext.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 200));
    });

    try {
      if (screen.holdIntro) await page.clock.install({ time: new Date() });
      await page.goto(`${BASE}${screen.path}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      if (screen.holdIntro) {
        await page.locator('.intro-screen').waitFor({ state: 'attached', timeout: 10_000 });
        await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
      }
      await page.waitForTimeout(1500);
      if (screen.click) {
        const target = page.locator(screen.click).first();
        if (await target.count()) await target.click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(800);
      }
      await page.screenshot({
        path: path.join(dir, `${screen.id}.png`),
        fullPage: false,
        animations: 'disabled',
      });
      const audit = await page.evaluate(auditScript, { phone: vp.phone, demo: !!screen.demo });
      const demoBroken = audit.demoFrameMissing || (audit.demo && errors.length > 0);
      results.push({ ...audit, screen: screen.id, viewport: vp.id, ok: !demoBroken, errors });
      console.log(`${vp.id}/${screen.id}: overflow=${audit.overflow.length} targets=${audit.smallTargets.length} tiny=${audit.tinyText.length} safe=${audit.outsideSafeArea.length} demoText=${audit.smallDemoText.length} clip=${audit.clippedDemoText.length}`);
    } catch (err) {
      results.push({ screen: screen.id, viewport: vp.id, ok: false, error: String(err), errors, overflow: [], smallTargets: [], tinyText: [], outsideSafeArea: [], smallDemoText: [], clippedDemoText: [], demoScrolls: [] });
      console.error(`${vp.id}/${screen.id}: FALLITO ${err}`);
    }
    await page.close();
    if (screenContext !== context) await screenContext.close();
  }
  await context.close();
}

await browser.close();

const overflow = results.flatMap((r) => (r.overflow || []).map((o) => ({ screen: r.screen, viewport: r.viewport, ...o })));
const targets = results.flatMap((r) => (r.smallTargets || []).map((o) => ({ screen: r.screen, viewport: r.viewport, ...o })));
const tiny = results.flatMap((r) => (r.tinyText || []).map((o) => ({ screen: r.screen, viewport: r.viewport, ...o })));
const demoResults = results.filter((r) => r.demo);
const outsideSafe = results.flatMap((r) => (r.outsideSafeArea || []).map((o) => ({ screen: r.screen, viewport: r.viewport, ...o })));
const tinyDemo = results.flatMap((r) => (r.smallDemoText || []).map((o) => ({ screen: r.screen, viewport: r.viewport, ...o })));
const clippedDemo = results.flatMap((r) => (r.clippedDemoText || []).map((o) => ({ screen: r.screen, viewport: r.viewport, ...o })));
const demoScroll = results.flatMap((r) => (r.demoScrolls || []).map((o) => ({ screen: r.screen, viewport: r.viewport, ...o })));
const demoScrollPages = new Set(demoScroll.map((o) => `${o.screen}|${o.viewport}`)).size;
const demoMissing = results.filter((r) => r.demoFrameMissing);
const failed = results.filter((r) => !r.ok);
const bleeding = results.filter((r) => r.horizontalOverflow);

await writeFile(path.join(OUT, 'report.json'), JSON.stringify(results, null, 2));

const uniq = (list, key) => {
  const seen = new Map();
  for (const item of list) {
    const k = `${item.screen}|${item.viewport}|${item.selector}|${key(item)}`;
    if (!seen.has(k)) seen.set(k, item);
  }
  return [...seen.values()];
};

const demoScreenCount = chosenScreens.filter((screen) => screen.demo).length;
const demoTvViewportCount = chosenViewports.filter((vp) => !vp.phone).length;
const demoExpected = demoScreenCount * demoTvViewportCount;

const lines = [
  '# Referto schermate',
  '',
  `Base: ${BASE} · ${new Date().toISOString()}`,
  '',
  `- Schermate catturate: **${results.filter((r) => r.ok).length}** (fallite: ${failed.length})`,
  `- Pagine con scroll orizzontale: **${bleeding.length}**`,
  `- Elementi che escono dal viewport: **${uniq(overflow, (o) => o.why).length}**`,
  `- Bersagli sotto 44 px (telefono): **${uniq(targets, (o) => o.selector).length}**`,
  `- Testi sotto 12 px (telefono): **${uniq(tiny, (o) => o.selector).length}**`,
  `- Demo catturate: **${demoResults.filter((r) => r.ok).length}** su ${demoExpected} attese (${demoScreenCount} chiavi × ${demoTvViewportCount} formati TV)`,
  `- Demo con elementi fuori dall'area sicura (.demo-safe, 5% della scena): **${uniq(outsideSafe, (o) => o.selector).length}**`,
  `- Demo con testo sotto 20 px reali: **${uniq(tinyDemo, (o) => o.selector).length}**`,
  `- Demo con testi tagliati: **${uniq(clippedDemo, (o) => o.selector).length}**`,
  `- Demo con overflow nella cornice o nella scena: **${demoScrollPages}**`,
  '',
];

if (demoMissing.length) {
  lines.push('## Demo che non si aprono', '');
  for (const r of demoMissing) lines.push(`- ${r.viewport}/${r.screen}: manca la scena demo (pagina vuota o errore)`);
  lines.push('');
}
if (demoResults.length < demoExpected) {
  lines.push('## Demo mancanti', '');
  lines.push(`Catturate ${demoResults.length} demo su ${demoExpected} (${demoScreenCount} chiavi × ${demoTvViewportCount} formati TV).`);
  lines.push('');
}
if (outsideSafe.length) {
  lines.push('## Demo fuori dall\'area sicura', '');
  for (const o of uniq(outsideSafe, (x) => x.selector).slice(0, 80)) {
    lines.push(`- ${o.viewport}/${o.screen}: \`${o.selector}\` (${o.left}→${o.right}, ${o.top}→${o.bottom}) «${o.text}»`);
  }
  lines.push('');
}
if (tinyDemo.length) {
  lines.push('## Demo con testo sotto 20 px reali', '');
  for (const t of uniq(tinyDemo, (x) => x.selector).slice(0, 80)) {
    lines.push(`- ${t.viewport}/${t.screen}: \`${t.selector}\` ${t.fontSize}px → ${t.realFontSize}px reali «${t.text}»`);
  }
  lines.push('');
}
if (clippedDemo.length) {
  lines.push('## Demo con testi tagliati', '');
  for (const t of uniq(clippedDemo, (x) => x.selector).slice(0, 80)) {
    lines.push(`- ${t.viewport}/${t.screen}: \`${t.selector}\` ${t.why} (${t.cut}) «${t.text}»`);
  }
  lines.push('');
}
if (demoScroll.length) {
  lines.push('## Demo con overflow nella cornice o nella scena', '');
  for (const o of demoScroll) {
    lines.push(`- ${o.viewport}/${o.screen}: \`${o.where}\` sborda di ${o.x}×${o.y} px`);
  }
  lines.push('');
}
if (failed.length) {
  lines.push('## Schermate fallite', '');
  for (const f of failed) lines.push(`- ${f.viewport}/${f.screen}: ${f.error}`);
  lines.push('');
}
if (bleeding.length) {
  lines.push('## Scroll orizzontale', '');
  for (const r of bleeding) lines.push(`- ${r.viewport}/${r.screen}: documento ${r.documentScrollWidth}px su viewport ${r.viewport}`);
  lines.push('');
}
if (overflow.length) {
  lines.push('## Elementi fuori viewport', '');
  for (const o of uniq(overflow, (x) => x.why).slice(0, 80)) {
    lines.push(`- ${o.viewport}/${o.screen}: \`${o.selector}\` ${o.why} (${o.left}→${o.right}, ${o.scrollWidth}/${o.clientWidth}) «${o.text}»`);
  }
  lines.push('');
}
if (targets.length) {
  lines.push('## Bersagli sotto 44 px', '');
  for (const t of uniq(targets, (x) => x.selector).slice(0, 80)) {
    lines.push(`- ${t.viewport}/${t.screen}: \`${t.selector}\` ${t.width}×${t.height} «${t.text}»`);
  }
  lines.push('');
}
if (tiny.length) {
  lines.push('## Testi sotto 12 px', '');
  for (const t of uniq(tiny, (x) => x.selector).slice(0, 80)) {
    lines.push(`- ${t.viewport}/${t.screen}: \`${t.selector}\` ${t.fontSize}px «${t.text}»`);
  }
  lines.push('');
}
await writeFile(path.join(OUT, 'report.md'), lines.join('\n') + '\n');

console.log(`\nReferto: ${path.join(OUT, 'report.md')}`);
// Le demo sono un criterio di fine: fuori area sicura, testo piccolo o scroll
// fanno fallire il controllo, non solo il referto.
if (failed.length > 0 || outsideSafe.length > 0 || tinyDemo.length > 0
  || clippedDemo.length > 0 || demoScroll.length > 0 || demoMissing.length > 0
  || demoResults.length < demoExpected) {
  process.exitCode = 1;
}
