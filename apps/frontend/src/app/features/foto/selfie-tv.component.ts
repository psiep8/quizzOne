import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PhotoService, TeamPhoto } from '../../core/services/photo.service';

/**
 * N-52 — «SELFIE TIME» in TV.
 *
 * Si apre dalla regia in una finestra a parte: le foto arrivano dal telefono e
 * compaiono qui da sole, senza ricaricare. È una pagina separata dalla partita,
 * quindi non tocca il canale WebSocket né lo stato dei round.
 */
@Component({
  selector: 'app-selfie-tv',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="wall">
      <header class="head">
        <div class="brand">quizzOne</div>
        <h1>SELFIE TIME</h1>
        <div class="count">{{ photos().length }} {{ photos().length === 1 ? 'TAVOLO' : 'TAVOLI' }}</div>
      </header>

      @if (!photos().length) {
        <div class="empty">
          <span class="empty-icon">📷</span>
          <b>ANCORA NESSUNA FOTO</b>
          <p>Dal telefono: apri <i>/selfie</i>, scatta e invia. La foto appare qui da sola.</p>
        </div>
      } @else {
        <section class="grid" [class.solo]="photos().length === 1">
          @for (photo of photos(); track photo.team) {
            <figure class="card">
              <img [src]="photo.url" [alt]="'Selfie di ' + name(photo.team)" />
              <figcaption>
                <span class="pos">{{ $index + 1 }}</span>
                <b>{{ name(photo.team) }}</b>
              </figcaption>
            </figure>
          }
        </section>
      }

      <footer class="foot">
        <span>La regia può cancellare ogni foto.</span>
        <span class="live">● SI AGGIORNA DA SOLA</span>
      </footer>
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100dvh; background: var(--bg-0); color: var(--ink); }
    .wall { min-height: 100dvh; padding: 28px 36px 20px; display: flex; flex-direction: column; gap: 18px; }
    .head { display: flex; align-items: flex-end; gap: 18px; border-bottom: 4px solid var(--ink); padding-bottom: 12px; }
    .brand { font: 800 14px/1 var(--font-mono, monospace); letter-spacing: .24em; text-transform: uppercase; opacity: .7; }
    h1 { margin: 0; font-size: clamp(40px, 5.4vw, 84px); line-height: .85; letter-spacing: -.03em; }
    .count { margin-left: auto; font: 800 18px/1 var(--font-mono, monospace); letter-spacing: .1em; }
    .empty { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; border: 4px dashed var(--stroke); text-align: center; padding: 40px; }
    .empty-icon { font-size: 64px; }
    .empty b { font-size: clamp(22px, 2.4vw, 34px); letter-spacing: .04em; }
    .empty p { margin: 0; max-width: 46ch; color: var(--ink-dim); font-size: clamp(15px, 1.3vw, 20px); }
    .grid { flex: 1; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; align-content: start; }
    .grid.solo { grid-template-columns: minmax(0, 720px); justify-content: center; }
    .card { margin: 0; border: 4px solid var(--ink); background: var(--paper-2); box-shadow: 8px 8px 0 rgba(0,0,0,.85); animation: pop .35s ease-out both; display: flex; flex-direction: column; }
    .card img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; }
    .card figcaption { display: flex; align-items: center; gap: 10px; padding: 10px 12px; background: var(--paper); color: #1a1410; font-size: clamp(15px, 1.2vw, 20px); }
    .pos { display: grid; place-items: center; width: 30px; height: 30px; border: 2px solid #1a1410; font-weight: 900; }
    .card b { text-transform: uppercase; letter-spacing: .02em; line-height: 1; }
    .foot { display: flex; justify-content: space-between; font: 700 12px/1 var(--font-mono, monospace); letter-spacing: .12em; text-transform: uppercase; color: var(--ink-dim); }
    .live { color: var(--accent-lime, #c6ff4f); }
    @keyframes pop { from { opacity: 0; transform: translateY(10px) scale(.98); } to { opacity: 1; transform: none; } }
    @media (max-width: 900px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `],
})
export class SelfieTv implements OnInit, OnDestroy {
  private readonly photoApi = inject(PhotoService);

  readonly photos = signal<TeamPhoto[]>([]);
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly gameId = Number(new URLSearchParams(location.search).get('gioco') || localStorage.getItem('activeGameId')) || 1;

  ngOnInit(): void {
    this.refresh();
    this.timer = setInterval(() => this.refresh(), 2500);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  name(slug: string): string {
    return String(slug ?? '')
      .split('-')
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  private refresh(): void {
    this.photoApi.list(this.gameId).subscribe({
      next: (photos) => {
        // Solo foto nuove o rimosse cambiano il signal: niente flicker.
        const before = this.photos();
        if (photos.length !== before.length || photos.some((photo, index) => photo.team !== before[index]?.team)) {
          this.photos.set(photos);
        }
      },
      error: () => undefined,
    });
  }
}
