import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { gameIdFromCode } from '../../shared/game-code';

/**
 * Ingresso corto `/p/ABCD`: decodifica il codice e porta il telefono alla
 * pagina di gioco della partita giusta.
 *
 * <p>Il QR della TV usa questo link perché resta corto e leggibile da lontano.
 * Un codice non valido non apre una partita a caso: porta a `/play` senza ID,
 * dove la squadra può entrare a mano.</p>
 */
@Component({
  selector: 'app-join-short',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
export class JoinShortComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  constructor() {
    const code = this.route.snapshot.paramMap.get('code');
    const gameId = gameIdFromCode(code);
    void this.router.navigate(['/play'], {
      queryParams: gameId ? { game: gameId } : {},
      replaceUrl: true,
    });
  }
}
