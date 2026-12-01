import {
  TIME_BUZZER_PAGE_SIZE,
  timeBuzzerRevealPages,
  timeBuzzerRevealRows,
} from './time-buzzer-reveal';

const row = (playerName: string, error: number, missed = false) => ({
  playerName,
  ms: error,
  error,
  missed,
});

describe('Time Buzzer — N-28 riepilogo di manche', () => {
  it('ordina dal peggiore al migliore: chi non ha premuto apre la pagina', () => {
    const rows = timeBuzzerRevealRows([
      row('Anna', 10),
      row('Bruno', 900),
      row('Carla', 200),
      row('Dino', Number.MAX_SAFE_INTEGER, true),
    ]);

    expect(rows.map((entry) => entry.playerName)).toEqual(['Dino', 'Bruno', 'Carla', 'Anna']);
  });

  it('fino a dieci squadre resta una pagina sola', () => {
    const rows = Array.from({ length: 10 }, (_, index) => row(`Squadra ${index + 1}`, index));

    expect(timeBuzzerRevealPages(rows)).toHaveLength(1);
    expect(timeBuzzerRevealPages(rows)[0]).toHaveLength(10);
  });

  it('con venti squadre fa tre pagine da sette e l ultima chiude sul migliore', () => {
    const rows = Array.from({ length: 20 }, (_, index) => row(`Squadra ${index + 1}`, index));
    const pages = timeBuzzerRevealPages(rows);

    expect(pages).toHaveLength(3);
    expect(pages.map((page) => page.length)).toEqual([7, 7, 6]);
    expect(pages[0][0].playerName).toBe('Squadra 20');
    expect(pages.flat()).toHaveLength(20);
    expect(pages.at(-1)!.at(-1)!.playerName).toBe('Squadra 1');
    expect(TIME_BUZZER_PAGE_SIZE).toBe(7);
  });
});