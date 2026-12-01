import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { TimeBuzzer } from './time-buzzer.component';

const results = Array.from({ length: 20 }, (_, index) => ({
  playerName: `Squadra ${String(index + 1).padStart(2, '0')}`,
  ms: 5000 + index * 100,
  error: 1000 - index * 40,
  eliminated: false,
}));

describe('TimeBuzzer (TV) — N-28 riepilogo di manche', () => {
  let fixture: ComponentFixture<TimeBuzzer>;

  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({ imports: [TimeBuzzer] }).compileComponents();
    fixture = TestBed.createComponent(TimeBuzzer);
    fixture.componentRef.setInput('displayData', {
      manche: 1,
      total: 3,
      phase: 'reveal',
      targetMs: 12000,
      reveal: { target: 12000, results },
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  it('apre dal peggiore e porta a pagine da sette fino al migliore', () => {
    const component = fixture.componentInstance;
    const element = fixture.nativeElement as HTMLElement;

    expect(component.revealPages()).toHaveLength(3);
    expect(component.pageRows()[0].playerName).toBe('Squadra 01');
    expect(element.querySelectorAll('.tb-row')).toHaveLength(7);
    expect(element.querySelector('.tb-pager')?.textContent).toContain('1 / 3');

    vi.advanceTimersByTime(3000);
    fixture.detectChanges();
    expect(component.revealPage()).toBe(1);
    expect(component.pageRows()[0].playerName).toBe('Squadra 08');
    expect(element.querySelector('.tb-pager')?.textContent).toContain('2 / 3');

    vi.advanceTimersByTime(3000);
    fixture.detectChanges();
    expect(component.revealPage()).toBe(2);
    expect(component.pageRows().at(-1)?.playerName).toBe('Squadra 20');
    expect(element.querySelector('.tb-pager')?.textContent).toContain('IL MIGLIORE');

    // L'ultima pagina resta ferma: il nome migliore non deve sparire.
    vi.advanceTimersByTime(6000);
    fixture.detectChanges();
    expect(component.revealPage()).toBe(2);
  });

  it('una nuova manche riparte dalla prima pagina', () => {
    const component = fixture.componentInstance;

    vi.advanceTimersByTime(3000);
    expect(component.revealPage()).toBe(1);

    fixture.componentRef.setInput('displayData', {
      manche: 2,
      total: 3,
      phase: 'reveal',
      targetMs: 9000,
      reveal: { target: 9000, results },
    });
    fixture.detectChanges();

    expect(component.revealPage()).toBe(0);
    expect(component.pageRows()[0].playerName).toBe('Squadra 01');
  });
});