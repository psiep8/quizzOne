// Piano degli shard E2E: pesi, unità tranquille e bilanciamento.
//
// Vive fuori da `parallelo.mjs` perché il piano è una cosa che si può sbagliare
// in silenzio: una spec senza peso ricade su un minuto per default e il caso
// `badge-hud` (4,4 minuti stimati 1) è passato inosservato fino a un controllo
// manuale. `plan.test.mjs` importa da qui e verifica che ogni spec abbia una
// durata misurata e che i gruppi restino bilanciati.

import { readdirSync } from 'node:fs';

/** Minuti per spec misurati con tre shard (tabella di docs/SETUP-LOCALE.md). */
export const WEIGHTS_MINUTES = {
  'ingressi.spec.ts': 14.6,
  'badge-hud.spec.ts': 4.5,
  'timeline-b5-n23.spec.ts': 5.5,
  'quiz-quattro-manche.spec.ts': 6.5,
  'nf-01-quiz-lettura.spec.ts': 3.5,
  'nf-06-indovina-chi.spec.ts': 3.5,
  'azzardo-musicale.spec.ts': 2.2,
  'karaoke-sync.spec.ts': 0.9,
  'pp-01-telefoni.spec.ts': 7.2,
  'pp-08-audio-tv.spec.ts': 1.9,
  'liste-squadre.spec.ts': 4.4,
  't3-speed-arena.spec.ts': 2.5,
  'classifica-film.spec.ts': 3.7,
  'sette-mezzo.spec.ts': 3.5,
  'tv-telefoni.spec.ts': 2.6,
  'musica-5-manche.spec.ts': 2.3,
  'caccia-c4.spec.ts': 2,
  'musica-colonne-sonore.spec.ts': 2,
  'musica-vinile.spec.ts': 2,
  'azzardo-refresh.spec.ts': 1.3,
  'sette-mezzo-refresh.spec.ts': 1,
  'riepilogo.spec.ts': 0.8,
  // Misurata nella corsa piena del 15 dicembre 2026: 56 prove in 1,3 minuti.
  'attesa.spec.ts': 1.3,
  // Senza `QUIZZONE_MUSIC_THEME` la prova si salta: conta solo l'avvio.
  'musica-11-temi.spec.ts': 0.2,
  'musica-storpiatura.spec.ts': 1.5,
  // Misurate da sole sul build statico l'8 dicembre 2026: 20 battute a
  // 1280×720 in 0,6 minuti, i tre avvii fino a 20 telefoni in 1,4.
  'telefono-avvio.spec.ts': 1.4,
  'demo-battute.spec.ts': 0.6,
};

/**
 * Spec che la corsa piena non esegue: restano fuori dal piano e non hanno
 * bisogno di un peso. Se una sparisce o cambia nome, il test del piano lo dice.
 */
export const EXCLUDED_SPECS = new Map([
  ['venti-telefoni.spec.ts', 'vive nello smoke: venti Chromium costano minuti'],
  ['caccia-frame.spec.ts', 'solo @frame: gira da solo prima degli shard'],
  ['biglie-frame.spec.ts', 'solo @frame: gira da solo prima degli shard'],
]);

/**
 * Unità che con altri shard accanto non valgono: misurano un tempo, aspettano
 * un ingresso o un reveal, oppure giocano una serata intera. Girano una per
 * volta nella fase tranquilla, prima degli shard, invece di allungare le attese
 * di tutti i giorni.
 *
 * - N-10 ingressi/photo/frame: la foto del round può non arrivare.
 * - N-07 Musica: cinque manche di fila; sotto carico il reveal della TV slitta.
 * - M-01 Sette e Mezzo: tavolo vero rifrescato a metà mano; sotto carico la
 *   TV non ridisegna il banco entro l'attesa.
 * - B5/N-23 a 4 e 8 squadre: le serate intere che sotto carico sforano il
 *   limite del test (l'8 squadre, con un altro shard accanto, ha chiuso l'atto
 *   4 su QUIZ con 0 carte; da solo passa).
 * - T-5 Colonne sonore: ha bisogno del pin del tema (env per il solo processo),
 *   quindi non può stare in uno shard con gli altri.
 *
 * Gli altri test N-10 (Cavallo, badge, card, rullo) misurano solo layout shift e
 * sono passati anche sotto carico: restano negli shard.
 */
export const QUIET_UNITS = [
  {
    file: 'e2e/ingressi.spec.ts',
    grep: 'N-10: ingressi',
    minutes: 6,
    quiet: true,
  },
  {
    file: 'e2e/ingressi.spec.ts',
    grep: 'la cornice di Indovina chi non si allarga',
    minutes: 2,
    quiet: true,
  },
  {
    // Misura il layout del rullo (nomi diversi in 5,5 s) con la CPU rallentata
    // di proposito: con altri shard accanto il nastro avanza di meno e la
    // misura non vale più.
    file: 'e2e/ingressi.spec.ts',
    grep: 'N-10: rullo categorie',
    minutes: 1.5,
    quiet: true,
  },
  {
    file: 'e2e/musica-5-manche.spec.ts',
    grep: 'N-07: la Musica chiude',
    minutes: 2.3,
    quiet: true,
    // Il file ha solo questa prova: non resta un'unità da mandare negli shard.
    all: true,
  },
  {
    file: 'e2e/sette-mezzo.spec.ts',
    grep: 'M-01/M-02: totale a parole',
    minutes: 3.5,
    quiet: true,
    all: true,
  },
  {
    file: 'e2e/timeline-b5-n23.spec.ts',
    grep: '4 squadre: 4/6/8 carte',
    minutes: 3,
    quiet: true,
  },
  {
    file: 'e2e/timeline-b5-n23.spec.ts',
    grep: '8 squadre: 4/6/8 carte',
    minutes: 4,
    quiet: true,
  },
  {
    file: 'e2e/musica-colonne-sonore.spec.ts',
    grep: 'T-5: la TV chiede',
    minutes: 2,
    quiet: true,
    all: true,
    // Tema fissato per il solo backend di questo processo.
    env: { QUIZZONE_MUSIC_THEME: 'Colonne sonore' },
  },
  {
    file: 'e2e/musica-pubblicita.spec.ts',
    grep: 'F-2: la TV chiede',
    minutes: 2,
    quiet: true,
    all: true,
    // F-2: tema fissato per il solo backend di questo processo.
    env: { QUIZZONE_MUSIC_THEME: 'Pubblicità' },
  },
  {
    // T-2: misura il giro del disco e l'avanzata del braccio su una clip
    // servita dal test; con altri shard accanto i frame scattano e la misura
    // non vale più.
    file: 'e2e/musica-vinile.spec.ts',
    grep: 'T-2: disco, braccio',
    minutes: 2,
    quiet: true,
    all: true,
  },
  {
    // Il frame budget a CPU 4× è una misura: con altri shard accanto il
    // renderer resta senza CPU (15/12: 28 frame oltre 50 ms su 49 con
    // Timeline 10 squadre negli shard vicini; da sola 238 frame, 0 oltre).
    file: 'e2e/musica-storpiatura.spec.ts',
    minutes: 1.5,
    quiet: true,
    all: true,
  },
  {
    // I tre spec più pesanti (tre telefoni veri, cinque formati, refresh a
    // metà partita): sotto cinque shard la barra del Quiz resta a zero, Speed
    // Rush non si chiude e ROUND_ENDED non arriva al telefono. Da soli sono
    // verdi e misurano quello che devono.
    file: 'e2e/quiz-quattro-manche.spec.ts',
    minutes: 4,
    quiet: true,
    all: true,
  },
  {
    file: 'e2e/t3-speed-arena.spec.ts',
    minutes: 2.8,
    quiet: true,
    all: true,
  },
  {
    file: 'e2e/tv-telefoni.spec.ts',
    minutes: 2.6,
    quiet: true,
    all: true,
  },
  {
    // N-50: le sette manche vere, refresh della TV alla sesta e telefono
    // ricaricato. Da solo: la ruota e i due telefoni vogliono la macchina.
    file: 'e2e/casino-7-manche.spec.ts',
    minutes: 5,
    quiet: true,
    all: true,
  },
  {
    // Quattro telefoni veri e una TV: sotto cinque shard un tocco del livello
    // può cadere e la TV resta a tre penalità invece di quattro.
    file: 'e2e/ultima-penalita.spec.ts',
    minutes: 3,
    quiet: true,
    all: true,
  },
];

/**
 * Test che misurano il tempo vero o l'ingresso di una foto: con altri shard
 * accanto il clock della scena scivola e la foto del round può non arrivare.
 * Girano nella fase tranquilla, uno per volta.
 */
export const QUIET_SPECS = new Set(['riepilogo.spec.ts', 'azzardo-refresh.spec.ts']);

const FRAME_TAG = '@frame';

/** Nome della spec senza la cartella `e2e/`. */
export function specName(file) {
  return file.replace(/^e2e[\\/]/, '');
}

export function weightOf(file) {
  return WEIGHTS_MINUTES[specName(file)] ?? 1;
}

/** Spec nella radice di `e2e/`, nell'ordine alfabetico. */
export function rootSpecs(e2eDir) {
  return readdirSync(e2eDir)
    .filter((name) => name.endsWith('.spec.ts'))
    .sort()
    .map((name) => `e2e/${name}`);
}

/** Unità del piano: le tranquille una per una, il resto per shard. */
export function buildUnits(files) {
  const quietByFile = new Map();
  for (const unit of QUIET_UNITS) {
    const list = quietByFile.get(unit.file) ?? [];
    list.push(unit);
    quietByFile.set(unit.file, list);
  }

  const units = [];
  for (const file of files) {
    const name = specName(file);
    if (EXCLUDED_SPECS.has(name)) continue;
    const quiet = quietByFile.get(file) ?? [];
    if (!quiet.length) {
      units.push({
        file,
        minutes: weightOf(file),
        quiet: QUIET_SPECS.has(name),
      });
      continue;
    }
    units.push(...quiet);
    // File con la sola prova tranquilla: nessun resto da mandare agli shard
    // (un `--grep-invert` che non lascia test fa fallire il processo).
    if (quiet.some((unit) => unit.all)) continue;
    const quietMinutes = quiet.reduce((sum, unit) => sum + unit.minutes, 0);
    units.push({
      file,
      // Il resto del file esclude le prove tranquille e i @frame, che girano
      // dopo gli shard sul build statico.
      grepInvert: [...quiet.map((unit) => unit.grep), FRAME_TAG].join('|'),
      minutes: Math.max(0.5, weightOf(file) - quietMinutes),
    });
  }
  return units;
}

/** Gruppi bilanciati per durata: il più lungo va sempre nel gruppo più scarico. */
export function balance(items, count) {
  const groups = Array.from({ length: count }, () => ({ minutes: 0, units: [] }));
  for (const item of [...items].sort((left, right) => right.minutes - left.minutes)) {
    groups.sort((left, right) => left.minutes - right.minutes);
    groups[0].minutes += item.minutes;
    groups[0].units.push(item);
  }
  return groups.filter((group) => group.units.length);
}
