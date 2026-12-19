import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { KaraokeManche, KaraokeService } from '../../bonus/karaoke/karaoke.service';

const MAX_OFFSET_MS = 5000;

/**
 * Strumento di sviluppo per tarare il Karaoke: anteprima del brano con testo
 * che scorre, pulsanti ±100 ms che salvano `syncOffsetMs` nel file della banca
 * e approvazione esplicita di `syncVerified`. La scheda compare solo col dev
 * server (`isDevMode`), mai nel pacchetto di produzione.
 */
@Component({
  selector: 'app-karaoke-sync-panel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './karaoke-sync-panel.component.html',
  styleUrl: './karaoke-sync-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KaraokeSyncPanelComponent implements OnInit {
  private karaoke = inject(KaraokeService);

  @ViewChild('lyricsBox') private lyricsBox?: ElementRef<HTMLElement>;

  readonly songs = signal<KaraokeManche[]>([]);
  readonly selectedTitle = signal('');
  readonly offset = signal(0);
  readonly previewTimeMs = signal(0);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  readonly readySongs = computed(() =>
    this.songs().filter((song) => Array.isArray(song?.righe) && song.righe.length > 0),
  );
  readonly selected = computed(() => {
    const title = this.selectedTitle();
    return this.songs().find((song) => song.titolo === title) ?? null;
  });
  readonly activeIndex = computed(() => {
    const song = this.selected();
    if (!song) return -1;
    const time = this.previewTimeMs();
    const offset = this.offset();
    let active = -1;
    for (let index = 0; index < song.righe.length; index++) {
      const start = Math.max(0, song.righe[index].inizioMs + offset);
      if (start <= time + 120) active = index;
      else break;
    }
    return active;
  });

  ngOnInit(): void {
    this.reload();
  }

  reload(): void {
    this.error.set(null);
    this.karaoke.getBanca().subscribe({
      next: (songs) => {
        this.songs.set(Array.isArray(songs) ? songs : []);
        const current = this.selectedTitle();
        if (current && !this.songs().some((song) => song.titolo === current)) {
          this.selectedTitle.set('');
        }
        if (!this.selectedTitle() && this.readySongs().length) {
          this.selectTitle(this.readySongs()[0].titolo);
        }
      },
      error: () => this.error.set('Banca Karaoke non raggiungibile: controlla la sessione di regia.'),
    });
  }

  selectSong(event: Event): void {
    this.selectTitle((event.target as HTMLSelectElement).value);
  }

  private selectTitle(title: string): void {
    this.selectedTitle.set(title);
    const song = this.songs().find((row) => row.titolo === title);
    this.offset.set(Number(song?.syncOffsetMs ?? 0));
    this.previewTimeMs.set(0);
    this.notice.set(null);
    this.error.set(null);
  }

  /** Ogni tocco sposta di 100 ms (positivo = testo più tardi) e salva subito. */
  shift(deltaMs: number): void {
    const song = this.selected();
    if (!song || this.saving()) return;
    const next = Math.max(-MAX_OFFSET_MS, Math.min(MAX_OFFSET_MS, this.offset() + deltaMs));
    this.offset.set(next);
    this.persist(next, undefined);
  }

  toggleVerified(): void {
    const song = this.selected();
    if (!song || this.saving()) return;
    this.persist(this.offset(), !song.syncVerified);
  }

  onTime(event: Event): void {
    const audio = event.target as HTMLAudioElement | null;
    this.previewTimeMs.set(Math.round((audio?.currentTime ?? 0) * 1000));
    this.scrollActiveLine(this.activeIndex());
  }

  formatMs(ms: number): string {
    const safe = Math.max(0, Math.round(ms));
    return `${(safe / 1000).toFixed(2)} s`;
  }

  private persist(offsetMs: number, syncVerified: boolean | undefined): void {
    const song = this.selected();
    if (!song) return;
    this.saving.set(true);
    this.notice.set(null);
    this.error.set(null);
    this.karaoke.saveSync(song.titolo, offsetMs, syncVerified).subscribe({
      next: (saved) => {
        this.saving.set(false);
        if (!saved) {
          this.offset.set(Number(this.selected()?.syncOffsetMs ?? 0));
          this.error.set('Salvataggio non riuscito: banca non scrivibile o backend offline.');
          return;
        }
        this.songs.update((list) => list.map((row) => (row.titolo === saved.titolo
          ? { ...row, syncOffsetMs: saved.syncOffsetMs, syncVerified: saved.syncVerified }
          : row)));
        this.offset.set(saved.syncOffsetMs);
        const sign = saved.syncOffsetMs > 0 ? '+' : '';
        this.notice.set(
          `${saved.titolo}: ${sign}${saved.syncOffsetMs} ms · ${saved.syncVerified ? 'sync verificata' : 'da ascoltare a mano'}`,
        );
      },
      error: () => {
        this.saving.set(false);
        this.offset.set(Number(this.selected()?.syncOffsetMs ?? 0));
        this.error.set('Salvataggio non riuscito: controlla la sessione di regia.');
      },
    });
  }

  private scrollActiveLine(index: number): void {
    if (index < 0) return;
    const box = this.lyricsBox?.nativeElement;
    const line = box?.querySelector<HTMLElement>(`[data-line-index="${index}"]`);
    if (line && typeof line.scrollIntoView === 'function') {
      line.scrollIntoView({ block: 'nearest' });
    }
  }
}
