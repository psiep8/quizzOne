import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const PUBBLICO = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');

function leggi(pagina) {
  return readFileSync(join(PUBBLICO, pagina), 'utf8').replaceAll('\r\n', '\n');
}

test('home, kit, guida e giochi si linkano a vicenda', () => {
  for (const pagina of ['index.html', 'kit.html', 'guida.html', 'giochi.html']) {
    assert.match(leggi(pagina), /href="giochi\.html"/, `${pagina}: manca il link a giochi.html`);
  }
  for (const pagina of ['index.html', 'kit.html', 'guida.html']) {
    assert.match(
      leggi(pagina),
      /<a href="giochi\.html"[^>]*>Giochi<\/a>/,
      `${pagina}: manca Giochi nel menu o nel footer`,
    );
  }
});

test('home, kit, guida non dicono nulla di falso su regole, privacy e versione', () => {
  const home = leggi('index.html');
  assert.equal(home.includes('Due proverbi da 35 secondi'), false, 'home: durata vecchia della Ruota');
  assert.ok(home.includes('Due proverbi da 60 secondi'), 'home: la Ruota dura 60 secondi');
  assert.equal(home.includes('+500 a chi\n                vince'), false, 'home: Tennis vale +300');
  assert.ok(
    home.includes('+300 a chi\n                vince la partita, −200 a chi la perde'),
    'home: punti Tennis',
  );
  assert.equal(/Niente nomi, niente foto/.test(home), false, 'home: privacy da precisare');
  assert.ok(
    home.includes('Nomi delle squadre e foto restano'),
    'home: nome e foto restano sul PC del kit',
  );
  assert.ok(home.includes('+500 se batti il banco, +1000 col sette e mezzo naturale, più il premio'), 'home: Sette e mezzo');
  assert.ok(home.includes('Ogni squadra sceglie la propria categoria dal telefono, poi risponde a otto domande'), 'home: Cavallo');
  assert.ok(home.includes('distribuiscile con − e +'), 'home: Azzardo');
  const guida = leggi('guida.html');
  assert.ok(guida.includes('le classifiche sono a punti'), 'guida: bonus e premi del bar');
  assert.ok(guida.includes('I premi del bar di Sette e mezzo e Cavallo di battaglia'), 'guida: premi del bar');

  const privacy = leggi('privacy.html');
  assert.ok(privacy.includes('versione 4.0.8'), 'privacy: versione aggiornata');
  assert.match(privacy, /Il sito <b>non usa cookie<\/b>/i, 'privacy: nessun cookie');
  const kit = leggi('kit.html');
  assert.ok(kit.includes('3 dispositivi'), 'kit: limite dispositivi');
});
