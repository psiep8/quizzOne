import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * La porta d'ingresso del sito pubblico: tre pulsanti, nient'altro.
 *
 * <p>Chi arriva qui sa già cosa deve fare. Ogni pulsante porta al suo ruolo:
 * regia, schermo TV, telefono. Niente account, niente dashboard: per ora il
 * sito serve solo a portare le persone dentro il gioco giusto.</p>
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {}
