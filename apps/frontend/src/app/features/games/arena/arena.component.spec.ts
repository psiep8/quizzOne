import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ArenaComponent } from './arena.component';
import type { ArenaDisplayData } from './arena.mode';

describe('ArenaComponent — punteggio finale (N-48)', () => {
  function mount(teams: ArenaDisplayData['teams']): HTMLElement {
    TestBed.configureTestingModule({
      imports: [ArenaComponent],
      providers: [provideNoopAnimations()],
    });
    const fixture = TestBed.createComponent(ArenaComponent);
    fixture.componentInstance.displayData = {
      teams,
      circleRadius: 14,
      eliminatedPlayers: teams.filter((team) => team.eliminated).map((team) => team.playerName),
      gameEnded: true,
      winners: [teams[0]?.playerName].filter(Boolean) as string[],
    };
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  for (const size of [4, 8, 10, 14, 20]) {
    it(`mostra tutte le ${size} squadre con il punteggio finale, non solo il podio`, () => {
      const teams = Array.from({ length: size }, (_, index) => ({
        playerName: `Squadra ${index + 1}`,
        distance: 10 + index,
        eliminated: index > 0,
        score: index === 0 ? 90 : 80 - index * 10,
        position: index + 1,
      }));
      const element = mount(teams);
      const rows = element.querySelectorAll('.arena-score-row');

      expect(element.querySelector('.arena-ended-overlay h2')?.textContent).toContain('PUNTEGGIO FINALE');
      expect(rows).toHaveLength(size);
      expect(rows[0].textContent).toContain('+90');
      expect(rows[size - 1].textContent).toContain(`${80 - (size - 1) * 10}`.replace('-', '−'));
    });
  }
});
