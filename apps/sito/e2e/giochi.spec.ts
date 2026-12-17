import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from 'playwright/test';

async function larghezzaSenzaOverflow(page: Page) {
  return page.evaluate(() => ({
    documento: document.documentElement.scrollWidth,
    finestra: window.innerWidth,
  }));
}

async function violazioniAxe(page: Page) {
  const risultati = await new AxeBuilder({ page }).analyze();
  return risultati.violations.map((violazione) => `${violazione.id}: ${violazione.help}`);
}

/** Aspetta che lo scorrimento a scatti del carosello sia finito. */
async function attendiFermo(page: Page) {
  await page.waitForFunction(() => new Promise<boolean>((resolve) => {
    const carosello = document.getElementById('carosello');
    if (!carosello) {
      resolve(true);
      return;
    }
    const partenza = carosello.scrollLeft;
    setTimeout(() => resolve(Math.abs(carosello.scrollLeft - partenza) < 1), 220);
  }));
}

test.describe.configure({ mode: 'serial' });

test('giochi: schede, immagini, filtri, indice e scorrimento a scatti', async ({ page }, info) => {
  test.setTimeout(180_000);
  const errori: string[] = [];
  page.on('pageerror', (errore) => errori.push(errore.message));

  await page.goto('/giochi.html');
  await expect(page.locator('h1')).toContainText('Tredici giochi');
  await expect(page.locator('.scheda-gioco')).toHaveCount(18);
  await expect(page.locator('#filtro-stato')).toHaveText('18 schede · Tutti · Tutti gli atti');
  await expect(page.locator('#gioco-quiz')).toHaveClass(/in-vista/);
  await expect(page.locator('.indice-voci a[data-indice="quiz"]')).toHaveAttribute('aria-current', 'true');

  // Ogni scheda ha due immagini dichiarate, con alt e lazy.
  const immagini = page.locator('.scheda-gioco img');
  await expect(immagini).toHaveCount(36);
  const datiImmagini = await immagini.evaluateAll((nodi) =>
    nodi.map((nodo) => {
      const img = nodo as HTMLImageElement;
      const source = img.closest('picture')?.querySelector('source[type="image/webp"]');
      return {
        width: img.getAttribute('width'),
        height: img.getAttribute('height'),
        loading: img.getAttribute('loading'),
        alt: img.getAttribute('alt') ?? '',
        src: img.getAttribute('src') ?? '',
        webp: source?.getAttribute('srcset') ?? '',
      };
    }),
  );
  for (const immagine of datiImmagini) {
    expect(['1280', '390']).toContain(immagine.width);
    expect(['720', '844']).toContain(immagine.height);
    expect(immagine.loading).toBe('lazy');
    expect(immagine.alt.length).toBeGreaterThan(20);
    expect(immagine.src).toMatch(/^assets\/img\/giochi\/.+\.jpg$/);
    expect(immagine.webp).toMatch(/^assets\/img\/giochi\/.+\.webp$/);
  }

  // Porta ogni scheda in vista: le immagini lazy si caricano davvero.
  const schede = page.locator('.scheda-gioco');
  for (let indice = 0; indice < 18; indice += 1) {
    const scheda = schede.nth(indice);
    await scheda.scrollIntoViewIfNeeded();
    await expect(scheda.locator('img').first()).toHaveJSProperty('complete', true);
    const caricamento = await scheda.locator('img').evaluateAll((nodi) =>
      nodi.map((nodo) => {
        const img = nodo as HTMLImageElement;
        return {
          larghezza: img.naturalWidth,
          altezza: img.naturalHeight,
          corrente: img.currentSrc,
        };
      }),
    );
    for (const img of caricamento) {
      expect(img.larghezza).toBeGreaterThan(0);
      expect(img.altezza).toBeGreaterThan(0);
    }
    // Chromium sceglie il WebP; il JPG resta come ripiego dichiarato.
    expect(caricamento[0].corrente).toMatch(/\.webp$/);
    expect(caricamento[1].corrente).toMatch(/\.webp$/);
  }

  // Filtri.
  await page.locator('[data-filtro-tipo="bonus"]').click();
  await expect(page.locator('.scheda-gioco:visible')).toHaveCount(5);
  await expect(page.locator('#filtro-stato')).toHaveText('5 schede · Bonus · Tutti gli atti');
  await expect(page.locator('[data-filtro-tipo="bonus"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#gioco-karaoke')).toHaveClass(/in-vista/);
  await expect(page.locator('.indice-voci a[data-indice="karaoke"]')).toHaveAttribute('aria-current', 'true');

  await page.locator('[data-filtro-tipo="gioco"]').click();
  await expect(page.locator('.scheda-gioco:visible')).toHaveCount(13);
  await expect(page.locator('#filtro-stato')).toHaveText('13 schede · Giochi · Tutti gli atti');

  await page.locator('[data-filtro-tipo="tutti"]').click();
  await page.locator('[data-filtro-atto="1"]').click();
  await expect(page.locator('.scheda-gioco:visible')).toHaveCount(8);
  await expect(page.locator('#filtro-stato')).toHaveText('8 schede · Tutti · Atto 1');
  await expect(page.locator('#gioco-karaoke')).toBeVisible();
  await expect(page.locator('#gioco-casino-7-manche')).toBeHidden();

  await page.locator('[data-filtro-atto="3"]').click();
  await expect(page.locator('.scheda-gioco:visible')).toHaveCount(9);
  await expect(page.locator('#filtro-stato')).toHaveText('9 schede · Tutti · Atto 3');

  await page.locator('[data-filtro-atto=""]').click();
  await expect(page.locator('.scheda-gioco:visible')).toHaveCount(18);

  // Scroll-snap e frecce.
  const carosello = page.locator('#carosello');
  const stile = await carosello.evaluate((nodo) => {
    const css = getComputedStyle(nodo);
    const scheda = nodo.querySelector('.scheda-gioco');
    return {
      snap: css.scrollSnapType,
      comportamento: css.scrollBehavior,
      allineamento: scheda ? getComputedStyle(scheda).scrollSnapAlign : '',
    };
  });
  expect(stile.snap).toContain('x');
  expect(stile.snap).toContain('mandatory');
  expect(stile.comportamento).toBe('smooth');
  expect(stile.allineamento).toBe('start');

  const partenza = await carosello.evaluate((nodo) => nodo.scrollLeft);
  await page.locator('[data-scorri="1"]').click();
  await page.waitForFunction(
    (prima) => (document.getElementById('carosello')?.scrollLeft ?? 0) > prima,
    partenza,
  );
  await attendiFermo(page);
  const dopoAvanti = await carosello.evaluate((nodo) => nodo.scrollLeft);
  expect(dopoAvanti).toBeGreaterThan(partenza);
  await expect(page.locator('#gioco-musica')).toHaveClass(/in-vista/);
  await expect(page.locator('#gioco-quiz')).not.toHaveClass(/in-vista/);
  await expect(page.locator('.indice-voci a[data-indice="musica"]')).toHaveAttribute('aria-current', 'true');
  await page.locator('[data-scorri="-1"]').click();
  await page.waitForFunction(
    (dopo) => (document.getElementById('carosello')?.scrollLeft ?? 0) < dopo,
    dopoAvanti,
  );
  await attendiFermo(page);
  await expect(page.locator('.giochi-indice')).toBeVisible();

  // Tastiera: frecce sinistra e destra sulla regione del carosello.
  await carosello.focus();
  const primaTastiera = await carosello.evaluate((nodo) => nodo.scrollLeft);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(
    (prima) => (document.getElementById('carosello')?.scrollLeft ?? 0) > prima,
    primaTastiera,
  );
  await attendiFermo(page);
  const dopoTastiera = await carosello.evaluate((nodo) => nodo.scrollLeft);
  expect(dopoTastiera).toBeGreaterThan(primaTastiera);
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(
    (dopo) => (document.getElementById('carosello')?.scrollLeft ?? 0) < dopo,
    dopoTastiera,
  );
  await attendiFermo(page);

  // Indice fisso: un link porta alla scheda anche se il filtro la nascondeva.
  await page.locator('[data-filtro-tipo="bonus"]').click();
  await page.locator('.indice-voci a[data-indice="cavallo"]').click();
  await expect(page.locator('[data-filtro-tipo="tutti"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#gioco-cavallo')).toBeVisible();
  await expect(page.locator('#gioco-cavallo')).toBeFocused();
  await expect(page.locator('#gioco-cavallo')).toBeInViewport();
  await expect(page.locator('#gioco-cavallo')).toHaveClass(/in-vista/);
  await expect(page.locator('.indice-voci a[data-indice="cavallo"]')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#filtro-stato')).toHaveText('18 schede · Tutti · Tutti gli atti');

  // Movimento ridotto: il carosello non usa lo scorrimento animato.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carosello.evaluate((nodo) => nodo.scrollTo({ left: 0, behavior: 'auto' }));
  const primaRidotto = await carosello.evaluate((nodo) => nodo.scrollLeft);
  await page.locator('[data-scorri="1"]').click();
  await page.waitForFunction(
    (prima) => (document.getElementById('carosello')?.scrollLeft ?? 0) > prima,
    primaRidotto,
  );
  await expect
    .poll(() => carosello.evaluate((nodo) => getComputedStyle(nodo).scrollBehavior))
    .toBe('auto');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  expect(errori, errori.join('\n')).toEqual([]);

  // Axe: nessun errore, nei due progetti (390 e 1280).
  await page.goto('/giochi.html');
  expect(await violazioniAxe(page), `axe ${info.project.name}`).toEqual([]);
});

test('giochi: voce di menu da home, kit e guida', async ({ page }) => {
  for (const percorso of ['/', '/kit.html', '/guida.html']) {
    await page.goto(percorso);
    await page.locator('header nav').getByRole('link', { name: 'Giochi', exact: true }).click();
    await expect(page).toHaveURL(/\/giochi\.html$/);
    await expect(page.locator('h1')).toContainText('Tredici giochi');
  }
});

test('giochi: nessun link o asset locale rotto', async ({ page, request }) => {
  const pagine = [
    '/',
    '/giochi.html',
    '/kit.html',
    '/guida.html',
    '/privacy.html',
    '/contatti.html',
    '/crediti.html',
  ];
  const destinazioni = new Set<string>();

  for (const percorso of pagine) {
    await page.goto(percorso);
    const trovate = await page.evaluate(() => {
      const url: string[] = [];
      for (const link of Array.from(document.querySelectorAll('a[href]'))) {
        url.push((link as HTMLAnchorElement).getAttribute('href') ?? '');
      }
      for (const img of Array.from(document.querySelectorAll('img[src]'))) {
        url.push((img as HTMLImageElement).getAttribute('src') ?? '');
      }
      for (const source of Array.from(document.querySelectorAll('source[srcset]'))) {
        url.push((source as HTMLSourceElement).getAttribute('srcset') ?? '');
      }
      return url;
    });
    for (const href of trovate) {
      if (!href || href.startsWith('#') || /^(https?:|mailto:|tel:|data:)/.test(href)) continue;
      destinazioni.add(href.split(/[?#]/)[0]);
    }
  }

  for (const destinazione of Array.from(destinazioni).sort()) {
    const url = destinazione.startsWith('/') ? destinazione : `/${destinazione}`;
    const risposta = await request.get(url);
    expect(risposta.status(), `${url} deve esistere`).toBeLessThan(400);
  }
});

test('giochi: leggibile a 360, 768 e 1280 senza overflow', async ({ page }) => {
  for (const [larghezza, altezza] of [
    [360, 800],
    [768, 1024],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width: larghezza, height: altezza });
    await page.goto('/giochi.html');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.giochi-indice')).toBeVisible();
    await expect(page.locator('.scheda-gioco')).toHaveCount(18);
    await expect(page.locator('[data-filtro-tipo="tutti"]')).toBeVisible();
    await expect(page.locator('[data-scorri="1"]')).toBeVisible();

    const misure = await larghezzaSenzaOverflow(page);
    expect(misure.documento, `overflow a ${larghezza}px`).toBeLessThanOrEqual(misure.finestra + 1);

    const primaScheda = await page.locator('.scheda-gioco').first().boundingBox();
    expect(primaScheda, `prima scheda a ${larghezza}px`).not.toBeNull();
    expect(primaScheda!.width).toBeLessThanOrEqual(larghezza);

    const tocchiPiccoli = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.giochi-indice a, .filtri button, .frecce button'))
        .filter((nodo) => {
          const rect = nodo.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && rect.height < 44;
        })
        .map((nodo) => `${(nodo.textContent ?? '').trim()}: ${Math.round(nodo.getBoundingClientRect().height)}px`),
    );
    expect(tocchiPiccoli, `tap target sotto 44px a ${larghezza}px`).toEqual([]);

    // L'indice resta agganciato in alto mentre si scorre la pagina.
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForFunction(() => window.scrollY > 200);
    const indice = await page.locator('.giochi-indice').boundingBox();
    expect(indice).not.toBeNull();
    expect(Math.abs(indice!.y)).toBeLessThanOrEqual(1);
    expect(indice!.height).toBeLessThan(altezza * 0.5);

    // Axe anche a 768, oltre ai due progetti della suite.
    if (larghezza === 768) {
      await page.goto('/giochi.html');
      expect(await violazioniAxe(page), 'axe 768').toEqual([]);
    }
  }
});

test('giochi: senza JavaScript resta la lista di ripiego', async ({ browser }) => {
  const contesto = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1280, height: 800 },
  });
  try {
    const page = await contesto.newPage();
    await page.goto('/giochi.html');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.scheda-gioco')).toHaveCount(18);
    await expect(page.locator('.scheda-gioco').first()).toBeVisible();
    await expect(page.locator('.scheda-gioco').nth(17)).toBeAttached();
    const testoPagina = await page.evaluate(() => document.body.innerText);
    expect(testoPagina).toContain('JavaScript è disattivato');
    await expect(page.locator('.filtri')).toBeHidden();
    await expect(page.locator('.frecce')).toBeHidden();

    // Le schede sono in griglia verticale, non in carosello orizzontale.
    const posizioni = await page.locator('.scheda-gioco').evaluateAll((nodi) =>
      nodi.slice(0, 3).map((nodo) => {
        const rect = nodo.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width };
      }),
    );
    expect(Math.abs(posizioni[0].x - posizioni[1].x)).toBeLessThanOrEqual(1);
    expect(posizioni[1].y).toBeGreaterThan(posizioni[0].y);
    expect(Math.abs(posizioni[1].x - posizioni[2].x)).toBeLessThanOrEqual(1);

    const misure = await larghezzaSenzaOverflow(page);
    expect(misure.documento).toBeLessThanOrEqual(misure.finestra + 1);

    await page.locator('.scheda-gioco').first().scrollIntoViewIfNeeded();
    await expect(page.locator('.scheda-gioco img').first()).toHaveJSProperty('complete', true);
  } finally {
    await contesto.close();
  }
});
