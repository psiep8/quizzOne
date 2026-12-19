import { ChangeDetectionStrategy, Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import {
  MediaAdminService,
  MediaCheckResult,
  MediaItem,
  MediaJobStatus,
} from '../../../core/services/media-admin.service';
import {
  anomaliesToCsv,
  buildCommandsText,
  downloadText,
  formatCheckedAt,
  missingToCsv,
  reasonLabel,
} from './media-admin-export';

/**
 * Scheda MEDIA della regia: riepilogo del controllo contenuti, verdetto per
 * la serata, elenco mancanti filtrabile, export e recupero dei file.
 * Il pulsante SCARICA MANCANTI appare solo se il backend può eseguire i lavori
 * (profili locale/kit con Node e ffmpeg): altrimenti resta COPIA COMANDI.
 */
@Component({
  selector: 'app-media-admin-panel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './media-admin-panel.component.html',
  styleUrl: './media-admin-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaAdminPanelComponent implements OnInit, OnDestroy {
  private media = inject(MediaAdminService);

  readonly result = signal<MediaCheckResult | null>(null);
  readonly jobs = signal<MediaJobStatus | null>(null);
  readonly deep = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly jobNotice = signal<string | null>(null);
  readonly filterCategory = signal('');
  readonly filterGame = signal('');
  readonly filterText = signal('');

  readonly reasonLabel = reasonLabel;
  readonly formatCheckedAt = formatCheckedAt;

  private checkTimer?: ReturnType<typeof setTimeout>;
  private jobTimer?: ReturnType<typeof setTimeout>;
  private pollingCheck = false;
  private queue: string[] = [];

  readonly missing = computed<MediaItem[]>(() => this.result()?.missing ?? []);
  readonly filteredMissing = computed<MediaItem[]>(() => {
    const category = this.filterCategory();
    const game = this.filterGame();
    const query = this.filterText().trim().toLowerCase();
    return this.missing().filter((item) => {
      if (category && item.category !== category) return false;
      if (game && item.game !== game) return false;
      if (!query) return true;
      return `${item.title} ${item.file} ${item.id}`.toLowerCase().includes(query);
    });
  });
  readonly categoryOptions = computed(() => {
    const seen = new Map<string, string>();
    for (const category of this.result()?.categories ?? []) {
      if (category.missing > 0) seen.set(category.id, category.label);
    }
    return [...seen.entries()].map(([id, label]) => ({ id, label }));
  });
  readonly gameOptions = computed(() => [...new Set(this.missing().map((item) => item.game))].sort());
  readonly running = computed(() => this.result()?.status === 'RUNNING' || this.pollingCheck);
  readonly jobActive = computed(() => {
    const job = this.jobs();
    return Boolean(job?.activeJob) || job?.state === 'RUNNING';
  });
  readonly downloadJobs = computed(() => {
    const jobStatus = this.jobs();
    if (!jobStatus?.available) return [];
    const allowed = new Set(jobStatus.jobs.map((job) => job.id));
    return [...new Set((this.result()?.commands ?? []).map((command) => command.id))]
      .filter((id) => allowed.has(id));
  });
  readonly canDownload = computed(() => this.downloadJobs().length > 0 && !this.jobActive());
  readonly jobLog = computed(() => (this.jobs()?.log ?? []).join('\n'));
  readonly summary = computed(() => this.result()?.summary ?? '');
  readonly stale = computed(() => this.result()?.stale === true);
  readonly anomalies = computed(() => this.result()?.categoryAnomalies ?? []);
  readonly simulation = computed(() => this.result()?.simulation ?? null);
  readonly http = computed(() => this.result()?.http ?? null);
  readonly playback = computed(() => this.result()?.playback ?? null);
  readonly progressLabel = computed(() => {
    const r = this.result();
    if (!r) return 'caricamento';
    const percent = r.progressPercent ?? 0;
    return `${r.progress || 'controllo in corso'} · ${percent}%`;
  });

  ngOnInit(): void {
    void this.loadCheck(this.deep(), false);
    this.media.jobs().subscribe({
      next: (status) => this.jobs.set(status),
      error: () => {
        // Senza stato dei lavori resta soltanto COPIA COMANDI.
        this.jobs.set(null);
      },
    });
  }

  toggleDeep(event: Event): void {
    this.deep.set((event.target as HTMLInputElement).checked);
  }

  async controllaOra(): Promise<void> {
    this.error.set(null);
    this.notice.set(null);
    await this.loadCheck(this.deep(), true);
  }

  private async loadCheck(deep: boolean, refresh: boolean): Promise<void> {
    if (this.pollingCheck && !refresh) return;
    try {
      if (refresh) this.pollingCheck = false;
      const result = await firstValueFrom(this.media.check(deep, refresh));
      this.result.set(result);
      this.error.set(null);
      if (result.status === 'RUNNING') this.scheduleCheckPoll(deep);
      else this.pollingCheck = false;
    } catch {
      this.pollingCheck = false;
      this.error.set('Controllo non disponibile: backend non raggiungibile o sessione di regia non valida.');
    }
  }

  private scheduleCheckPoll(deep: boolean): void {
    if (this.pollingCheck) return;
    this.pollingCheck = true;
    if (this.checkTimer) clearTimeout(this.checkTimer);
    this.checkTimer = setTimeout(async () => {
      this.checkTimer = undefined;
      if (!this.pollingCheck) return;
      try {
        const result = await firstValueFrom(this.media.check(deep, false));
        this.result.set(result);
        if (result.status === 'RUNNING') {
          this.pollingCheck = false;
          this.scheduleCheckPoll(deep);
        } else {
          this.pollingCheck = false;
        }
      } catch {
        this.pollingCheck = false;
        this.error.set('Controllo non disponibile: backend non raggiungibile o sessione di regia non valida.');
      }
    }, 600);
  }

  setFilterCategory(event: Event): void {
    this.filterCategory.set((event.target as HTMLSelectElement).value);
  }

  setFilterGame(event: Event): void {
    this.filterGame.set((event.target as HTMLSelectElement).value);
  }

  setFilterText(event: Event): void {
    this.filterText.set((event.target as HTMLInputElement).value);
  }

  resetFilters(): void {
    this.filterCategory.set('');
    this.filterGame.set('');
    this.filterText.set('');
  }

  exportCsv(): void {
    downloadText('media-mancanti.csv', missingToCsv(this.filteredMissing()), 'text/csv;charset=utf-8');
  }

  exportJson(): void {
    const result = this.result();
    if (!result) return;
    downloadText('media-controllo.json', JSON.stringify(result, null, 2), 'application/json');
  }

  exportAnomaliesCsv(): void {
    const anomalies = this.anomalies();
    if (!anomalies.length) return;
    downloadText('media-anomalie.csv', anomaliesToCsv(anomalies), 'text/csv;charset=utf-8');
  }

  async copyCommands(): Promise<void> {
    const result = this.result();
    if (!result) return;
    const text = buildCommandsText(result);
    try {
      await navigator.clipboard.writeText(text);
      this.notice.set('Comandi copiati negli appunti.');
    } catch {
      this.notice.set('Copia non riuscita: seleziona i comandi qui sotto e copiali a mano.');
    }
  }

  startDownload(): void {
    const jobStatus = this.jobs();
    if (!jobStatus?.available || this.jobActive() || this.downloadJobs().length === 0) return;
    this.queue = [...this.downloadJobs()];
    this.notice.set(null);
    this.jobNotice.set('Avvio dei lavori…');
    this.runNextJob();
  }

  private runNextJob(): void {
    const id = this.queue.shift();
    if (!id) {
      this.jobNotice.set('Lavori conclusi: nuovo controllo in corso.');
      void this.loadCheck(this.deep(), true);
      return;
    }
    this.media.startJob(id).subscribe({
      next: (status) => {
        this.jobs.set(status);
        this.scheduleJobPoll();
      },
      error: () => {
        this.queue = [];
        this.jobNotice.set('Avvio del lavoro non riuscito: controlla il log e riprova.');
      },
    });
  }

  cancelJob(): void {
    this.queue = [];
    this.media.cancelJob().subscribe({
      next: (status) => {
        this.jobs.set(status);
        this.jobNotice.set('Annullamento richiesto…');
        this.scheduleJobPoll();
      },
      error: () => this.jobNotice.set('Annullamento non riuscito.'),
    });
  }

  private scheduleJobPoll(): void {
    if (this.jobTimer) return;
    this.jobTimer = setTimeout(() => {
      this.jobTimer = undefined;
      this.media.jobs().subscribe({
        next: (status) => {
          this.jobs.set(status);
          this.afterJobStatus(status);
        },
        error: () => this.jobNotice.set('Stato del lavoro non disponibile.'),
      });
    }, 600);
  }

  private afterJobStatus(status: MediaJobStatus): void {
    if (status.activeJob || status.state === 'RUNNING') {
      this.scheduleJobPoll();
      return;
    }
    if (status.state === 'CANCELLED') {
      this.queue = [];
      this.jobNotice.set('Lavoro annullato.');
      void this.loadCheck(this.deep(), true);
      return;
    }
    if (status.state === 'ERROR') {
      this.queue = [];
      this.jobNotice.set('Lavoro terminato con errore: leggi il log.');
      void this.loadCheck(this.deep(), true);
      return;
    }
    this.runNextJob();
  }

  ngOnDestroy(): void {
    if (this.checkTimer) clearTimeout(this.checkTimer);
    if (this.jobTimer) clearTimeout(this.jobTimer);
  }
}
