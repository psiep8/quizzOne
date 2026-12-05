import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DemoStageComponent } from './demo-stage.component';
import { DEMO_SCRIPTS } from './demo-scripts';

/**
 * Una demo da sola, senza partita: `/demo/QUIZ`, `/demo/BONUS_CACCIA`.
 *
 * Serve alla regia per provare tutte le voci e alle prove Playwright per
 * fotografare ogni battuta a 1280×720. `?beat=2` apre direttamente la terza
 * battuta (indice 0-based); `?regia=1` mostra SALTA e il copione.
 */
@Component({
  selector: 'app-demo-page',
  standalone: true,
  imports: [DemoStageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-demo-stage [key]="key" [regia]="regia" [startBeat]="startBeat" (closed)="close()" />
  `,
  styles: [`:host { display: block; height: 100vh; background: var(--bg-0); }`],
})
export class DemoPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly key = this.fromRoute();
  readonly regia = this.route.snapshot.queryParamMap.get('regia') === '1';
  readonly startBeat = Math.max(0, Number(this.route.snapshot.queryParamMap.get('beat')) || 0);

  private fromRoute(): string {
    const key = (this.route.snapshot.paramMap.get('key') ?? 'INTRO').toUpperCase();
    return DEMO_SCRIPTS[key] ? key : 'INTRO';
  }

  close(): void {
    void this.router.navigateByUrl('/tv');
  }
}
