import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PhotoService } from '../../core/services/photo.service';
import { ReliabilityService } from '../../core/services/reliability.service';

/**
 * N-52 — il selfie del tavolo, dal telefono.
 *
 * Dopo i premi ogni squadra apre questa pagina, scatta (o sceglie) una foto e
 * la manda. La foto resta sul computer della serata e compare sulla TV; la
 * regia può cancellarla. Niente account, niente nuvola.
 */
@Component({
  selector: 'app-selfie',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="selfie">
      <header class="head">
        <span class="kicker">quizzOne</span>
        <h1>SELFIE DEL TAVOLO</h1>
        <p class="lead">
          Una foto per squadra: finisce sulla TV e nel poster della serata.
          Resta sul computer della regia, non su internet.
        </p>
      </header>

      @if (!team()) {
        <label class="field">
          <span>Come si chiama la tua squadra?</span>
          <input type="text" maxlength="40" [value]="draftTeam()" (input)="draftTeam.set($any($event.target).value)"
            placeholder="I Senza Filtri" autocomplete="off" />
        </label>
        <button class="btn primary" type="button" [disabled]="!draftTeam().trim()" (click)="saveTeam()">
          CONTINUA
        </button>
      } @else {
        <p class="team-line">Squadra: <b>{{ team() }}</b></p>

        @if (preview()) {
          <div class="frame">
            <img [src]="preview()" [alt]="'Selfie di ' + team()" />
          </div>
        } @else {
          <label class="shot" for="photo">
            <span class="shot-icon">📷</span>
            <span class="shot-title">SCATTA O SCEGLI</span>
            <span class="shot-note">La fotocamera si apre in verticale; va bene anche una foto dalla galleria.</span>
          </label>
        }

        <input id="photo" class="file" type="file" accept="image/*" capture="user"
          (change)="pick($event)" />

        @if (preview()) {
          <div class="row">
            <button class="btn" type="button" (click)="reset()">RIFAI</button>
            <button class="btn primary" type="button" [disabled]="busy()" (click)="send()">
              {{ busy() ? 'INVIO…' : 'USA QUESTA' }}
            </button>
          </div>
        }

        @if (notice(); as text) {
          <p class="notice" role="status">{{ text }}</p>
        }
        @if (error(); as text) {
          <p class="notice bad" role="alert">{{ text }}</p>
        }

        <p class="privacy">
          La foto si può cancellare dalla regia in qualsiasi momento.
          <a href="/play">Torna al telefono</a>
        </p>
      }
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100dvh; background: var(--bg-0); color: var(--ink); }
    .selfie { max-width: 520px; margin: 0 auto; padding: 20px 16px 40px; display: flex; flex-direction: column; gap: 16px; }
    .head { border: 3px solid var(--ink); background: var(--paper); color: #1a1410; padding: 16px; box-shadow: 6px 6px 0 rgba(0,0,0,.85); }
    .kicker { font: 700 12px/1 var(--font-mono, monospace); letter-spacing: .18em; text-transform: uppercase; opacity: .7; }
    h1 { margin: 8px 0 6px; font-size: clamp(28px, 9vw, 40px); line-height: .95; letter-spacing: -.02em; }
    .lead { margin: 0; font-size: 15px; line-height: 1.35; }
    .field { display: flex; flex-direction: column; gap: 8px; font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; }
    .field input { min-height: 52px; padding: 10px 12px; border: 3px solid var(--ink); background: var(--paper-hi); color: #1a1410; font-size: 20px; font-weight: 700; border-radius: 0; }
    .team-line { margin: 0; font-size: 15px; }
    .frame { border: 4px solid var(--ink); background: var(--paper-2); box-shadow: 8px 8px 0 rgba(0,0,0,.85); }
    .frame img { display: block; width: 100%; max-height: 58dvh; object-fit: cover; }
    .shot { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; min-height: 220px; padding: 24px 16px; border: 4px dashed var(--ink); background: var(--glass); text-align: center; cursor: pointer; }
    .shot-icon { font-size: 44px; }
    .shot-title { font-size: 22px; font-weight: 900; letter-spacing: .04em; }
    .shot-note { font-size: 13px; line-height: 1.35; color: var(--ink-dim); max-width: 30ch; }
    .file { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .btn { min-height: 54px; border: 3px solid var(--ink); background: transparent; color: var(--ink); font: 800 16px/1 var(--font-display, inherit); letter-spacing: .06em; cursor: pointer; border-radius: 0; }
    .btn.primary { background: var(--ink); color: var(--bg-0); box-shadow: 5px 5px 0 rgba(0,0,0,.85); }
    .btn:disabled { opacity: .45; cursor: not-allowed; box-shadow: none; }
    .notice { margin: 0; padding: 12px; border: 3px solid var(--ink); background: var(--paper); color: #1a1410; font-weight: 700; font-size: 14px; }
    .notice.bad { background: #f3c9b6; }
    .privacy { margin: 4px 0 0; font-size: 12px; line-height: 1.5; color: var(--ink-dim); }
    .privacy a { color: var(--ink); }
  `],
})
export class Selfie implements OnInit {
  private readonly photos = inject(PhotoService);
  private readonly reliability = inject(ReliabilityService);

  readonly team = signal((localStorage.getItem('playerName') || '').trim());
  readonly draftTeam = signal('');
  readonly preview = signal<string | null>(null);
  readonly busy = signal(false);
  readonly notice = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  private file: File | null = null;
  private readonly gameId = Number(
    new URLSearchParams(location.search).get('gioco') || localStorage.getItem('activeGameId'),
  ) || 1;

  ngOnInit(): void {
    // Stessa sessione del telefono: il token vive nel browser e la foto passa
    // dal canale autenticato come le risposte.
    if (this.team()) void this.reliability.start(this.gameId, 'REMOTE', this.team(), false);
  }

  saveTeam(): void {
    const name = this.draftTeam().trim().slice(0, 40);
    if (!name) return;
    localStorage.setItem('playerName', name);
    this.team.set(name);
    void this.reliability.start(this.gameId, 'REMOTE', name, false);
  }

  pick(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.notice.set(null);
    this.error.set(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.error.set('Questo file non è una foto.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      this.error.set('Foto troppo grande: scegline una sotto gli 8 MB.');
      return;
    }
    this.releasePreview();
    this.file = file;
    this.preview.set(URL.createObjectURL(file));
  }

  reset(): void {
    this.releasePreview();
    this.file = null;
    this.preview.set(null);
    this.notice.set(null);
    this.error.set(null);
  }

  async send(): Promise<void> {
    const file = this.file;
    if (!file || !this.team()) return;
    this.busy.set(true);
    this.error.set(null);
    const online = await this.reliability.start(this.gameId, 'REMOTE', this.team(), false);
    if (!online) {
      this.busy.set(false);
      this.error.set('Sessione non attiva: riapri il telefono dalla partita e riprova.');
      return;
    }
    this.photos.upload(this.gameId, this.team(), file).subscribe({
      next: () => {
        this.busy.set(false);
        this.notice.set('Foto salvata: apparirà sulla TV. Se hai sbagliato, rifalla.');
      },
      error: (response) => {
        this.busy.set(false);
        this.error.set(response?.error?.error || 'Invio non riuscito: riprova con la rete della serata.');
      },
    });
  }

  private releasePreview(): void {
    const url = this.preview();
    if (url) URL.revokeObjectURL(url);
  }
}
