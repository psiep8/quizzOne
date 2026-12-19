import { AzzardoPhase } from './azzardo.mode';
import { AZZARDO_CHIP_VALUE, AZZARDO_MANCHES } from './azzardo-rules';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { AudioService } from '../../../core/services/audio.service';

/**
 * TV di AZZARDO: otto manche numeriche, due giri da quattro categorie.
 * Il mode manda lo stato già deciso: qui si disegna soltanto.
 */
@Component({
  selector: 'app-azzardo',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="az-wrap">
      <header class="az-head">
        <div class="az-kicker">AZZARDO</div>
        <div class="az-meta">
          <span class="az-progress">MANCHE {{ displayData?.manche ?? 1 }} / {{ displayData?.total ?? totalManches }}</span>
          <span class="az-timer" [class.hot]="(displayData?.secondsLeft ?? 0) <= 4">{{ displayData?.secondsLeft ?? 0 }}s</span>
        </div>
      </header>

      @if (displayData?.phase !== AzzardoPhase.FINALE) {
        <div class="az-question">{{ displayData?.question }}</div>
        <div class="az-category">{{ displayData?.category || 'AZZARDO' }}</div>

        @if (displayData?.phase === AzzardoPhase.BET && displayData?.media; as media) {
          <div class="az-media">
            <div class="az-media-figure">
              @switch (media.kind) {
                @case ('celebrity') {
                  <div class="az-photo">
                    @if (media.imageUrl && mediaErrorUrl !== media.imageUrl) {
                      <img [src]="media.imageUrl" alt="" referrerpolicy="no-referrer"
                        (error)="onMediaError(media.imageUrl)">
                    } @else {
                      <span class="az-media-fallback">{{ media.name?.charAt(0) || '?' }}</span>
                    }
                  </div>
                }
                @case ('song') {
                  <div class="az-cover">
                    @if (media.albumCover && mediaErrorUrl !== media.albumCover) {
                      <img [src]="media.albumCover" alt="" (error)="onMediaError(media.albumCover)">
                    } @else {
                      <div class="az-cover-fallback az-media-fallback" role="img"
                        [attr.aria-label]="'Copertina non disponibile: ' + (media.title || media.artist || 'brano')">
                        <span class="az-cover-tag">CANZONI</span>
                        <span class="az-cover-letter" aria-hidden="true">{{ coverLetter(media) }}</span>
                        <span class="az-cover-bars" aria-hidden="true">
                          <span></span><span></span><span></span><span></span><span></span>
                        </span>
                        <span class="az-cover-caption">{{ media.title || 'Brano senza copertina' }}</span>
                      </div>
                    }
                  </div>
                }
                @case ('country') {
                  <div class="az-map">
                    @if (media.mapUrl && mediaErrorUrl !== media.mapUrl) {
                      <img [src]="media.mapUrl" alt="" (error)="onMediaError(media.mapUrl)">
                    } @else if (media.flagUrl && mediaErrorUrl !== media.flagUrl) {
                      <img [src]="media.flagUrl" alt="" (error)="onMediaError(media.flagUrl)">
                    } @else {
                      <span class="az-media-fallback">MAP</span>
                    }
                  </div>
                }
              }
            </div>
            <div class="az-media-caption">
              @switch (media.kind) {
                @case ('celebrity') {
                  <b class="az-media-title">{{ media.name }}</b>
                }
                @case ('song') {
                  <b class="az-media-title">{{ media.title }}</b>
                  <span class="az-media-sub">{{ media.artist }}</span>
                }
                @case ('country') {
                  <b class="az-media-title">{{ media.country }}</b>
                  <span class="az-media-sub">Rifletti: quanti confini ha?</span>
                }
              }
            </div>
            @if (media.kind === 'song') {
              <button class="az-play" type="button" (click)="toggleAudio()"
                [attr.aria-label]="audioPlaying ? 'Metti in pausa' : 'Ascolta il brano'">
                @if (audioPlaying) {
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="6" y="5" width="4" height="14"></rect>
                    <rect x="14" y="5" width="4" height="14"></rect>
                  </svg>
                } @else {
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M8 5v14l11-7z"></path>
                  </svg>
                }
                <span>{{ audioPlaying ? 'PAUSA' : 'ASCOLTA' }}</span>
              </button>
            }
          </div>
        }

        <div class="az-options">
          @for (option of displayData?.options ?? []; track $index; let i = $index) {
            <div class="az-option" [class.correct]="displayData?.phase === AzzardoPhase.REVEAL && i === displayData?.answerIndex">
              <span class="az-letter">{{ letter(i) }}</span>
              <b class="az-number">{{ option }}</b>
            </div>
          }
        </div>

        @if (displayData?.phase === AzzardoPhase.BET) {
          <div class="az-ready">
            @for (row of displayData?.ready ?? []; track row.playerName) {
              <span class="az-ready-team" [class.ok]="row.ready" [class.poor]="row.maxBet < 100">
                <span class="az-fiche" [class.idle]="!row.ready">{{ displayData?.chipValue ?? chipValue }}</span>
                <span class="az-ready-name">{{ row.playerName }}</span>
                @if (row.ready) { <b class="az-ready-tick">✓</b> }
              </span>
            }
          </div>
        }

        @if (displayData?.phase === AzzardoPhase.REVEAL) {
          <div class="az-value">VALORE: {{ displayData?.value }} {{ displayData?.unit }}</div>
          @if (displayData?.best; as best) {
            <div class="az-best">COLPO GROSSO: {{ best.playerName }} · +{{ best.points }}</div>
          }
          <div class="az-rows">
            <div class="az-rows-head">
              <span>SQUADRA</span>
              <span>PUNTATA</span>
              <span>INCASSA / PERDE</span>
              <span>MANCHE</span>
              <span>TOTALE</span>
            </div>
            @for (row of displayData?.rows ?? []; track row.playerName) {
              <div class="az-row" [class.paid]="row.points > 0" [class.lost]="row.points < 0">
                <span class="az-name">{{ row.playerName }}</span>
                <span class="az-pick">
                  @if (row.played) {
                    @if (chipsOf(row) > 0) {
                      <span class="az-stack az-stack-sm">
                        @for (chip of chipPile(chipsOf(row)); track $index) {
                          <span class="az-fiche" [class.win]="row.points > 0" [class.loss]="row.points < 0">{{ displayData?.chipValue ?? chipValue }}</span>
                        }
                        <b class="az-fiche-count">×{{ chipsOf(row) }}</b>
                      </span>
                      {{ row.stake }} pt su {{ letter(row.choice) }}
                    } @else {
                      {{ row.stake }} pt su {{ letter(row.choice) }}
                    }
                  } @else { non gioca }
                </span>
                <span class="az-conv">
                  @if (row.win) { <b class="plus">+{{ row.win }}</b> }
                  @if (row.loss) { <b class="minus">−{{ row.loss }}</b> }
                  @if (!row.win && !row.loss) { — }
                </span>
                <b class="az-delta">{{ signed(row.points) }}</b>
                <span class="az-total">{{ row.total }}</span>
              </div>
            }
          </div>
        }
      } @else {
        <div class="az-board">
          <div class="az-board-head">
            <span>POS</span>
            <span>SQUADRA</span>
            <span>PUNTI</span>
          </div>
          @for (row of rankedRows(); track row.playerName; let i = $index) {
            <div class="az-board-row" [class.top]="i === 0">
              <span class="az-pos">{{ i + 1 }}</span>
              <span class="az-name">{{ row.playerName }}</span>
              <b class="az-points">{{ signed(row.total) }}</b>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .az-wrap { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: clamp(6px, 1vh, 11px); padding: clamp(10px, 1.4vw, 18px); color: var(--ink); }
    .az-head { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; }
    .az-kicker { display: inline-block; padding: 3px 10px; background: var(--tomato); color: var(--on-tomato); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: clamp(.72rem, 1vw, .9rem); font-weight: 700; letter-spacing: .16em; transform: rotate(-1.2deg); }
    .az-meta { display: flex; align-items: center; justify-content: center; gap: clamp(18px, 3vw, 44px); }
    .az-progress { color: var(--acid); font-family: var(--font-mono); font-size: clamp(1rem, 1.8vw, 1.5rem); font-weight: 700; letter-spacing: .16em; }
    .az-timer { font-family: var(--font-mono); font-size: clamp(2.2rem, 4.4vw, 3.4rem); line-height: .9; font-weight: 700; color: var(--acid); }
    .az-timer.hot { color: var(--tomato); animation: az-pulse .8s infinite; }
    .az-question { max-width: 1180px; font-family: var(--font-display); font-size: clamp(1.5rem, 3.4vw, 2.8rem); line-height: 1.06; text-align: center; }
    .az-category { padding: 2px 12px; border: 2px solid var(--coal); background: var(--acid); color: var(--coal); font-family: var(--font-mono); font-size: clamp(.66rem, .95vw, .85rem); font-weight: 700; letter-spacing: .1em; }

    /* Domanda, immagine e titolo in colonna: la foto al centro, il nome sotto. */
    .az-media { display: flex; flex-direction: column; align-items: center; gap: clamp(6px, 1vh, 10px); width: fit-content; max-width: min(820px, 94vw); padding: clamp(8px, 1.2vh, 14px) clamp(14px, 1.8vw, 22px); background: var(--paper-hi); color: var(--coal); border: 4px solid var(--coal); box-shadow: 10px 10px 0 var(--tomato); }
    .az-media-figure { display: flex; align-items: center; justify-content: center; }
    /* La foto/copertina/cartina deve leggersi da fondo sala: grande e squadrata. */
    .az-photo, .az-cover, .az-map { flex: 0 0 auto; width: clamp(160px, 27vh, 280px); height: clamp(160px, 27vh, 280px); display: flex; align-items: center; justify-content: center; background: var(--paper); border: 3px solid var(--coal); overflow: hidden; }
    .az-photo img, .az-cover img { width: 100%; height: 100%; object-fit: cover; object-position: center top; }
    .az-map img { width: 100%; height: 100%; object-fit: contain; padding: 8px; }
    .az-media-fallback { font-family: var(--font-display); font-size: clamp(3rem, 7vw, 6rem); line-height: 1; text-transform: uppercase; }
    /* Copertina mancante: busta grafica con etichetta, iniziale e barre, mai il solo «♪». */
    .az-cover-fallback { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: clamp(3px, .6vh, 6px); width: 100%; height: 100%; padding: 10%; background: var(--cobalt); color: var(--acid); text-transform: none; line-height: .9; }
    .az-cover-fallback::before { content: ''; position: absolute; inset: 7%; border: 2px solid var(--acid); pointer-events: none; }
    .az-cover-tag { padding: 2px 6px; background: var(--acid); color: var(--coal); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: clamp(.48rem, .66vw, .62rem); font-weight: 800; letter-spacing: .14em; }
    .az-cover-letter { font-family: var(--font-display); font-size: clamp(3rem, 9vh, 6.2rem); color: var(--acid); text-transform: uppercase; }
    .az-cover-bars { display: flex; align-items: flex-end; gap: 4px; height: clamp(16px, 4vh, 28px); }
    .az-cover-bars span { width: clamp(4px, .6vw, 7px); background: var(--acid); border: 2px solid var(--coal); }
    .az-cover-bars span:nth-child(1) { height: 45%; }
    .az-cover-bars span:nth-child(2) { height: 85%; }
    .az-cover-bars span:nth-child(3) { height: 60%; }
    .az-cover-bars span:nth-child(4) { height: 100%; }
    .az-cover-bars span:nth-child(5) { height: 70%; }
    .az-cover-caption { max-width: 94%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--paper-hi); font-family: var(--font-mono); font-size: clamp(.5rem, .7vw, .64rem); font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
    .az-media-caption { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 0; text-align: center; }
    .az-media-title { font-family: var(--font-display); font-size: clamp(1.4rem, 2.8vw, 2.4rem); font-weight: 400; line-height: .95; text-transform: uppercase; text-align: center; }
    .az-media-sub { font-family: var(--font-mono); font-size: clamp(.72rem, 1.1vw, .95rem); letter-spacing: .04em; }
    .az-play { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; background: var(--acid); color: var(--coal); border: 3px solid var(--coal); box-shadow: 4px 4px 0 var(--coal); font-family: var(--font-mono); font-size: clamp(.7rem, 1vw, .9rem); font-weight: 800; letter-spacing: .08em; }
    .az-play:active { transform: translate(2px, 2px); box-shadow: 2px 2px 0 var(--coal); }
    .az-play svg { width: clamp(18px, 1.8vw, 24px); height: clamp(18px, 1.8vw, 24px); fill: var(--coal); }

    .az-options { display: grid; grid-template-columns: repeat(4, 1fr); gap: clamp(8px, 1.2vw, 16px); width: min(1180px, 96vw); }
    .az-option { position: relative; display: flex; align-items: center; justify-content: center; gap: 10px; padding: clamp(10px, 1.7vw, 20px); background: var(--paper-hi); color: var(--coal); border: 3px solid var(--coal); box-shadow: 5px 5px 0 var(--coal); }
    .az-option.correct { background: var(--acid); box-shadow: 5px 5px 0 var(--tomato); }
    .az-letter { display: inline-flex; align-items: center; justify-content: center; width: clamp(24px, 2.4vw, 34px); height: clamp(24px, 2.4vw, 34px); background: var(--coal); color: var(--paper-hi); font-family: var(--font-mono); font-size: clamp(.65rem, .9vw, .8rem); font-weight: 800; }
    .az-number { font-family: var(--font-display); font-size: clamp(1.2rem, 2.4vw, 2rem); line-height: 1; font-weight: 400; }
    .az-ready { display: flex; flex-wrap: wrap; gap: 7px; justify-content: center; }
    .az-ready-team { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px 4px 5px; background: var(--paper-hi); color: var(--coal); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: .72rem; font-weight: 700; opacity: .55; }
    .az-ready-team.ok { background: var(--acid); opacity: 1; }
    .az-ready-team.poor { border-style: dashed; }
    .az-ready-name { white-space: nowrap; }
    .az-ready-tick { color: var(--cobalt); }

    /* Fiche: oggetti fisici (unica eccezione al radius 0), bordo a tacche e valore leggibile. */
    .az-fiche { --chip-face: var(--mustard); position: relative; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; width: clamp(26px, 2.1vw, 34px); aspect-ratio: 1; border-radius: 50%; background-color: var(--chip-face); color: var(--coal); border: 3px solid var(--coal); box-shadow: 3px 3px 0 var(--coal); font-family: var(--font-mono); font-size: clamp(.46rem, .58vw, .58rem); font-weight: 800; font-variant-numeric: tabular-nums; }
    .az-fiche::after { content: ''; position: absolute; inset: 4px; border: 2px dashed var(--coal); border-radius: 50%; opacity: .55; }
    .az-fiche.idle { --chip-face: var(--paper-2); opacity: .7; }
    .az-fiche.win { --chip-face: var(--acid); }
    .az-fiche.loss { --chip-face: var(--tomato); color: var(--paper-hi); }
    .az-stack { display: inline-flex; align-items: center; }
    .az-stack .az-fiche + .az-fiche { margin-left: -12px; }
    .az-stack-sm .az-fiche { width: clamp(22px, 1.7vw, 28px); }
    .az-fiche-count { margin-left: 6px; font-family: var(--font-mono); font-size: .82em; font-weight: 800; }
    @keyframes az-chip-in { from { opacity: 0; } to { opacity: 1; } }
    .az-fiche { animation: az-chip-in 220ms ease-out both; }
    @media (prefers-reduced-motion: reduce) { .az-fiche { animation: none; } .az-timer.hot { animation: none; } }
    .az-value { padding: 6px 18px; background: var(--acid); color: var(--coal); border: 3px solid var(--coal); box-shadow: 5px 5px 0 var(--coal); font-family: var(--font-mono); font-size: clamp(.9rem, 1.4vw, 1.2rem); font-weight: 800; }
    .az-best { padding: 4px 14px; background: var(--paper-hi); color: var(--coal); border: 2px dashed var(--tomato); font-family: var(--font-mono); font-size: clamp(.7rem, 1vw, .9rem); font-weight: 700; }
    .az-rows { display: flex; flex-direction: column; gap: 4px; width: min(1180px, 96vw); }
    .az-rows-head {
      display: grid; grid-template-columns: 1.3fr 1.3fr 1fr .7fr .7fr; gap: 12px; padding: 0 14px 4px;
      border-bottom: 3px solid var(--coal);
      font-family: var(--font-mono); font-size: clamp(.55rem, .8vw, .7rem); font-weight: 800; letter-spacing: .14em; text-align: center;
    }
    .az-rows-head span:first-child, .az-rows-head span:nth-child(2) { text-align: left; }
    .az-row { display: grid; grid-template-columns: 1.3fr 1.3fr 1fr .7fr .7fr; gap: 12px; align-items: center; padding: 7px 14px; background: var(--paper-hi); color: var(--coal); border: 2px solid var(--coal); font-size: clamp(.8rem, 1.1vw, 1rem); }
    .az-row.top, .az-row.paid { background: var(--acid); }
    .az-row.lost { box-shadow: inset 4px 0 0 var(--tomato); }
    .az-pick { font-family: var(--font-mono); font-size: .82em; }
    .az-conv { font-family: var(--font-mono); font-size: .82em; text-align: center; }
    .az-conv .plus { color: var(--cobalt); }
    .az-conv .minus { color: var(--tomato); }
    .az-delta { font-family: var(--font-mono); font-weight: 800; font-size: 1.05em; text-align: center; }
    .az-row.lost .az-delta { color: var(--tomato); }
    .az-total { font-family: var(--font-mono); font-weight: 700; text-align: right; }

    /* Classifica finale: tabella stampata, colonne allineate. */
    .az-board { width: min(900px, 92vw); background: var(--paper-hi); color: var(--coal); border: 4px solid var(--coal); box-shadow: 12px 12px 0 var(--tomato); padding: clamp(10px, 1.6vh, 18px) clamp(14px, 2vw, 26px); display: flex; flex-direction: column; gap: 4px; }
    .az-board-head, .az-board-row { display: grid; grid-template-columns: 90px minmax(0, 1fr) 180px; align-items: center; gap: 14px; }
    .az-board-head { padding-bottom: 6px; border-bottom: 3px solid var(--coal); font-family: var(--font-mono); font-size: clamp(.58rem, .85vw, .74rem); font-weight: 800; letter-spacing: .18em; }
    .az-board-head span:last-child { text-align: right; }
    .az-board-row { padding: 9px 0; border-bottom: 2px solid var(--coal); font-size: clamp(.95rem, 1.7vw, 1.45rem); }
    .az-board-row.top { background: var(--acid); }
    .az-pos { font-family: var(--font-mono); font-weight: 800; font-size: .85em; letter-spacing: .1em; }
    .az-board-row .az-name { font-family: var(--font); font-weight: 800; }
    .az-points { font-family: var(--font-mono); font-weight: 800; text-align: right; font-variant-numeric: tabular-nums; }
    @keyframes az-pulse { 50% { transform: scale(1.08); opacity: .7; } }

    @media (max-height: 760px) {
      .az-wrap { gap: 5px; padding: 8px 14px; }
      .az-question { font-size: clamp(1.3rem, 3vw, 2.2rem); }
      .az-progress { font-size: clamp(1.15rem, 2vw, 1.7rem); }
      .az-timer { font-size: clamp(2rem, 3.8vw, 2.8rem); }
      .az-photo, .az-cover, .az-map { width: clamp(140px, 25vh, 210px); height: clamp(140px, 25vh, 210px); }
      .az-media-title { font-size: clamp(1.5rem, 2.8vw, 2.2rem); }
      .az-option { padding: 8px 6px; }
      .az-number { font-size: 1.3rem; }
    }
  `],
})
export class Azzardo implements OnChanges, OnDestroy {
  /** Fasi del gioco, disponibili anche nel template. */
  readonly AzzardoPhase = AzzardoPhase;
  readonly totalManches = AZZARDO_MANCHES;
  readonly chipValue = AZZARDO_CHIP_VALUE;

  @Input() displayData: any;
  @Input() timer = 0;

  private cdr = inject(ChangeDetectorRef);
  private readonly audio = inject(AudioService);
  private audioKey: string | null = null;
  private mediaKey: string | null = null;

  mediaErrorUrl: string | null = null;

  /** Anteprima in onda: la lettura del signal tiene il template sincronizzato. */
  get audioPlaying(): boolean {
    return this.audio.previewPlaying();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['displayData']) {
      this.syncMedia();
      this.syncAudio();
    }
  }

  ngOnDestroy(): void {
    this.audio.stopPreview();
    this.audioKey = null;
  }

  coverLetter(media: any): string {
    const source = String(media?.title || media?.artist || '').trim();
    const match = source.match(/[\p{L}\p{N}]/u);
    return (match ? match[0] : 'A').toUpperCase();
  }

  letter(index: number): string {
    return index < 0 ? '—' : String.fromCharCode(65 + index);
  }

  /** Al massimo tre fiche disegnate: il resto lo dice il contatore. */
  chipPile(count: number): number[] {
    return Array.from({ length: Math.min(3, Math.max(0, Math.floor(count || 0))) }, (_, index) => index);
  }

  /** Fiches giocate da una squadra nella manche appena chiusa. */
  chipsOf(row: any): number {
    const chips = row?.chips;
    if (!Array.isArray(chips)) return 0;
    return chips.reduce((sum: number, value: number) => sum + (Number(value) || 0), 0);
  }

  /** Classifica finale: chi ha più punti in cima, non l'ordine di tavolo. */
  rankedRows(): any[] {
    const rows = Array.isArray(this.displayData?.rows) ? [...this.displayData.rows] : [];
    return rows.sort((a: any, b: any) => (Number(b?.total) || 0) - (Number(a?.total) || 0));
  }

  signed(points: number | null | undefined): string {
    const value = Number(points) || 0;
    return value > 0 ? `+${value}` : `${value}`;
  }

  /** Un errore su una foto non deve spegnere anche cartina e copertina. */
  onMediaError(url: string | undefined | null): void {
    if (!url) return;
    this.mediaErrorUrl = url;
    this.cdr.markForCheck();
  }

  toggleAudio(): void {
    const url = this.currentPreviewUrl();
    if (!url) return;
    if (this.audio.previewPlaying()) {
      this.audio.pausePreview();
    } else {
      void this.audio.playPreview(url, { loop: true });
    }
    this.cdr.markForCheck();
  }

  private currentPreviewUrl(): string | null {
    if (this.displayData?.phase !== AzzardoPhase.BET) return null;
    const media = this.displayData?.media;
    if (!media || media.kind !== 'song') return null;
    const url = String(media.previewUrl ?? '').trim();
    return url || null;
  }

  private syncMedia(): void {
    const media = this.displayData?.media;
    const key = media
      ? `${media.kind}|${this.displayData?.manche}|${media.imageUrl || media.mapUrl || media.previewUrl || ''}`
      : null;
    if (key !== this.mediaKey) {
      this.mediaKey = key;
      this.mediaErrorUrl = null;
    }
  }

  /**
   * Anteprima automatica a inizio manche: parte con BET, resta in loop per
   * tutta la puntata, si ferma a READ/REVEAL/FINALE e alla distruzione.
   * Un solo elemento condiviso e un solo proprietario (AudioService).
   */
  private syncAudio(): void {
    const url = this.currentPreviewUrl();
    const key = url ? `${this.displayData?.manche ?? 0}|${url}` : null;
    if (key === this.audioKey) return;
    if (this.audioKey !== null) this.audio.stopPreview();
    this.audioKey = key;
    if (!url) {
      this.cdr.markForCheck();
      return;
    }
    void this.audio.playPreview(url, { loop: true });
    this.cdr.markForCheck();
  }
}
