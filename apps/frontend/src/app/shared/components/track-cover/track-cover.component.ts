import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnChanges,
  SimpleChanges,
  signal,
} from '@angular/core';

import { coverLetter, trackCoverUrl } from '../../models/track-media';

/**
 * PP-06: copertina del brano con fallback unico per Musica, Azzardo e Karaoke.
 *
 * Se l'immagine manca o non si carica mostra sempre lo stesso riquadro di
 * carta e inchiostro: etichetta CANZONI, iniziale del titolo, barre e didascalia.
 */
@Component({
  selector: 'app-track-cover',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="track-cover" [class.round]="round">
      @if (url && failedUrl() !== url) {
        <img
          class="track-cover-img"
          [class.cover-blur]="blurPx > 0"
          [src]="url"
          [alt]="alt"
          decoding="async"
          [style.filter]="filterStyle"
          (error)="onError()">
      } @else {
        <div class="track-cover-fallback az-cover-fallback" role="img"
          [attr.aria-label]="'Copertina non disponibile: ' + (title || artist || 'brano')">
          <span class="track-cover-tag">CANZONI</span>
          <span class="track-cover-letter" aria-hidden="true">{{ letter }}</span>
          <span class="track-cover-bars" aria-hidden="true">
            <span></span><span></span><span></span><span></span><span></span>
          </span>
          <span class="track-cover-caption">{{ title || 'Brano senza copertina' }}</span>
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; width: 100%; height: 100%; }
    .track-cover { position: relative; display: flex; width: 100%; height: 100%; overflow: hidden; background: var(--paper); }
    .track-cover.round { border-radius: 50%; }
    .track-cover-img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center top; }
    .track-cover.round .track-cover-img { border-radius: 50%; }
    /* N-10b: la copertina sfocata si rasterizza a un quarto e si ingrandisce. */
    .track-cover-img.cover-blur { position: absolute; top: 0; left: 0; width: 25%; height: 25%; transform: scale(4); transform-origin: top left; will-change: filter; }
    .track-cover-fallback { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: clamp(3px, .6vh, 6px); width: 100%; height: 100%; padding: 10%; box-sizing: border-box; background: var(--cobalt); color: var(--acid); text-transform: none; line-height: .9; }
    .track-cover.round .track-cover-fallback { border-radius: 50%; padding: 18%; gap: clamp(2px, .4vh, 4px); }
    .track-cover-fallback::before { content: ''; position: absolute; inset: 7%; border: 2px solid var(--acid); pointer-events: none; }
    .track-cover.round .track-cover-fallback::before { inset: 12%; border-radius: 50%; }
    .track-cover-tag { padding: 2px 6px; background: var(--acid); color: var(--coal); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: clamp(.48rem, .66vw, .62rem); font-weight: 800; letter-spacing: .14em; }
    .track-cover-letter { font-family: var(--font-display); font-size: clamp(3rem, 9vh, 6.2rem); color: var(--acid); text-transform: uppercase; }
    .track-cover.round .track-cover-letter { font-size: clamp(1.2rem, 3.4vh, 2.4rem); }
    .track-cover-bars { display: flex; align-items: flex-end; gap: 4px; height: clamp(16px, 4vh, 28px); }
    .track-cover-bars span { width: clamp(4px, .6vw, 7px); background: var(--acid); border: 2px solid var(--coal); }
    .track-cover-bars span:nth-child(1) { height: 45%; }
    .track-cover-bars span:nth-child(2) { height: 85%; }
    .track-cover-bars span:nth-child(3) { height: 60%; }
    .track-cover-bars span:nth-child(4) { height: 100%; }
    .track-cover-bars span:nth-child(5) { height: 70%; }
    .track-cover.round .track-cover-bars { display: none; }
    .track-cover-caption { max-width: 94%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--paper-hi); font-family: var(--font-mono); font-size: clamp(.5rem, .7vw, .64rem); font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
    .track-cover.round .track-cover-caption { display: none; }
    .track-cover.round .track-cover-tag { padding: 1px 4px; font-size: clamp(.4rem, .5vw, .5rem); }
  `],
})
export class TrackCoverComponent implements OnChanges {
  @Input() title = '';
  @Input() artist = '';
  @Input() coverUrl = '';
  @Input() alt = 'Copertina del brano';
  @Input() round = false;
  @Input() blurPx = 0;

  readonly failedUrl = signal<string | null>(null);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['coverUrl']) {
      const next = this.url;
      if (this.failedUrl() !== next) this.failedUrl.set(null);
    }
  }

  get url(): string {
    return trackCoverUrl({ albumCover: this.coverUrl });
  }

  get letter(): string {
    return coverLetter({ title: this.title, artist: this.artist });
  }

  get filterStyle(): string | null {
    if (!(this.blurPx > 0)) return null;
    return `blur(${this.blurPx / 4}px)`;
  }

  onError(): void {
    this.failedUrl.set(this.url);
  }
}
