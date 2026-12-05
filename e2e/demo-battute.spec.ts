import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from 'playwright/test';

/**
 * Demo — una foto per battuta, a 1280×720.
 *
 * Ogni voce si apre da sola su `/demo/:key?beat=N`: niente backend di gioco,
 * niente attesa dell'animazione, stessa scena che vede la sala. Le foto
 * finiscono in `docs/screens/demo/` e servono a README e manuali.
 *
 * Controlli automatici: sottotitolo almeno 40 px, massimo tre righe, nessuno
 * scorrimento dentro la scena, telefono largo 390 px. Le regole sulle parole
 * stanno in `demo-scripts.spec.ts`: qui si guarda il pixel.
 */

const OUT = 'docs/screens/demo';
const VIEWPORT = { width: 1280, height: 720 };

/** L'ordine della regia: intro, giochi della scaletta, bonus degli atti. */
const DEMO_KEYS = [
  'INTRO',
  'MUSIC', 'QUIZ', 'WHEEL_OF_FORTUNE', 'TENNIS_BATTLE', 'IMAGE_BLUR',
  'SPEED_RUSH', 'ULTIMA_SPIAGGIA', 'AZZARDO', 'BIGLIE', 'TIMELINE',
  'TIME_BUZZER', 'ARENA', 'BOMBA',
  'BONUS_KARAOKE', 'BONUS_SETTE_E_MEZZO', 'BONUS_CACCIA', 'BONUS_CAVALLO',
  'BONUS_CASINO',
];

function slug(key: string): string {
  return key.toLowerCase().replace(/_/g, '-');
}

async function openBeat(page: Page, key: string, beat: number): Promise<string> {
  await page.goto(`/demo/${key}?beat=${beat}`);
  const badge = page.locator('.demo-badge');
  await expect(badge).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.demo-frame')).toBeVisible();
  // La scena disegna al primo frame utile: si aspetta il testo, non un tempo.
  await expect(page.locator('.demo-caption')).toBeVisible();
  return (await page.locator('.demo-live').count())
    ? (await page.locator('.demo-live').innerText()).trim()
    : 'GUARDA';
}

async function checkReadable(page: Page): Promise<void> {
  const caption = page.locator('.demo-caption span').first();
  const size = await caption.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  expect(size, 'sottotitolo sotto i 40 px').toBeGreaterThanOrEqual(40);

  const lines = await page.locator('.demo-caption span').count();
  expect(lines, 'battuta con più di tre righe').toBeLessThanOrEqual(3);

  const overflow = await page.locator('.demo-stage').evaluate((element) => ({
    vertical: element.scrollHeight - element.clientHeight,
    horizontal: element.scrollWidth - element.clientWidth,
  }));
  expect(overflow.vertical, 'la scena sborda in verticale').toBeLessThanOrEqual(2);
  expect(overflow.horizontal, 'la scena sborda in orizzontale').toBeLessThanOrEqual(2);

  const scroll = await page.evaluate(() => ({
    x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
  }));
  expect(scroll.x, 'la pagina scorre in orizzontale').toBeLessThanOrEqual(1);
  expect(scroll.y, 'la pagina scorre in verticale').toBeLessThanOrEqual(1);
}

test.use({ viewport: VIEWPORT });

test.describe('demo: una foto per battuta', () => {
  test.beforeAll(() => {
    mkdirSync(OUT, { recursive: true });
  });

  for (const key of DEMO_KEYS) {
    test(`${key}: GUARDA, TOCCA, PUNTI a 1280×720`, async ({ page }) => {
      test.setTimeout(120_000);
      const beats = key === 'INTRO' ? 5 : 3;

      for (let beat = 0; beat < beats; beat += 1) {
        const kind = await openBeat(page, key, beat);
        await checkReadable(page);

        if (kind === 'TOCCA') {
          const device = await page.locator('.dp-device').boundingBox();
          expect(device, 'cornice del telefono assente').not.toBeNull();
          expect(Math.round(device!.width), 'il telefono non è largo 390 px').toBe(390);
        }

        await page.screenshot({
          path: `${OUT}/${slug(key)}-${beat + 1}-${kind.toLowerCase()}.png`,
          animations: 'disabled',
        });
      }
    });
  }

  test('con reduced-motion la scena è un fermo immagine', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openBeat(page, 'BONUS_CACCIA', 0);
    const running = await page.locator('.dw-end').evaluate((element) => {
      const style = getComputedStyle(element);
      return style.animationName !== 'none' && style.animationDuration !== '0s';
    });
    expect(running, 'la sentinella continua ad animarsi con reduced-motion').toBe(false);
  });
});
