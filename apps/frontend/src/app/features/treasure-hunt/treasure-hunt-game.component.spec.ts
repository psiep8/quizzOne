import { TestBed } from '@angular/core/testing';

import { BONUS_CACCIA_COIN_POINTS } from '../../shared/models/scoring-rules';
import { TreasureHuntGame } from './treasure-hunt-game.component';

const GRID = Array.from({ length: 8 }, () => 'RRRRRRRR');

/** Immagine finta: appena le si dà un `src` è "caricata". */
class FakeImage {
  onload: (() => void) | null = null;
  onerror: ((error: Error) => void) | null = null;
  set src(_value: string) {
    setTimeout(() => this.onload?.(), 0);
  }
}

describe('TreasureHuntGame — timbro della moneta', () => {
  beforeEach(async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ grid: GRID, start: { cell: [2, 2] } }),
      })),
    );
    vi.stubGlobal('Image', FakeImage);
    // Nel test non c'è canvas: le funzioni di disegno escono subito.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null as never);

    await TestBed.configureTestingModule({ imports: [TreasureHuntGame] }).compileComponents();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function mount(coins: readonly (readonly [number, number])[]) {
    const fixture = TestBed.createComponent(TreasureHuntGame);
    fixture.componentRef.setInput('mode', 'remote');
    fixture.componentRef.setInput('coins', coins);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 20));
    fixture.componentInstance.begin();
    fixture.detectChanges();
    return fixture;
  }

  function stepRight(): void {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight' }));
  }

  it('incassa la moneta sotto il personaggio e mostra i punti della regola', async () => {
    // Il personaggio parte in 2,2: una moneta TV in 1,1 copre le celle 2..3.
    const fixture = await mount([[1, 1]]);

    stepRight();
    fixture.detectChanges();

    const stamp = fixture.nativeElement.querySelector('.th-stamp') as HTMLElement | null;
    expect(stamp?.textContent?.trim()).toBe(`+${BONUS_CACCIA_COIN_POINTS}`);
    expect(fixture.componentInstance.collectedCount()).toBe(1);
    fixture.destroy();
  });

  it('il timbro sparisce da solo dopo un attimo', async () => {
    const fixture = await mount([[1, 1]]);
    stepRight();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.th-stamp')).not.toBeNull();

    await new Promise((resolve) => setTimeout(resolve, 1000));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.th-stamp')).toBeNull();
    fixture.destroy();
  });

  it('senza monete non compare nessun timbro', async () => {
    const fixture = await mount([]);

    stepRight();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.th-stamp')).toBeNull();
    expect(fixture.componentInstance.collectedCount()).toBe(0);
    fixture.destroy();
  });
});
