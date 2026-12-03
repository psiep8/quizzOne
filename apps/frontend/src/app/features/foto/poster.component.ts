import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../core/environment/environment';
import { PhotoService, TeamPhoto, teamSlug } from '../../core/services/photo.service';

interface Row {
  playerName: string;
  totalPoints: number;
  position: number;
}

/** Titoli dei diplomi: uno per squadra, deterministico dall'ordine in classifica. */
const TITLES = [
  'CAMPIONE DELLA SERATA',
  'VICE-CAMPIONE',
  'SUL PODIO',
  'IL TAVOLO CHE NON MOLLA',
  'MIGLIORE IN CHIACCHIERA',
  'PUNTO DI RIFERIMENTO',
  'SPIRITO DI SQUADRA',
  'IL PIÙ SIMPATICO',
];

/**
 * N-52/N-55 — poster della serata e diplomi.
 *
 * Una pagina sola, due modalità (`poster` e `diplomi`): legge classifica e foto,
 * impagina e lascia fare «Stampa → Salva come PDF» al browser. Poster A3
 * orizzontale, diplomi A4 verticali, uno per squadra.
 */
@Component({
  selector: 'app-poster',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bar no-print">
      <a class="back" href="/admin">← REGIA</a>
      <span class="mode">{{ diploma() ? 'DIPLOMI' : 'POSTER' }}</span>
      <button class="print" type="button" (click)="print()">STAMPA / SALVA PDF</button>
    </div>

    @if (!rows().length) {
      <p class="empty">Nessuna classifica salvata per la partita #{{ gameId() }}. Apri la TV con la stessa partita, poi riprova.</p>
    } @else if (!diploma()) {

      <article class="poster">
        <header>
          <span class="brand">quizzOne</span>
          <h1>LA SERATA</h1>
          <span class="date">{{ date }}</span>
        </header>
        <section class="grid">
          @for (row of rows(); track row.playerName) {
            <figure class="team" [class.no-photo]="!photoFor(row.playerName)">
              @if (photoFor(row.playerName); as photo) {
                <img [src]="photo.url" [alt]="'Foto di ' + row.playerName" />
              } @else {
                <div class="placeholder">{{ initials(row.playerName) }}</div>
              }
              <figcaption>
                <span class="rank">{{ row.position }}</span>
                <span class="name">{{ row.playerName }}</span>
                <span class="points">{{ row.totalPoints }} pt</span>
              </figcaption>
            </figure>
          }
        </section>
        <footer>
          <span>{{ rows().length }} squadre · {{ date }}</span>
          <span>quizzOne</span>
        </footer>
      </article>

    } @else {

      @for (row of rows(); track row.playerName) {
        <article class="diploma">
          <div class="frame">
            <span class="dip-brand">quizzOne</span>
            <h2>DIPLOMA</h2>
            <p class="awarded">a</p>
            <p class="team-name">{{ row.playerName }}</p>
            <p class="title">{{ titleFor(row) }}</p>
            <div class="stats">
              <span><b>{{ row.position }}°</b> posto</span>
              <span><b>{{ row.totalPoints }}</b> punti</span>
            </div>
            @if (photoFor(row.playerName); as photo) {
              <img class="dip-photo" [src]="photo.url" [alt]="'Foto di ' + row.playerName" />
            }
            <div class="sign">
              <span>Il presentatore</span>
              <span>{{ date }}</span>
            </div>
          </div>
        </article>
      }

    }
  `,
  styles: [`
    :host { display: block; min-height: 100dvh; background: #d9cdb4; color: #1a1410; padding: 18px; }
    .bar { display: flex; align-items: center; gap: 12px; margin: 0 auto 18px; max-width: 1400px; }
    .back, .print { border: 3px solid #1a1410; background: transparent; color: #1a1410; font: 800 13px/1 var(--font-mono, monospace); letter-spacing: .08em; padding: 12px 14px; text-decoration: none; cursor: pointer; border-radius: 0; }
    .print { margin-left: auto; background: #1a1410; color: #f1e4c9; box-shadow: 4px 4px 0 rgba(0,0,0,.4); }
    .mode { font: 800 13px/1 var(--font-mono, monospace); letter-spacing: .2em; }
    .empty { max-width: 720px; margin: 40px auto; padding: 20px; border: 3px solid #1a1410; background: #f1e4c9; font-weight: 700; }
    .poster { width: min(1400px, 100%); margin: 0 auto; background: #f1e4c9; border: 5px solid #1a1410; padding: 26px 30px; box-shadow: 12px 12px 0 rgba(0,0,0,.35); }
    .poster header { display: flex; align-items: baseline; gap: 16px; border-bottom: 5px solid #1a1410; padding-bottom: 10px; }
    .brand { font: 800 13px/1 var(--font-mono, monospace); letter-spacing: .24em; text-transform: uppercase; }
    h1 { margin: 0; font-size: clamp(44px, 7vw, 96px); line-height: .85; letter-spacing: -.03em; }
    .date { margin-left: auto; font: 700 13px/1 var(--font-mono, monospace); letter-spacing: .08em; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; padding: 18px 0; }
    .team { margin: 0; border: 4px solid #1a1410; background: #e3d2ae; display: flex; flex-direction: column; }
    .team img, .placeholder { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; display: block; }
    .placeholder { display: grid; place-items: center; font: 900 clamp(30px, 4vw, 60px)/1 var(--font-display, inherit); color: #1a1410; background: repeating-linear-gradient(45deg, #e3d2ae 0 12px, #d9c7a2 12px 24px); }
    figcaption { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-top: 4px solid #1a1410; background: #f1e4c9; }
    .rank { display: grid; place-items: center; min-width: 30px; height: 30px; border: 2px solid #1a1410; font-weight: 900; }
    .name { font-weight: 900; text-transform: uppercase; font-size: clamp(13px, 1.2vw, 18px); line-height: 1; flex: 1; }
    .points { font: 800 13px/1 var(--font-mono, monospace); }
    .poster footer { display: flex; justify-content: space-between; border-top: 3px solid #1a1410; padding-top: 8px; font: 700 11px/1 var(--font-mono, monospace); letter-spacing: .1em; text-transform: uppercase; }
    .diploma { width: min(190mm, 100%); min-height: 267mm; margin: 0 auto 18px; background: #f1e4c9; border: 3px solid #1a1410; padding: 10mm; display: flex; }
    .frame { flex: 1; border: 4px double #1a1410; padding: 14mm 10mm; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8mm; }
    .dip-brand { font: 800 12px/1 var(--font-mono, monospace); letter-spacing: .3em; text-transform: uppercase; }
    .diploma h2 { margin: 0; font-size: 54px; letter-spacing: .12em; line-height: 1; border-bottom: 4px solid #1a1410; padding-bottom: 8px; }
    .awarded { margin: 0; font-size: 14px; letter-spacing: .3em; text-transform: uppercase; opacity: .7; }
    .team-name { margin: 0; font-size: clamp(28px, 5vw, 46px); line-height: 1; text-transform: uppercase; max-width: 100%; overflow-wrap: anywhere; }
    .title { margin: 0; font-size: 18px; font-weight: 900; letter-spacing: .06em; border: 3px solid #1a1410; padding: 10px 16px; }
    .stats { display: flex; gap: 24px; font-size: 15px; text-transform: uppercase; letter-spacing: .08em; }
    .stats b { font-size: 26px; }
    .dip-photo { width: 90mm; height: 62mm; object-fit: cover; border: 4px solid #1a1410; }
    .sign { width: 100%; display: flex; justify-content: space-between; margin-top: auto; padding-top: 8mm; border-top: 2px solid #1a1410; font: 700 11px/1 var(--font-mono, monospace); letter-spacing: .08em; text-transform: uppercase; }
    @media (max-width: 800px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media print {
      :host { background: #fff; padding: 0; }
      .no-print, .bar { display: none !important; }
      .poster { width: 100%; border: none; box-shadow: none; padding: 8mm; }
      .diploma { border: none; margin: 0; box-shadow: none; break-after: page; }
      .diploma:last-of-type { break-after: auto; }
      @page { size: A3 landscape; margin: 8mm; }
    }
  `],
})
export class Poster implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly photos = inject(PhotoService);
  private readonly route = inject(ActivatedRoute);

  readonly rows = signal<Row[]>([]);
  readonly teamPhotos = signal<TeamPhoto[]>([]);
  readonly gameId = signal(0);
  readonly diploma = signal(false);
  readonly date = new Date().toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' });

  ngOnInit(): void {
    this.diploma.set(this.route.snapshot.data['mode'] === 'diplomi');
    const gameId = Number(new URLSearchParams(location.search).get('gioco') || localStorage.getItem('activeGameId')) || 1;
    this.gameId.set(gameId);
    this.load(gameId);
  }

  photoFor(name: string): TeamPhoto | undefined {
    const slug = teamSlug(name);
    return this.teamPhotos().find((photo) => photo.team === slug);
  }

  initials(name: string): string {
    return String(name ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? '')
      .join('');
  }

  titleFor(row: Row): string {
    if (row.position === 1) return TITLES[0];
    if (row.position === 2) return TITLES[1];
    if (row.position === 3) return TITLES[2];
    const seed = [...row.playerName].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    return TITLES[3 + (seed % (TITLES.length - 3))];
  }

  print(): void {
    window.print();
  }

  private load(gameId: number): void {
    this.photos.list(gameId).subscribe({ next: (photos) => this.teamPhotos.set(photos), error: () => undefined });
    this.http.get<{ entries: Row[] }>(`${environment.apiUrl}/games/${gameId}/leaderboard`).subscribe({
      next: (response) => {
        const rows = (response.entries ?? []).map((entry, index) => ({
          playerName: String(entry.playerName ?? ''),
          totalPoints: Number(entry.totalPoints) || 0,
          position: Number(entry.position) || index + 1,
        }));
        if (rows.length) {
          this.rows.set(rows);
          return;
        }
        this.fallback(gameId);
      },
      error: () => this.fallback(gameId),
    });
  }

  /** Se il server non ha ancora la classifica, usa quella della regia su questo computer. */
  private fallback(gameId: number): void {
    try {
      const saved = JSON.parse(localStorage.getItem('leaderboard') || '[]') as Row[];
      this.rows.set(
        saved.map((entry, index) => ({
          playerName: String(entry.playerName ?? ''),
          totalPoints: Number(entry.totalPoints) || 0,
          position: Number(entry.position) || index + 1,
        })),
      );
    } catch {
      this.rows.set([]);
    }
  }
}
