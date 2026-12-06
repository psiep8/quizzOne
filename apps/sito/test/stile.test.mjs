import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const PUBBLICO = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const pagine = readdirSync(PUBBLICO).filter((nome) => nome.endsWith('.html'));
const css = readFileSync(join(PUBBLICO, 'style.css'), 'utf8');

test('il CSS usa carta e inchiostro, senza vetro, glow o radius inventati', () => {
  assert.equal(/backdrop-filter/i.test(css), false, 'backdrop-filter non è ammesso');
  assert.equal(/filter\s*:\s*blur/i.test(css), false, 'filter: blur non è ammesso');
  assert.equal(/box-shadow\s*:\s*[^;]*20px\s+60px/i.test(css), false, 'ombra morbida da dashboard');
  assert.equal(/(?<!repeating-)linear-gradient\s*\(/.test(css), false, 'gradiente libero non ammesso');

  for (const colore of ['#0f172a', '#111827', '#fbbf24', '#a3e635', '#8b5cf6', '#38bdf8']) {
    assert.equal(css.toLowerCase().includes(colore), false, `palette fuori tema: ${colore}`);
  }

  for (const trovato of css.matchAll(/border-radius\s*:\s*([^;]+)/g)) {
    const valore = trovato[1].trim();
    assert.ok(
      valore === '0' || valore === '0px' || valore === '50%',
      `border-radius non ammesso: ${valore}`,
    );
  }
});

test('le pagine non hanno stili o gestori inline (CSP senza unsafe-inline)', () => {
  for (const pagina of pagine) {
    const html = readFileSync(join(PUBBLICO, pagina), 'utf8');
    assert.equal(/\sstyle\s*=/.test(html), false, `${pagina}: stile inline`);
    assert.equal(/\son(click|submit|load|error)\s*=/.test(html), false, `${pagina}: gestore inline`);
  }
});

test('ogni pagina ha lingua, titolo, main e skip link', () => {
  for (const pagina of pagine) {
    const html = readFileSync(join(PUBBLICO, pagina), 'utf8');
    assert.match(html, /<html lang="it">/, `${pagina}: lingua`);
    assert.match(html, /<title>[^<]+<\/title>/, `${pagina}: titolo`);
    assert.match(html, /<main\b/, `${pagina}: main`);
    assert.match(html, /class="skip"/, `${pagina}: skip link`);
  }
});

test('i link e gli script locali esistono davvero', () => {
  for (const pagina of pagine) {
    const html = readFileSync(join(PUBBLICO, pagina), 'utf8');
    for (const trovato of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const destinazione = trovato[1];
      if (/^(https?:|mailto:|tel:|#|data:)/.test(destinazione)) continue;
      const percorso = destinazione.split(/[?#]/)[0];
      if (!percorso) continue;
      const assoluto = percorso.startsWith('/')
        ? join(PUBBLICO, percorso.replace(/^\/+/, ''))
        : resolve(PUBBLICO, dirname(pagina === '' ? 'index.html' : pagina), percorso);
      assert.ok(existsSync(assoluto), `${pagina}: ${destinazione} non esiste`);
    }
  }
});

test('i font sono locali e presenti', () => {
  for (const font of [
    'anton-latin.woff2',
    'bricolage-grotesque-latin.woff2',
    'space-mono-400-latin.woff2',
    'space-mono-700-latin.woff2',
  ]) {
    assert.ok(existsSync(join(PUBBLICO, 'assets', 'fonts', font)), `font mancante: ${font}`);
    assert.ok(css.includes(font), `font non dichiarato nel CSS: ${font}`);
  }
});

test('il download del Launcher parte spento e il kit ha i cinque passi', () => {
  const html = readFileSync(join(PUBBLICO, 'kit.html'), 'utf8');
  assert.match(html, /id="scarica-launcher"[^>]*aria-disabled="true"/s);
  for (let passo = 1; passo <= 5; passo++) {
    assert.match(html, new RegExp(`id="passo-${passo}"`), `passo ${passo} mancante`);
  }
});

test('Privacy e Contatti non promettono cookie o moduli che non esistono', () => {
  const privacy = readFileSync(join(PUBBLICO, 'privacy.html'), 'utf8');
  const contatti = readFileSync(join(PUBBLICO, 'contatti.html'), 'utf8');
  assert.match(privacy, /non usa cookie|non usa <b>cookie<\/b>/i);
  assert.match(contatti, /Non c'è un form|non ha un modulo/i);
  assert.equal(/<form/i.test(contatti), false);
  assert.equal(/<form/i.test(privacy), false);
});
