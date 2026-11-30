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

  async function mount(paused: boolean) {
    const fixture = TestBed.createComponent(CacciaBonus);
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna', 'Luca']);
    fixture.componentRef.setInput('paused', paused);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 0));
    return fixture;
  }

  function collect(fixture: ReturnType<typeof TestBed.createComponent<CacciaBonus>>): void {
    const coin = fixture.componentInstance.coins()[0];
    ws.status$.next({
      action: WsAction.CACCIA_ACTION,
      playerName: 'Anna',
      cell: [coin[0], coin[1]],
      type: 'COIN',
    });
    fixture.detectChanges();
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

  it('in pausa il timer non scende e la partita non finisce', async () => {
    const fixture = await mount(true);
    const start = fixture.componentInstance.secondsLeft();
    await new Promise((resolve) => setTimeout(resolve, 1100));

    expect(fixture.componentInstance.secondsLeft()).toBe(start);
    expect(fixture.componentInstance.phase()).toBe('PLAY');
    fixture.destroy();
  });
});
