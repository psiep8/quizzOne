#!/usr/bin/env node
/**
 * Controllo accessibilità axe-core sulle schermate principali TV e telefono
 * (FASE 5). Richiede il dev server attivo (BASE_URL, default 4210).
 *
 * Uso: BASE_URL=http://127.0.0.1:4210 node scripts/checks/axe.mjs
 * Scrive docs/AUDIT-GRAFICO/AXE-REPORT.json e AXE-REPORT.md.
 */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4210').replace(/\/$/, '');
const OUT = path.resolve('docs/AUDIT-GRAFICO');

const screens = [
  { id: 'tv-intro', path: '/tv', width: 1920, height: 1080 },
  { id: 'tv-lobby', path: '/tv', width: 1920, height: 1080, click: '.intro-start' },
  { id: 'phone-setup', path: '/play?quad=1', width: 390, height: 844 },
  { id: 'phone-audio', path: '/audio', width: 390, height: 844 },
  { id: 'tv-admin', path: '/admin', width: 1366, height: 768 },
  { id: 'tv-bonus-preview', path: '/bonus-preview', width: 1366, height: 768 },
  ...['QUIZ', 'MUSIC', 'IMAGE_BLUR', 'TIMELINE', 'BOMBA', 'SPEED_RUSH', 'ARENA', 'AZZARDO', 'BIGLIE',
    'BONUS_KARAOKE', 'BONUS_CAVALLO', 'BONUS_CASINO_FIVE'].map((key) => ({
      id: `tv-demo-${key.toLowerCase().replaceAll('_', '-')}`,
      path: `/tv?demo=${key}&regia=1`,
      width: 1280,
      height: 720,
    })),
];

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const results = [];

for (const screen of screens) {
  const context = await browser.newContext({
    viewport: { width: screen.width, height: screen.height },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error).slice(0, 200)));
  try {
    await page.goto(`${BASE}${screen.path}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForTimeout(1200);
    if (screen.click) {
      const target = page.locator(screen.click).first();
      if (await target.count()) await target.click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(800);
    }
    const analysis = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const violations = analysis.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      description: v.description,
      help: v.help,
      nodes: v.nodes.slice(0, 8).map((n) => ({ target: n.target, summary: n.failureSummary })),
      count: v.nodes.length,
    }));
    results.push({ screen: screen.id, path: screen.path, viewport: `${screen.width}x${screen.height}`, violations, errors });
    console.log(`${screen.id}: ${violations.length} violazioni (${violations.reduce((n, v) => n + v.count, 0)} nodi), errori pagina ${errors.length}`);
  } catch (error) {
    results.push({ screen: screen.id, path: screen.path, viewport: `${screen.width}x${screen.height}`, violations: [], errors: [...errors, String(error)] });
    console.error(`${screen.id}: FALLITO ${error}`);
  }
  await context.close();
}
await browser.close();

await writeFile(path.join(OUT, 'AXE-REPORT.json'), JSON.stringify(results, null, 2));
const byRule = new Map();
for (const r of results) {
  for (const v of r.violations) {
    const key = `${v.id}|${v.impact}`;
    const entry = byRule.get(key) || { id: v.id, impact: v.impact, help: v.help, nodes: 0, screens: new Set() };
    entry.nodes += v.count;
    entry.screens.add(r.screen);
    byRule.set(key, entry);
  }
}
const lines = [
  '# Report accessibilità axe-core (FASE 5)',
  '',
  `Data: ${new Date().toISOString()} · motore axe-core (WCAG 2.1 A/AA) su ${results.length} schermate · BASE_URL ${BASE}.`,
  '',
  '| Regola | Impatto | Nodi | Schermate | Aiuto |',
  '| --- | --- | --- | --- | --- |',
  ...[...byRule.values()].sort((a, b) => b.nodes - a.nodes).map((r) =>
    `| ${r.id} | ${r.impact || '-'} | ${r.nodes} | ${[...r.screens].join(', ')} | ${r.help} |`),
  '',
  '## Dettaglio per schermata',
  '',
  ...results.flatMap((r) => {
    const head = `### ${r.screen} (${r.viewport}) — ${r.violations.length} regole, ${r.errors.length} errori pagina`;
    if (!r.violations.length && !r.errors.length) return [head, '', 'Nessuna violazione.', ''];
    return [head, '', ...r.violations.map((v) => `- **${v.id}** (${v.impact}, ${v.count} nodi): ${v.help} — es. ${v.nodes[0]?.target?.join(' ') || ''}`), ...r.errors.map((e) => `- errore pagina: ${e}`), ''];
  }),
];
await writeFile(path.join(OUT, 'AXE-REPORT.md'), lines.join('\n') + '\n');
console.log(`Totale: ${results.length} schermate, regole: ${[...byRule.keys()].join(', ') || 'nessuna'}`);
