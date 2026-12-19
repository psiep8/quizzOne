import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACT_DECKS, SCHEDULE } from '../schedule';
import { GAME_DEADLINES, GAME_TIMINGS, ROUND_TOLERANCE_SECONDS, quizReadingMs } from './game-timings';
import { REVEAL_DELAY_MS } from './scoring-rules';
import {
  actSeconds,
  formatDuration,
  GAME_LABEL,
  roundSeconds,
  roundTimingRows,
  serataSeconds,
} from './round-durations';

// I test girano dalla radice del workspace frontend: il documento sta due
// cartelle sopra, nella radice del repository.
const DOC = '../../docs/TEMPI-SERATA.md';
const TEAM_SIZES = [4, 8, 10, 14, 20];

function docText(): string {
  return readFileSync(DOC, 'utf8').replace(/\r\n/g, '\n');
}

describe('M-04: tempi per atto', () => {
  it('ogni gioco della scaletta dichiara la sua durata', () => {
    for (const mode of SCHEDULE) {
      expect(roundSeconds(mode, 8), `durata mancante per ${mode}`).toBeGreaterThan(0);
    }
  });

  it('Quiz, Musica e Indovina chi seguono i tempi ufficiali', () => {
    // NF-01: ogni manche ha lettura (al massimo), gioco, attesa e reveal.
    expect(roundSeconds('QUIZ', 8)).toBe(
      GAME_TIMINGS.QUIZ.manches * (
        GAME_TIMINGS.QUIZ.mancheSeconds
        + GAME_TIMINGS.QUIZ.readingMaxMs / 1000
        + REVEAL_DELAY_MS / 1000
        + 3
      ),
    );
    // NF-02: ogni manche ha ascolto, reveal, fade-out; fra le manche il respiro.
    expect(roundSeconds('MUSIC', 8)).toBe(
      GAME_TIMINGS.MUSIC.manches * (
        GAME_TIMINGS.MUSIC.listenSeconds[0]
        + GAME_TIMINGS.MUSIC.revealSeconds
        + GAME_TIMINGS.MUSIC.fadeOutSeconds
      ) + (GAME_TIMINGS.MUSIC.manches - 1) * GAME_TIMINGS.MUSIC.breathSeconds,
    );
    expect(roundSeconds('MUSIC', 8)).toBe(245);
    expect(roundSeconds('IMAGE_BLUR', 8)).toBe(
      GAME_TIMINGS.IMAGE_BLUR.manches
        * (GAME_TIMINGS.IMAGE_BLUR.seconds + GAME_TIMINGS.IMAGE_BLUR.revealSeconds),
    );
  });

  it('la Bomba cresce con la sala, gli altri no', () => {
    expect(roundSeconds('BOMBA', 4)).toBe(110);
    expect(roundSeconds('BOMBA', 20)).toBe(430);
    expect(roundSeconds('QUIZ', 4)).toBe(roundSeconds('QUIZ', 20));
  });

  it('gli atti sommano i loro otto round', () => {
    for (let act = 0; act < ACT_DECKS.length; act += 1) {
      const manual = ACT_DECKS[act].reduce((total, mode) => total + roundSeconds(mode, 10), 0);
      expect(actSeconds(act, 10)).toBe(manual);
    }
    expect(serataSeconds(10)).toBe(
      ACT_DECKS.reduce((total, _deck, act) => total + actSeconds(act, 10), 0),
    );
  });

  it('la tabella del documento combacia con il codice', () => {
    const doc = docText();

    for (const row of roundTimingRows()) {
      expect(doc, `riga mancante per ${row.mode}`).toContain(
        `| ${row.label} | ${formatDuration(row.seconds)} |`,
      );
    }

    for (let act = 0; act < ACT_DECKS.length; act += 1) {
      expect(doc, `atto ${act + 1} mancante`).toContain(
        `| ${act + 1} | ${formatDuration(actSeconds(act, 8))} | ${formatDuration(actSeconds(act, 20))} |`,
      );
    }

    for (const teams of TEAM_SIZES) {
      expect(doc, `serata con ${teams} squadre`).toContain(
        `| ${teams} | ${formatDuration(serataSeconds(teams))} |`,
      );
    }
  });

  it('in sala servono cinque atti e la Bomba due volte', () => {
    expect(ACT_DECKS).toHaveLength(5);
    expect(SCHEDULE).toHaveLength(40);
    expect(SCHEDULE.filter((mode) => mode === 'BOMBA')).toHaveLength(2);
    // Le etichette del documento non devono contenere codici interni.
    for (const label of Object.values(GAME_LABEL)) {
      expect(label).not.toMatch(/[A-Z]{3,}_/);
    }
  });
});

/**
 * PP-01: una sola fonte dei tempi. `game-timings.ts` dichiara durata del
 * round e della manche di tutti e 13 i giochi; il JSON del backend nasce da
 * lì e questo test fallisce se le due copie divergono o se un gioco cambia
 * durata senza aggiornare la tabella.
 */
describe('NF-01: lettura prima del timer in ogni manche', () => {
  it('la lettura va da 2,5 a 5 s: 1,5 s più 0,06 s per carattere di domanda e risposte', () => {
    expect(quizReadingMs('', [])).toBe(GAME_TIMINGS.QUIZ.readingMinMs);
    // 40 caratteri: 1,5 s + 2,4 s = 3,9 s.
    expect(quizReadingMs('Q'.repeat(20), ['A'.repeat(10), 'B'.repeat(10)])).toBe(3900);
    // 50 caratteri: 1,5 s + 3 s = 4,5 s.
    expect(quizReadingMs('Q'.repeat(20), ['A'.repeat(30)])).toBe(4500);
    // Domanda lunga: il tetto è 5 s.
    expect(quizReadingMs('Q'.repeat(100), ['A'.repeat(20)])).toBe(GAME_TIMINGS.QUIZ.readingMaxMs);
  });

  it('la configurazione dichiara tutte le costanti della lettura', () => {
    expect(GAME_TIMINGS.QUIZ.readingBaseMs).toBe(1500);
    expect(GAME_TIMINGS.QUIZ.readingPerCharMs).toBe(60);
    expect(GAME_TIMINGS.QUIZ.readingMinMs).toBe(2500);
    expect(GAME_TIMINGS.QUIZ.readingMaxMs).toBe(5000);
    expect(GAME_DEADLINES.QUIZ.readingMinMs).toBe(GAME_TIMINGS.QUIZ.readingMinMs);
    expect(GAME_DEADLINES.QUIZ.readingMaxMs).toBe(GAME_TIMINGS.QUIZ.readingMaxMs);
    expect(GAME_DEADLINES.QUIZ.readingBaseMs).toBe(GAME_TIMINGS.QUIZ.readingBaseMs);
    expect(GAME_DEADLINES.QUIZ.readingPerCharMs).toBe(GAME_TIMINGS.QUIZ.readingPerCharMs);
  });
});

describe('PP-01: tempi condivisi fra TV, telefoni e server', () => {
  const BACKEND_JSON = '../backend/src/main/resources/game-timings.json';

  it('ogni gioco dichiara la durata vera del round e della manche', () => {
    for (const mode of Object.keys(GAME_LABEL) as Array<keyof typeof GAME_LABEL>) {
      const row = (GAME_DEADLINES as Record<string, { roundSeconds: number; mancheSeconds: number }>)[mode];
      expect(row, `tempi mancanti per ${mode}`).toBeTruthy();
      expect(row.roundSeconds, `durata round di ${mode}`).toBe(roundSeconds(mode, 8));
      expect(row.mancheSeconds, `durata manche di ${mode}`).toBeGreaterThan(0);
    }
  });

  it('la Bomba segue la formula lettura + turni per squadra', () => {
    for (const teams of [2, 4, 8, 20]) {
      expect(GAME_DEADLINES.BOMBA.readingSeconds + teams * GAME_DEADLINES.BOMBA.turnSeconds)
        .toBe(roundSeconds('BOMBA', teams));
    }
    expect(GAME_DEADLINES.BOMBA.roundSeconds).toBe(roundSeconds('BOMBA', 8));
    expect(GAME_DEADLINES.BOMBA.maxTeams).toBeGreaterThanOrEqual(20);
  });

  it('il JSON del backend nasce dalla stessa fonte e ha la tolleranza dichiarata', () => {
    const json = JSON.parse(readFileSync(BACKEND_JSON, 'utf8'));
    expect(json.toleranceSeconds).toBe(ROUND_TOLERANCE_SECONDS);
    expect(Object.keys(json.rounds).sort()).toEqual(Object.keys(GAME_LABEL).sort());
    for (const mode of Object.keys(GAME_LABEL)) {
      expect(json.rounds[mode], `voce server di ${mode}`).toEqual(
        (GAME_DEADLINES as Record<string, unknown>)[mode],
      );
    }
  });
});
