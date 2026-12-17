import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { expect, test } from 'playwright/test';
import { BACKEND, createGame, issuePairingCode, pairAdmin } from './lib/bench';

/**
 * Pannello MEDIA: tolgo un loop audio dal disco, il controllo lo segnala e
 * il verdetto diventa NON PRONTO; ripristinato il file, torna PRONTO.
 * Il file viene sempre rimesso a posto nel finally.
 */
const COVER_FILE = 'apps/backend/src/main/resources/static/media/covers/actarus-ufo-robot.jpg';

test.describe('Pannello MEDIA — controllo contenuti', () => {
  test('file tolto segnalato, file ripristinato verde', async ({ page }) => {
    test.setTimeout(180_000);
    const backup = readFileSync(COVER_FILE);
    unlinkSync(COVER_FILE);
    let restored = false;
    try {
      const gameId = await createGame();
      const code = await issuePairingCode(gameId);
      const paired = await pairAdmin(page, gameId, code);
      expect(paired).toBe(true);

      await page.getByRole('tab', { name: /MEDIA/ }).click();
      await expect(page.locator('.admin-scroll')).toHaveAttribute('data-admin-tab', 'media');
      await expect(page.locator('app-media-admin-panel')).toBeVisible({ timeout: 30_000 });

      const check = page.getByRole('button', { name: /CONTROLLA ORA/ });
      await check.click();
      const verdict = page.locator('[data-testid="media-verdict"]');
      await expect(verdict.locator('.media-verdict-label')).toHaveText('NON PRONTO', { timeout: 30_000 });
      await expect(verdict).toHaveClass(/is-rosso/);

      const filter = page.getByRole('searchbox', { name: /Cerca per tema, titolo o file/ });
      await filter.fill('actarus-ufo-robot.jpg');
      const row = page.locator('.media-missing tbody tr').filter({ hasText: 'actarus-ufo-robot.jpg' });
      await expect(row).toHaveCount(1, { timeout: 10_000 });
      await expect(row).toContainText('File assente');
      await expect(page.locator('app-media-admin-panel')).not.toContainText('C:\\');
      await expect(page.locator('app-media-admin-panel')).not.toContainText('apps/backend/src');

      writeFileSync(COVER_FILE, backup);
      restored = true;

      await filter.fill('');
      await check.click();
      await expect(verdict.locator('.media-verdict-label')).toHaveText('PRONTO', { timeout: 30_000 });
      await expect(verdict).toHaveClass(/is-verde/);
    } finally {
      if (!restored) writeFileSync(COVER_FILE, backup);
    }
  });

  test('senza sessione il controllo risponde 401 e il telefono 403', async () => {
    const anonymous = await fetch(`${BACKEND}/admin/media/check`);
    expect(anonymous.status).toBe(401);

    const gameId = await createGame();
    const session = await fetch(`${BACKEND}/games/${gameId}/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: 'e2e-media-phone', role: 'REMOTE', playerName: 'MEDIA-1' }),
    });
    const body: any = await session.json().catch(() => null);
    const token = String(body?.sessionToken ?? '');
    expect(token).not.toBe('');
    const phone = await fetch(`${BACKEND}/admin/media/check`, {
      headers: { 'X-Session-Token': token },
    });
    expect(phone.status).toBe(403);
  });
});
