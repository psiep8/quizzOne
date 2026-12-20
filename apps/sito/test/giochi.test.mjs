import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { renderGiochi, leggiDati, JSON_PATH, HTML_PATH } from '../../../scripts/docs/giochi.mjs';

const QUI = dirname(fileURLToPath(import.meta.url));
const SITO = resolve(QUI, '..');
const PUBBLICO = join(SITO, 'public');
const ROOT = resolve(SITO, '..', '..');
const dati = leggiDati();
const html = readFileSync(HTML_PATH, 'utf8');

/** Legge larghezza e altezza da un PNG senza dipendenze. */
function dimensioniPng(percorso) {
  const buffer = readFileSync(percorso);
  assert.equal(buffer.subarray(1, 4).toString('ascii'), 'PNG', `${percorso}: non è un PNG`);
  return { larghezza: buffer.readUInt32BE(16), altezza: buffer.readUInt32BE(20) };
}

test('giochi.json ha 13 giochi, 5 bonus e 40 round in scaletta', () => {
  assert.equal(dati.voci.length, 18);
  const giochi = dati.voci.filter((voce) => voce.tipo === 'gioco');
  const bonus = dati.voci.filter((voce) => voce.tipo === 'bonus');
  assert.equal(giochi.length, 13);
  assert.equal(bonus.length, 5);
  assert.deepEqual(
    bonus.map((voce) => voce.atto).sort(),
    [1, 2, 3, 4, 5],
  );
  assert.equal(
    giochi.reduce((totale, voce) => totale + voce.round, 0),
    40,
    'i round dei giochi devono sommare i 40 round della serata',
  );

  const slug = dati.voci.map((voce) => voce.slug);
  assert.equal(new Set(slug).size, 18, 'slug duplicati');

  for (const voce of dati.voci) {
    assert.ok(voce.nome && voce.nome === voce.nome.toUpperCase(), `${voce.slug}: nome`);
    assert.ok(voce.comeSiGioca.length >= 3 && voce.comeSiGioca.length <= 4, `${voce.slug}: 3-4 righe`);
    for (const riga of voce.comeSiGioca) assert.ok(riga.trim().length > 10, `${voce.slug}: riga vuota`);
    assert.ok(voce.dalTelefono.trim().length > 10, `${voce.slug}: dal telefono`);
    assert.ok(voce.punti.trim().length > 10, `${voce.slug}: punti`);
    assert.ok(voce.durata.trim().length > 5, `${voce.slug}: durata`);
    assert.ok(voce.immagine?.tv?.trim().length > 10, `${voce.slug}: alt TV`);
    assert.ok(voce.immagine?.telefono?.trim().length > 10, `${voce.slug}: alt telefono`);
    if (voce.tipo === 'gioco') {
      assert.ok(Array.isArray(voce.atti) && voce.atti.length >= 1, `${voce.slug}: atti`);
      assert.ok(voce.atti.every((atto) => atto >= 1 && atto <= 5), `${voce.slug}: atto fuori scala`);
    }
  }
});

test('i punti vengono da scoring-rules.ts e i tempi da game-timings.ts', () => {
  const regole = readFileSync(
    join(ROOT, 'apps/frontend/src/app/shared/models/scoring-rules.ts'),
    'utf8',
  );
  const tempi = readFileSync(
    join(ROOT, 'apps/frontend/src/app/shared/models/game-timings.ts'),
    'utf8',
  );
  const perSlug = Object.fromEntries(dati.voci.map((voce) => [voce.slug, voce]));

  // Costanti della fonte unica dei punteggi.
  for (const atteso of [
    'QUIZ_ROUND_MAX = 1000',
    'MUSIC_FIRST_LISTEN_POINTS = 200',
    'MUSIC_WRONG_PENALTY = -50',
    'IMAGE_BLUR_MANCHE_POINTS = [500, 500, 500, 500]',
    'TIME_BUZZER_FIRST = 300',
    'TIME_BUZZER_LAST = -200',
    'TIME_BUZZER_PERFECT = 600',
    'TIME_BUZZER_PERFECT_MS = 50',
    'BOMBA_PEAK = -500',
    'SPEED_RUSH_FIRST = 800',
    'SPEED_RUSH_LAST = -400',
    'TENNIS_WIN = 300',
    'TENNIS_LOSS = -200',
    'BIGLIE_FIRST = 500',
    'BIGLIE_LAST = -400',
    'BONUS_CASINO_NUMBER_POINTS = 1000',
    'CACCIA_TREASURE_POINTS = { scontato: 100, impegnativo: 200, raro: 500 }',
    'BONUS_KARAOKE_MANCHE_POINTS = [100, 150, 200, 250, 300]',
  ]) {
    assert.ok(regole.includes(atteso), `scoring-rules.ts non contiene più: ${atteso}`);
  }

  const puntiAttesi = {
    quiz: ['+quota', '−1000', '+1000'],
    musica: ['+200', '−50', '+4000'],
    'indovina-chi': ['+500', '−500', '−2000 a +2000'],
    'ruota-della-fortuna': ['+500', '−500', '+1000'],
    timeline: ['−200', '+200', '+300', '+400'],
    'time-buzzer': ['+300', '−200', '+600', '50 ms'],
    bomba: ['−500', '−380', '−250', '−130'],
    'speed-rush': ['+800', '−400'],
    'tennis-battle': ['+300', '−200'],
    azzardo: ['+500 e −500', '+4000 e −4000', '×0,67'],
    'ultima-spiaggia': ['+livello', '−livello', '+1500'],
    arena: ['+10', '−10'],
    biglie: ['+500', '−400'],
    karaoke: ['+100', '+150', '+200', '+250', '+300', '+1000'],
    'sette-e-mezzo': ['+500', '+1000'],
    caccia: ['+100', '+200', '+500'],
    cavallo: ['Nessun punto'],
    'casino-7-manche': ['+100', '+200', '+1000', '+1500'],
  };
  for (const [slug, attesi] of Object.entries(puntiAttesi)) {
    for (const atteso of attesi) {
      assert.ok(perSlug[slug].punti.includes(atteso), `${slug}: punti senza «${atteso}»`);
    }
  }

  // Tempi ufficiali presi da game-timings.ts.
  for (const atteso of [
    'manches: 4',
    'mancheSeconds: 15',
    'seconds: 130',
    'shrinkAfterSeconds: 20',
    'listenSeconds: [30]',
    'revealSeconds: 16',
    'fadeOutSeconds: 1.8',
    'breathSeconds: 1.5',
    'fadeInSeconds: 0.3',
    'seconds: 45',
    'clueEverySeconds: 15',
    'mancheSeconds: 60',
    'minTargetSeconds: 5',
    'maxTargetSeconds: 20',
  ]) {
    assert.ok(tempi.includes(atteso), `game-timings.ts non contiene più: ${atteso}`);
  }
  assert.ok(perSlug.quiz.durata.includes('4 manches da 15 secondi'));
  assert.ok(perSlug.arena.durata.includes('130 secondi'));
  assert.ok(perSlug.arena.durata.includes('20 secondi'));
  assert.ok(perSlug.musica.durata.includes('30 secondi'));
  assert.ok(perSlug.musica.durata.includes('16 s di reveal'));
  assert.ok(perSlug['indovina-chi'].durata.includes('45 secondi'));
  assert.ok(perSlug['indovina-chi'].durata.includes('15 secondi'));
  assert.ok(perSlug['ruota-della-fortuna'].durata.includes('60 secondi'));
  assert.ok(perSlug.timeline.durata.includes('45 secondi'));
  assert.ok(perSlug['time-buzzer'].durata.includes('20 secondi'));
  assert.ok(perSlug['time-buzzer'].durata.includes('5 e 20 secondi'));
  assert.ok(perSlug.timeline.punti.includes('0→−200, 1→−100, 2→0, 3→+100, 4→+200'));
  assert.ok(perSlug.timeline.punti.includes('8 eventi: 0→−200, 1→−200, 2→−100, 3→−50, 4→0, 5→+100, 6→+200, 7→+300, 8→+400'));
  assert.ok(perSlug['tennis-battle'].punti.includes('Nessun punto per il set'));
  assert.ok(perSlug['sette-e-mezzo'].punti.includes('Il premio del bar lo consegnano'));
  assert.ok(perSlug.azzardo.punti.includes('−450 con una fiche, −400 con due o più'));
  assert.ok(perSlug.biglie.punti.includes('fra le due gare e fra i round'));
  assert.ok(perSlug['speed-rush'].durata.includes('150 secondi'));
  assert.ok(perSlug['speed-rush'].durata.includes('20 secondi'));
  assert.ok(perSlug['speed-rush'].punti.includes('media dei posti'));
  assert.equal(perSlug['speed-rush'].punti.includes('gli altri a scalare'), false);
  assert.equal(perSlug.biglie.punti.includes('gli altri a scalare'), false);
});

test('la pagina è generata da giochi.json e resta sincronizzata', () => {
  assert.equal(html, renderGiochi(dati), 'giochi.html non corrisponde a giochi.json');
  assert.ok(existsSync(JSON_PATH));
  assert.match(html, /<html lang="it">/);
  assert.equal((html.match(/class="card scheda-gioco"/g) || []).length, 18);
  assert.equal((html.match(/data-filtro-tipo=/g) || []).length, 3);
  assert.equal((html.match(/data-filtro-atto=/g) || []).length, 6);
  assert.equal((html.match(/data-indice=/g) || []).length, 18);
  assert.equal((html.match(/data-scorri=/g) || []).length, 2);
  assert.match(html, /<noscript>/);
  assert.match(html, /giochi\.css/);
  assert.match(html, /giochi\.js/);
});

test('ogni scheda ha immagini WebP con ripiego, dimensioni dichiarate, alt e lazy', () => {
  for (const voce of dati.voci) {
    const base = `assets/img/giochi/${voce.slug}`;
    for (const [suffisso, larghezza, altezza] of [
      ['tv', 1280, 720],
      ['telefono', 390, 844],
    ]) {
      const webp = join(PUBBLICO, `${base}-${suffisso}.webp`);
      const jpg = join(PUBBLICO, `${base}-${suffisso}.jpg`);
      assert.ok(existsSync(webp), `manca ${webp}`);
      assert.ok(existsSync(jpg), `manca ${jpg}`);
      assert.ok(statSync(webp).size > 1000, `${webp}: file vuoto`);
      assert.ok(statSync(jpg).size > 1000, `${jpg}: file vuoto`);
      const img = html.match(
        new RegExp(
          `<source type="image/webp" srcset="${base}-${suffisso}\\.webp" />\\s*<img\\s+src="${base}-${suffisso}\\.jpg"\\s+width="${larghezza}"\\s+height="${altezza}"\\s+loading="lazy"\\s+decoding="async"\\s+alt="([^"]+)"`,
        ),
      );
      assert.ok(img, `${voce.slug}-${suffisso}: picture, dimensioni, lazy o alt mancanti`);
      assert.ok(img[1].length > 20, `${voce.slug}-${suffisso}: alt troppo corto`);
    }
  }
});

test('docs/screens/partita contiene TV 1280x720 e telefono 390x844 per tutti i 18', () => {
  const partita = join(ROOT, 'docs/screens/partita');
  for (const voce of dati.voci) {
    const tv = join(partita, `${voce.slug}-tv-1280x720.png`);
    const telefono = join(partita, `${voce.slug}-telefono-390x844.png`);
    assert.ok(existsSync(tv), `manca la foto TV di ${voce.slug}`);
    assert.ok(existsSync(telefono), `manca la foto telefono di ${voce.slug}`);
    assert.deepEqual(dimensioniPng(tv), { larghezza: 1280, altezza: 720 });
    assert.deepEqual(dimensioniPng(telefono), { larghezza: 390, altezza: 844 });
  }
});

test('le sezioni in cima spiegano telefono, risposte, classifiche e punti', () => {
  const testo = JSON.stringify({ telefono: dati.telefono, punti: dati.punti });
  for (const parola of [
    'Link o QR',
    'Nome squadra',
    'Selfie',
    'Attesa',
    'Risposta',
    'Un telefono per squadra',
    'ricaricata',
    'rete caduta',
    'token salvato',
    'Risposta multipla',
    'Prenotazione',
    'vince il primo tocco',
    'Risposte a tempo',
    'prima risposta',
    'ultimo invio',
    'tutte e 12 le fiches',
    'Risposte simultanee',
    'Abilità e fortuna',
    'Bonus velocità',
    'Classifica rapida',
    'dettagliata a fine atto',
    'non usa denaro',
  ]) {
    assert.ok(testo.includes(parola), `sezione in cima senza «${parola}»`);
  }
  assert.equal(dati.telefono.passi.length, 5);
  assert.ok(dati.punti.regole.length >= 5);
});

