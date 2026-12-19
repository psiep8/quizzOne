import { TestBed } from '@angular/core/testing';
import { SpeedRush } from './speed-rush.component';

describe('SpeedRush — NF-03', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SpeedRush] }).compileComponents();
  });

  it('mostra il conto alla rovescia del primo arrivo con etichetta dedicata', () => {
    const fixture = TestBed.createComponent(SpeedRush);
    fixture.componentRef.setInput('timer', 20);
    fixture.componentRef.setInput('displayData', {
      question: 'Speed Rush!',
      started: true,
      countdownActive: true,
      lanes: [],
      results: [],
      revealed: false,
    });
    fixture.detectChanges();

    const text = String(fixture.nativeElement.textContent);
    expect(text).toContain('20s');
    expect(text).toContain('ULTIMI SECONDI');
  });

  it('nel riepilogo mostra il rango condiviso al posto dell’indice di riga', () => {
    const fixture = TestBed.createComponent(SpeedRush);
    fixture.componentRef.setInput('timer', 0);
    fixture.componentRef.setInput('displayData', {
      question: 'Speed Rush!',
      started: true,
      revealed: true,
      lanes: [],
      results: [
        { playerName: 'Anna', rank: 1, points: 200, progress: 50, finished: false },
        { playerName: 'Bruno', rank: 1, points: 200, progress: 50, finished: false },
      ],
    });
    fixture.detectChanges();

    const positions = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.sr-summary-pos'),
    ).map((node) => node.textContent?.trim());
    expect(positions).toEqual(['1', '1']);
  });
});
