import { Type } from '@angular/core';
import { DEMO_ORDER } from '../demo-scripts';
import { DemoPhoneComponent } from './demo-phone.component';
import { DemoWatchComponent } from './demo-watch.component';

/**
 * La registry delle scene di demo: una voce, due componenti.
 *
 * `watch` disegna la scena del gioco in TV, `phone` la schermata del telefono
 * con la cornice da 390 px. Le battute e le cifre stanno nel copione, non qui:
 * la registry dice solo *con cosa* si disegna una voce.
 */
export interface DemoStage {
  watch: Type<unknown>;
  phone: Type<unknown>;
}

export const DEMO_STAGES: Readonly<Record<string, DemoStage>> = Object.fromEntries(
  DEMO_ORDER.map((key) => [key, { watch: DemoWatchComponent, phone: DemoPhoneComponent }]),
);

export function demoStageFor(key: string | null | undefined): DemoStage | null {
  if (!key) return null;
  return DEMO_STAGES[key] ?? null;
}
