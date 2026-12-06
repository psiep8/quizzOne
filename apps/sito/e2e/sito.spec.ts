import { expect, test } from 'playwright/test';

test.describe.configure({ mode: 'serial' });

function larghezzaSenzaOverflow() {
  return {
    documento: document.documentElement.scrollWidth,
    finestra: window.innerWidth,
  };
}

test('pagine pubbliche leggibili e senza overflow', async ({ page }, info) => {
  const errori: string[] = [];
  page.on('pageerror', (errore) => errori.push(errore.message));

  const pagine: [string, string][] = [
    ['/', 'La TV chiede'],
    ['/kit.html', 'Scarica'],
    ['/guida.html', 'La serata in sei mosse'],
    ['/privacy.html', 'Privacy'],
    ['/contatti.html', 'Contatti'],
    ['/crediti.html', 'Crediti e licenze'],
  ];

  for (const [percorso, titolo] of pagine) {
    await page.goto(percorso);
    await expect(page.locator('h1')).toContainText(titolo);
    await expect(page.locator('main')).toBeVisible();
    const misure = await page.evaluate(larghezzaSenzaOverflow);
    expect(misure.documento, `${percorso} a ${info.project.name}px`).toBeLessThanOrEqual(misure.finestra + 1);
  }

  await page.goto('/');
  await page.screenshot({ path: info.outputPath('home.png'), fullPage: true });
  await page.goto('/kit.html');
  await page.screenshot({ path: info.outputPath('kit.png'), fullPage: true });
  expect(errori, errori.join('\n')).toEqual([]);
});

test('attivazione e controllo PC sbloccano il download', async ({ page, request }, info) => {
  // E-mail diversa a ogni giro: il rate limit per e-mail è voluto e non deve
  // far fallire una seconda esecuzione dei test sullo stesso server.
  const email = `prova-${info.project.name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.it`;
  const errori: string[] = [];
  page.on('pageerror', (errore) => errori.push(errore.message));

  await page.goto('/kit.html#codice');
  await expect(page.locator('#passo-1')).toHaveAttribute('data-state', 'open');
  await expect(page.locator('#codice-box')).toBeHidden();

  await page.fill('#email', email);
  await page.click('#invia-codice');
  await expect(page.locator('#codice-box')).toBeVisible();

  const posta = await (await request.get('/api/dev-mail')).json();
  const messaggio = posta.messages.filter((voce: { to: string }) => voce.to === email).at(-1);
  expect(messaggio, 'codice presente nella posta di sviluppo').toBeTruthy();

  await page.fill('#codice', messaggio.code);
  await page.click('#attiva');
  await expect(page.locator('#codice-kit')).toHaveText(/^[A-Z2-9]{6}$/);
  await expect(page.locator('#passo-1')).toHaveAttribute('data-state', 'done');
  await expect(page.locator('#passo-2')).toHaveAttribute('data-state', 'open');

  await page.click('#controlla');
  await expect(page.locator('#passo-2')).toHaveAttribute('data-state', 'done');
  await expect(page.locator('#tabella-pacchetti tbody tr')).toHaveCount(1);
  await expect(page.locator('#scarica-launcher')).not.toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('#scarica-launcher')).toHaveAttribute('download', '');
  await expect(page.locator('#info-launcher')).toContainText('sha256');

  const misure = await page.evaluate(larghezzaSenzaOverflow);
  expect(misure.documento).toBeLessThanOrEqual(misure.finestra + 1);
  await page.screenshot({ path: info.outputPath('kit-attivo.png'), fullPage: true });
  expect(errori, errori.join('\n')).toEqual([]);
});

test('il codice sbagliato resta un errore leggibile', async ({ page }) => {
  await page.goto('/kit.html');
  await page.fill('#email', `errore-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.it`);
  await page.click('#invia-codice');
  await expect(page.locator('#codice-box')).toBeVisible();
  await page.fill('#codice', '000000');
  await page.click('#attiva');
  await expect(page.locator('#esito-codice')).toContainText(/Codice non valido|Codice scaduto/);
});
