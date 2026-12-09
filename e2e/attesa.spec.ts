import { devices, expect, test } from 'playwright/test';
import { CATALOGO } from '../apps/frontend/src/app/features/remote/attesa/attesa-catalogo';

/**
 * Attese del telefono (spec 09/12/2026, §8).
 *
 * Il banco di prova `/attesa-demo?attesa=<id>` monta il componente vero senza
 * backend: ogni giocattolo si fotografa e si misura da solo.
 */
const MISURE = [
  { nome: '320x568', width: 320, height: 568 },
  { nome: '360x640', width: 360, height: 640 },
  { nome: '390x844', width: 390, height: 844 },
  { nome: '412x915', width: 412, height: 915 },
];

for (const misura of MISURE) {
  test.describe(`attese @ ${misura.nome}`, () => {
    test.use({ viewport: { width: misura.width, height: misura.height } });

    for (const giocattolo of CATALOGO) {
      test(`giocattolo ${giocattolo.id} senza tagli`, async ({ page }) => {
        await page.goto(`/attesa-demo?attesa=${giocattolo.id}&tinta=acid`);
        const attesa = page.locator('app-attesa').first();
        await expect(attesa).toHaveAttribute('data-giocattolo', giocattolo.id);
        await page.waitForTimeout(900);
        const scatola = await attesa.boundingBox();
        expect(scatola).not.toBeNull();
        expect(scatola!.x).toBeGreaterThanOrEqual(0);
        expect(scatola!.x + scatola!.width).toBeLessThanOrEqual(misura.width + 1);
        expect(scatola!.y + scatola!.height).toBeLessThanOrEqual(misura.height + 1);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow).toBe(false);
        await attesa.screenshot({ path: `test-results/attesa/${misura.nome}-${giocattolo.id}.png` });
      });
    }
  });
}

test('lo stile calcolato non ha blur, gradienti o radius fuori regola', async ({ page }) => {
  await page.goto('/attesa-demo?attesa=timbro');
  const esiti = await page.evaluate(() => {
    const problemi: string[] = [];
    const host = document.querySelector('app-attesa') as HTMLElement;
    // Solo la scheda dell'attesa: il resto della pagina demo ha i suoi stili.
    const radice = host.querySelector('.attesa') ?? host;
    for (const nodo of [radice, ...radice.querySelectorAll<HTMLElement>('*')]) {
      const s = getComputedStyle(nodo);
      const nome = nodo.getAttribute('class') ?? nodo.tagName.toLowerCase();
      if (s.filter !== 'none') problemi.push(`filter su ${nome}`);
      if (s.backdropFilter && s.backdropFilter !== 'none') problemi.push(`backdrop-filter su ${nome}`);
      if (s.backgroundImage.includes('gradient')) problemi.push(`gradiente su ${nome}`);
      if (s.boxShadow !== 'none' && /\d+px\s+\d+px\s+[1-9]\d*px/.test(s.boxShadow)) {
        problemi.push(`ombra con blur su ${nome}`);
      }
      const raggio = s.borderRadius;
      if (raggio !== '0px' && raggio !== '50%') problemi.push(`radius ${raggio} su ${nome}`);
    }
    return problemi;
  });
  expect(esiti).toEqual([]);
});

test('il tocco non ritarda l’input e si spegne a round partito', async ({ page }) => {
  await page.goto('/attesa-demo?attesa=timbro');
  const attesa = page.locator('app-attesa').first();
  const latenza = await page.evaluate(async () => {
    const host = document.querySelector('app-attesa') as HTMLElement;
    const palco = host.querySelector('.attesa-palco') as HTMLElement;
    const inizio = performance.now();
    palco.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await new Promise((r) => requestAnimationFrame(r));
    return performance.now() - inizio;
  });
  expect(latenza).toBeLessThan(50);
  await expect(attesa).toHaveAttribute('data-tocco', 'on');
  // Il taglio compatto del banco è già a round partito: tocco spento.
  await expect(page.locator('app-attesa').nth(1)).toHaveAttribute('data-tocco', 'off');
});

test('framesOver50 a CPU 4x e memoria dopo 100 cambi', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'La misura del frame usa il protocollo CDP');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('/attesa-demo?attesa=plinko');
  await page.waitForTimeout(1200);
  const frame = await page.evaluate(async () => {
    let oltre = 0;
    let ultimo = performance.now();
    const inizio = ultimo;
    await new Promise<void>((resolve) => {
      const tick = (t: number) => {
        if (t - ultimo > 50) oltre += 1;
        ultimo = t;
        if (t - inizio < 3000) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    return oltre;
  });
  expect(frame).toBeLessThanOrEqual(2);

  const memoria = await page.evaluate(async () => {
    const prima = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0;
    const cambia = document.querySelector('#cambia-giocattolo') as HTMLButtonElement;
    for (let i = 0; i < 100; i++) {
      cambia.click();
      await new Promise((r) => setTimeout(r, 12));
    }
    const dopo = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0;
    return { prima, dopo };
  });
  if (memoria.prima > 0) {
    expect(memoria.dopo - memoria.prima).toBeLessThan(12 * 1024 * 1024);
  }
});

test('il tocco del giocattolo chiama navigator.vibrate', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __vibrazioni: unknown[] }).__vibrazioni = [];
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: (p: unknown) => {
        (window as unknown as { __vibrazioni: unknown[] }).__vibrazioni.push(p);
        return true;
      },
    });
  });
  await page.goto('/attesa-demo?attesa=timbro');
  await page.locator('app-attesa').first().waitFor();
  // La prima vibrazione è quella del montaggio: si azzera e si tocca.
  await page.evaluate(() => {
    (window as unknown as { __vibrazioni: unknown[] }).__vibrazioni.length = 0;
  });
  await page.locator('app-attesa').first().locator('.attesa-palco').click();
  await page.waitForTimeout(120);
  const vibrazioni = await page.evaluate(
    () => (window as unknown as { __vibrazioni: unknown[] }).__vibrazioni,
  );
  expect(vibrazioni.length).toBeGreaterThan(0);
});

for (const giocattolo of CATALOGO) {
  test(`iPhone: ${giocattolo.nome} ha l’interruttore vero che dà il tick`, async ({ browser }) => {
    const context = await browser.newContext({ ...devices['iPhone 13'] });
    const page = await context.newPage();
    await page.goto(`/attesa-demo?attesa=${giocattolo.id}`);
    const host = page.locator('app-attesa').first();
    await expect(host).toHaveAttribute('data-giocattolo', giocattolo.id);
    const interruttore = host.locator('.attesa-aptica input[switch]');
    await expect(interruttore).toHaveCount(1);
    await host.locator('.attesa-aptica').tap();
    await expect(interruttore).toBeChecked();
    await context.close();
  });
}

test('i coriandoli del premio sono quadrati e finiscono', async ({ page }) => {
  await page.goto('/attesa-demo?attesa=timbro');
  await page.locator('app-attesa').first().waitFor();
  const prima = await page.locator('canvas').count();
  await page.click('#premia');
  await page.waitForTimeout(500);
  expect(await page.locator('canvas').count()).toBeGreaterThan(prima);
  // Circa un secondo: il canvas dei coriandoli non resta appeso.
  await page.waitForTimeout(1600);
  const fissi = await page.evaluate(
    () => Array.from(document.querySelectorAll('canvas')).filter((c) => c.style.position === 'fixed').length,
  );
  expect(fissi).toBe(0);
});

test('tocco ripetuto 50 volte senza calo di frame', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'La misura del frame usa il protocollo CDP');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('/attesa-demo?attesa=timbro');
  await page.locator('app-attesa').first().waitFor();
  const oltre = await page.evaluate(async () => {
    const host = document.querySelector('app-attesa') as HTMLElement;
    const palco = host.querySelector('.attesa-palco') as HTMLElement;
    let oltre = 0;
    let ultimo = performance.now();
    const inizio = ultimo;
    const tick = (t: number) => {
      if (t - ultimo > 50) oltre += 1;
      ultimo = t;
      if (t - inizio < 2500) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    for (let i = 0; i < 50; i++) {
      palco.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 40));
    }
    await new Promise((r) => setTimeout(r, 500));
    return oltre;
  });
  expect(oltre).toBeLessThanOrEqual(2);
});
