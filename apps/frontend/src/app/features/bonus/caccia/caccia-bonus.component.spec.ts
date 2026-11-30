import { TestBed } from '@angular/core/testing';

import { LeaderboardService } from '../../../core/services/leaderboard.service';
import { WebSocketService } from '../../../core/websocket/web-socket.service';
import { WsAction } from '../../../shared/enums/ws-action';
import { BONUS_CACCIA_COIN_POINTS } from '../../../shared/models/scoring-rules';
import { FakeWebSocketService } from '../../../shared/testing/test-doubles';
import { CacciaBonus } from './caccia-bonus.component';

const GRID = ['RRRR', 'RRRR', 'RRRR', 'RRRR'];

/** Immagine finta: appena le si dà un `src` è "caricata". */
class FakeImage {
  onload: (() => void) | null = null;
  onerror: ((error: Error) => void) | null = null;
  set src(_value: string) {
    setTimeout(() => this.onload?.(), 0);
  }
}

describe('CacciaBonus — monete e pausa', () => {
  let points: Array<{ name: string; points: number }>;
  let ws: FakeWebSocketService;

  beforeEach(async () => {
    points = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ json: async () => ({ grid: GRID, start: { cell: [1, 1] } }) })),
    );
    vi.stubGlobal('Image', FakeImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null as never);

    await TestBed.configureTestingModule({
      imports: [CacciaBonus],
      providers: [
        { provide: WebSocketService, useClass: FakeWebSocketService },
        {
          provide: LeaderboardService,
          useValue: {
            addPoints: (name: string, amount: number) => points.push({ name, points: amount }),
          },
        },
      ],
    }).compileComponents();

    ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function mount(paused: boolean, seconds = 90, players = ['Anna', 'Luca']) {
    const fixture = TestBed.createComponent(CacciaBonus);
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', players);
    fixture.componentRef.setInput('paused', paused);
    fixture.componentRef.setInput('seconds', seconds);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 0));
    return fixture;
  }

  function take(
    fixture: ReturnType<typeof TestBed.createComponent<CacciaBonus>>,
    player: string,
    coin: readonly [number, number],
  ): void {
    ws.status$.next({
      action: WsAction.CACCIA_ACTION,
      playerName: player,
      cell: [coin[0], coin[1]],
      type: 'COIN',
    });
    fixture.detectChanges();
  }

  function collect(fixture: ReturnType<typeof TestBed.createComponent<CacciaBonus>>): void {
    take(fixture, 'Anna', fixture.componentInstance.coins()[0]);
  }

  function rows(fixture: ReturnType<typeof TestBed.createComponent<CacciaBonus>>): string[][] {
    return Array.from(
      fixture.nativeElement.querySelectorAll('.cb-table tbody tr') as NodeListOf<HTMLElement>,
    ).map((row) => Array.from(row.children).map((cell) => cell.textContent?.trim() ?? ''));
  }

  it('con il gioco in pausa il telefono non incassa le monete', async () => {
    const fixture = await mount(true);
    const before = fixture.componentInstance.coins().length;
    expect(before).toBeGreaterThan(0);

    collect(fixture);

    expect(points).toEqual([]);
    expect(fixture.componentInstance.coins()).toHaveLength(before);
    fixture.destroy();
  });

  it('appena riprende la stessa moneta vale i punti della regola', async () => {
    const fixture = await mount(false);
    const before = fixture.componentInstance.coins();

    collect(fixture);

    expect(points).toEqual([{ name: 'Anna', points: BONUS_CACCIA_COIN_POINTS }]);
    expect(fixture.componentInstance.coins()).toHaveLength(before.length - 1);
    fixture.destroy();
  });

  it('a fine caccia mostra il tabellone con monete e punti per squadra', async () => {
    const fixture = await mount(false, 1, ['Anna', 'Bruno', 'Carla', 'Dario']);
    const [first, second, third] = fixture.componentInstance.coins();
    expect(fixture.componentInstance.coins()).toHaveLength(3);

    take(fixture, 'Anna', first);
    take(fixture, 'Anna', second);
    take(fixture, 'Bruno', third);

    await new Promise((resolve) => setTimeout(resolve, 1200));
    fixture.detectChanges();

    expect(fixture.componentInstance.phase()).toBe('FINALE');
    expect(
      fixture.nativeElement.querySelector('.cb-final-title')?.textContent?.trim(),
    ).toBe('CACCIA CHIUSA');
    // A caccia finita la mappa non è più "in attesa del via".
    expect(fixture.nativeElement.querySelector('.th-wait')).toBeNull();
    expect(rows(fixture)).toEqual([
      ['Anna', '2', `+${BONUS_CACCIA_COIN_POINTS * 2}`],
      ['Bruno', '1', `+${BONUS_CACCIA_COIN_POINTS}`],
      ['Carla', '0', '+0'],
      ['Dario', '0', '+0'],
    ]);
    fixture.destroy();
  });

  it('il tabellone compare solo nel finale', async () => {
    const fixture = await mount(false);

    expect(fixture.nativeElement.querySelector('.cb-final')).toBeNull();
    fixture.destroy();
  });

  it('in pausa il timer non scende e la partita non finisce', async () => {
    const fixture = await mount(true);
    const start = fixture.componentInstance.secondsLeft();
    await new Promise((resolve) => setTimeout(resolve, 1100));

    expect(fixture.componentInstance.secondsLeft()).toBe(start);
    expect(fixture.componentInstance.phase()).toBe('PLAY');
    fixture.destroy();
  });
});
