import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { bootstrapTvToken, completeButtonTest, createGame, openTv } from './tv-bootstrap';

/**
 * Avvio del telefono in quattro passi, misurato con 4, 8 e 20 telefoni veri.
 *
 * <p>La prova entra davvero: nome, colore, prova automatica, PRONTO. Con
 * `?diag=1` il telefono lascia su `window.__quizzoneSetup` solo passo e
 * millisecondi (nessun nome), e qui si prende la mediana fino a PRONTO: deve
 * stare sotto i 30 secondi. Il giro da 4 telefoni salva anche le quattro foto
 * vere dei passi in `docs/screens/setup-telefono/`.</p>
 *
 * <p>`@lungo`: venti Chromium costano minuti, quindi la corsa piena lo salta e
 * lo esegue la passata lunga.</p>
 */

const SIZES = [4, 8, 20] as const;
const PHONES_PER_BATCH = 4;
const FOTO = join(process.cwd(), 'docs/screens/setup-telefono');

interface SetupSample {
  step: 'nome' | 'colore' | 'prova' | 'pronto';
  ms: number;
}

async function apriTelefono(browser: any, contexts: BrowserContext[]): Promise<Page> {
  const context = await browser.newContext({ ...devices['iPhone 14'] });
  contexts.push(context);
  return context.newPage();
}

/** I quattro passi, con le foto del primo telefono del giro da 4. */
async function entra(
  page: Page,
  gameId: number,
  name: string,
  foto: boolean,
): Promise<number> {
  await page.goto(`/play?game=${gameId}&diag=1`);
  // Il banner «Installa su iPhone» copre il fondo: nelle foto non deve esserci.
  const dismiss = page.locator('.ios-banner .dismiss');
  if (await dismiss.isVisible().catch(() => false)) {
    // Il banner è ancorato sotto il bordo: il click va fatto sul DOM.
    await dismiss.evaluate((element: HTMLElement) => element.click()).catch(() => undefined);
    await expect(dismiss).toBeHidden({ timeout: 5_000 }).catch(() => undefined);
  }
  await page.locator('#team-name').fill(name);
  if (foto) await page.screenshot({ path: join(FOTO, '1-nome.png') });
  await page.getByRole('button', { name: 'AVANTI' }).click({ force: true });
  await expect(page.locator('.theme-step')).toBeVisible({ timeout: 30_000 });
  if (foto) await page.screenshot({ path: join(FOTO, '2-colore.png') });
  await page.getByRole('button', { name: 'CONFERMA E ENTRA' }).click({ force: true });
  await expect(page.getByRole('button', { name: 'TOCCA QUI' })).toBeVisible({ timeout: 30_000 });
  if (foto) await page.screenshot({ path: join(FOTO, '3-prova.png') });
  await completeButtonTest(page);
  if (foto) await page.screenshot({ path: join(FOTO, '4-pronto.png') });

  const samples: SetupSample[] = await page.evaluate(
    () => ((window as any).__quizzoneSetup ?? []) as SetupSample[],
  );
  const pronto = samples.find((sample) => sample.step === 'pronto');
  expect(pronto, `il telefono ${name} non ha registrato PRONTO`).toBeTruthy();
  // Nessun dato personale nello strumento.
  expect(JSON.stringify(samples)).not.toContain(name);
  return pronto!.ms;
}

test.describe.configure({ mode: 'serial' });

test.describe('Avvio telefono — 4, 8 e 20 telefoni', () => {
  let bootstrapToken = '';

  test.beforeAll(async () => {
    mkdirSync(FOTO, { recursive: true });
    bootstrapToken = await bootstrapTvToken();
  });

  for (const size of SIZES) {
    test(`${size} telefoni arrivano a PRONTO, mediana sotto 30 s${size === 20 ? ' @lungo' : ''}`, async ({ browser }) => {
      test.setTimeout(size === 20 ? 900_000 : 300_000);
      const gameId = await createGame(bootstrapToken);
      const contexts: BrowserContext[] = [];
      const times: number[] = [];
      try {
        // La TV ha bisogno del suo viewport: a 390 px la lobby non mostra il codice.
        const tvContext = await browser.newContext();
        contexts.push(tvContext);
        const tv = await tvContext.newPage();
        await openTv(tv, gameId, { sim: true, freezeAnimations: true });

        for (let start = 0; start < size; start += PHONES_PER_BATCH) {
          const names = Array.from(
            { length: Math.min(PHONES_PER_BATCH, size - start) },
            (_, index) => `S${String(start + index + 1).padStart(2, '0')}`,
          );
          const measured = await Promise.all(names.map(async (name, index) => {
            const phone = await apriTelefono(browser, contexts);
            return entra(phone, gameId, name, size === 4 && start === 0 && index === 0);
          }));
          times.push(...measured);
        }

        // Il semaforo della lobby usa la stessa funzione della regia.
        await expect.poll(
          () => tv.locator('.lobby-ready-light.ready').count(),
          { timeout: 30_000, message: 'la lobby non mostra le squadre pronte' },
        ).toBe(size);

        const sorted = [...times].sort((left, right) => left - right);
        const median = sorted[Math.floor(sorted.length / 2)];
        console.log(`[avvio ${size}] a PRONTO: mediana ${median} ms, max ${sorted.at(-1)} ms`);
        expect(times, 'un telefono non è arrivato a PRONTO').toHaveLength(size);
        expect(median, `mediana a PRONTO con ${size} telefoni`).toBeLessThanOrEqual(30_000);
      } finally {
        await Promise.all(contexts.map((context) => context.close()));
      }
    });
  }
});
