import {GameModeBase} from '../../../shared/models/game-mode-base.class';
import {GameModeResult, GameModeType} from '../../../shared/models/game-mode-type';
import {GAME_TIMINGS} from '../../../shared/models/game-timings';
import {signal} from '@angular/core';
import {
  MUSIC_FIRST_LISTEN_POINTS,
  MUSIC_WRONG_PENALTY,
  musicPointsFor,
  signedPoints,
} from '../../../shared/models/scoring-rules';

/**
 * Un round di Musica: cinque manche (cinque brani) tutte sullo stesso tema.
 *
 * Ogni manca si ascolta per trenta secondi di fila, senza tagli: il brano parte
 * molto storpiato (filtro chiuso, bassi, riverbero, ondeggiamento e
 * saturazione), si apre fino a venti secondi e torna pulito entro trenta. La
 * squadra può prenotarsi in qualsiasi momento; la prenotazione ferma
 * il brano per il verdetto e, se la risposta è sbagliata, il brano riprende dal
 * punto in cui era arrivato. Dopo la soluzione, il brano resta pulito per
 * sedici secondi (la sala può cantare), poi sfuma in 1,8 s, c'è 1,5 s di
 * respiro col solo letto d'atto e il brano dopo entra con un fade-in di 0,3 s.
 *
 * Il brano giusto vale 200 punti; una risposta sbagliata a voce (brano, titolo
 * o autore) costa 50 e chiude la manca per quella squadra. I quattro round
 * della partita sono quattro round della scaletta: tema e brani arrivano dal
 * server, che tiene nello stato della partita il sacchetto dei temi e i brani
 * già suonati.
 */
const MANCHES = GAME_TIMINGS.MUSIC.manches;
const LISTEN_SECONDS = GAME_TIMINGS.MUSIC.listenSeconds[0];
const REVEAL_SECONDS = GAME_TIMINGS.MUSIC.revealSeconds;
const FADE_OUT_SECONDS = GAME_TIMINGS.MUSIC.fadeOutSeconds;
const BREATH_SECONDS = GAME_TIMINGS.MUSIC.breathSeconds;
/**
 * Round intero: per ogni manche i trenta secondi di ascolto con la
 * prenotazione sempre aperta, il reveal, il fade-out di fine reveal e il
 * respiro fra una manca e la successiva. È il tempo che la regia deve mettere
 * in conto per un round (NF-02: 245 s).
 */
export const MUSIC_ROUND_SECONDS = MANCHES * (LISTEN_SECONDS + REVEAL_SECONDS + FADE_OUT_SECONDS)
  + (MANCHES - 1) * BREATH_SECONDS;

type MusicPhase = 'IDLE' | 'LISTEN' | 'REVEAL' | 'FADE' | 'BREATH';

interface MusicSong {
  title?: string;
  artist?: string;
  year?: string;
  previewUrl?: string;
  albumCover?: string;
  /** Secondi da cui far partire la clip (M-05): zero se non serve. */
  startAt?: number;
  /** T-5: opera del brano (film, serie, cartone) nel tema «Colonne sonore». */
  work?: string;
  workKind?: string;
  /** F-2: campagna dello spot (marca, soggetto, anno) nel tema Pubblicità. */
  campaign?: string;
}

/** I due temi che giocano sulla soluzione: la domanda cambia solo qui. */
const SOUNDTRACK_THEME = 'Colonne sonore';
const SOUNDTRACK_QUESTION = 'Da quale film, serie o cartone?';
const AD_THEME = 'Pubblicità';
const AD_QUESTION = 'Da quale pubblicità?';

/**
 * F-2 — la campagna è «Marca — spot/slogan (anno)». Nel reveal la marca va in
 * grande e il resto resta piccolo: stessa gerarchia dell'opera T-5.
 */
export function campaignParts(campaign: string | undefined | null): { brand: string; detail: string } {
  const text = String(campaign ?? '').trim();
  if (!text) return { brand: '', detail: '' };
  const [brand, ...rest] = text.split('—');
  return { brand: brand.trim(), detail: rest.join('—').trim() };
}

/** Etichetta del timbro del reveal: la forma dell'opera, non il suo titolo. */
export function workKindLabel(kind: string | undefined | null): string {
  switch (String(kind ?? '').trim().toLowerCase()) {
    case 'film':
      return 'DAL FILM';
    case 'serie':
      return 'DALLA SERIE';
    case 'cartone':
      return 'DAL CARTONE';
    default:
      return 'SOLUZIONE';
  }
}

export class MusicMode extends GameModeBase {
  readonly type: GameModeType = 'MUSIC';
  readonly timerDuration = LISTEN_SECONDS;
  readonly requiresBubbles = true;
  readonly requiresBuzz = true;

  private mancheIndex = 0;
  private phase: MusicPhase = 'IDLE';
  private phaseSeconds = 0;
  /** Millisecondi che restano nella fase corrente (anche frazionari, per il fade). */
  private phaseRemainingMs = 0;
  private phaseEndsAt = 0;
  private phaseEndHandler: (() => void) | null = null;
  private countdown?: ReturnType<typeof setInterval>;

  private roundNumber = 1;
  private theme = '';
  private songs: MusicSong[] = [];
  private wrongPlayers: string[] = [];

  private readonly audioPlaying = signal(false);

  protected onInitialize(): void {
    this.stopAllTimers();
    this.mancheIndex = 0;
    this.phase = 'IDLE';
    this.phaseSeconds = 0;
    this.phaseRemainingMs = 0;
    this.phaseEndsAt = 0;
    this.wrongPlayers = [];
    this.audioPlaying.set(false);
    this.roundNumber = Math.max(1, Number(this.payload?.round) || 1);
    this.theme = String(this.payload?.theme ?? '').trim();
    const songs = Array.isArray(this.payload?.songs) ? this.payload.songs : [];
    this.songs = songs.slice(0, MANCHES);
  }

  protected async onStart(): Promise<void> {
    this.isActive.set(true);
    this.revealed.set(false);
    this.startManche(1);
  }

  // ------------------------------------------------------------ Stato manche

  private startManche(manche: number): void {
    if (manche > MANCHES || manche < 1) {
      this.closeRound();
      return;
    }

    this.mancheIndex = manche;
    this.wrongPlayers = [];
    this.buzzedPlayer.set(null);
    this.revealed.set(false);
    this.isActive.set(true);
    this.startListen();
  }

  /** Trenta secondi di fila: la prenotazione è aperta per tutta la durata. */
  private startListen(): void {
    this.phaseSeconds = LISTEN_SECONDS;
    this.startPhase('LISTEN', LISTEN_SECONDS, () => this.startReveal(), true);
  }

  private startReveal(): void {
    this.revealed.set(true);
    this.isActive.set(false);
    this.buzzedPlayer.set(null);
    this.startPhase('REVEAL', REVEAL_SECONDS, () => this.startFade(), true);
  }

  /** NF-02: a fine reveal la canzone sfuma; il reveal resta a schermo. */
  private startFade(): void {
    this.revealed.set(true);
    this.isActive.set(false);
    this.buzzedPlayer.set(null);
    this.startPhase('FADE', FADE_OUT_SECONDS, () => this.afterFade(), true);
  }

  /** Dopo il fade: respiro fra le manche, oppure fine round sull'ultima. */
  private afterFade(): void {
    if (this.mancheIndex >= MANCHES) {
      this.finishManche();
      return;
    }
    this.revealed.set(true);
    this.isActive.set(false);
    this.startPhase('BREATH', BREATH_SECONDS, () => this.finishManche(), false);
  }

  /** Fine della manca: manca successiva, oppure il round si chiude. */
  private finishManche(): void {
    this.stopAllTimers();
    this.audioPlaying.set(false);
    if (this.mancheIndex >= MANCHES) {
      this.closeRound();
      return;
    }
    this.startManche(this.mancheIndex + 1);
  }

  private closeRound(): void {
    this.stopAllTimers();
    this.audioPlaying.set(false);
    this.phase = 'IDLE';
    this.phaseRemainingMs = 0;
    this.phaseEndsAt = 0;
    this.revealed.set(true);
    this.isActive.set(false);
    this.timer.set(0);
    this.saveCheckpoint();
    this.broadcast();
    this.config.onTimerEnd?.();
  }

  private startPhase(kind: MusicPhase, seconds: number, end: () => void, audio: boolean): void {
    this.stopAllTimers();
    this.phase = kind;
    this.phaseSeconds = Math.max(0.1, Number(seconds) || 0.1);
    this.phaseEndHandler = end;
    const shown = Math.max(1, Math.ceil(this.phaseSeconds));
    this.timer.set(shown);
    this.config.onTimerTick?.(shown);
    this.audioPlaying.set(audio);
    this.schedulePhase(this.phaseSeconds, end);
    this.saveCheckpoint();
    this.broadcast();
  }

  private schedulePhase(seconds: number, end: () => void): void {
    this.stopClock();
    const ms = Math.max(0, Math.round(seconds * 1000));
    this.phaseRemainingMs = ms;
    this.phaseEndsAt = Date.now() + ms;
    if (ms <= 0) {
      end();
      return;
    }
    this.phaseEndHandler = end;
    const shown = Math.max(1, Math.ceil(ms / 1000));
    if (shown !== this.timer()) {
      this.timer.set(shown);
      this.config.onTimerTick?.(shown);
    }
    // PP-08: un solo intervallo allineato a `phaseEndsAt` (Date.now()). Se in
    // background i tick rallentano, al successivo si legge il tempo reale e la
    // fase cambia subito invece di contare i tick.
    this.countdown = setInterval(() => {
      if (this.isPaused()) return;
      const remaining = Math.max(0, this.phaseEndsAt - Date.now());
      this.phaseRemainingMs = remaining;
      if (remaining <= 0) {
        this.phaseRemainingMs = 0;
        this.stopClock();
        end();
        return;
      }
      const next = Math.max(0, Math.ceil(remaining / 1000));
      if (next !== this.timer()) {
        this.timer.set(next);
        this.config.onTimerTick?.(next);
      }
    }, 100);
  }

  private stopClock(): void {
    if (this.countdown) clearInterval(this.countdown);
    this.countdown = undefined;
  }

  private stopAllTimers(): void {
    this.stopClock();
  }

  // ------------------------------------------------------------ Prenotazione

  override canBuzz(): boolean {
    return this.isActive()
      && this.phase === 'LISTEN'
      && !this.buzzedPlayer()
      && !this.revealed();
  }

  override handleBuzz(playerName: string): void {
    // Una prenotazione per squadra per manca: chi ha già sbagliato rientra
    // alla manca successiva, non può riprovare sullo stesso brano.
    if (this.hasWrong(playerName)) return;
    if (!this.canBuzz()) return;
    super.handleBuzz(playerName);
  }

  protected onBuzz(_playerName: string): void {
    this.captureRemaining();
    this.stopAllTimers();
    this.audioPlaying.set(false);
    this.saveCheckpoint();
    this.broadcast();
  }

  /** Ferma i timer e fotografa i millisecondi rimasti, senza perdere il fade. */
  private captureRemaining(): void {
    if (this.phase === 'IDLE' || this.phaseEndsAt <= 0) return;
    this.phaseRemainingMs = Math.max(0, this.phaseEndsAt - Date.now());
  }

  protected onPause(): void {
    this.captureRemaining();
    this.stopAllTimers();
    this.audioPlaying.set(false);
    this.saveCheckpoint();
  }

  protected onResume(): void {
    // Il cronometro è della fase, non quello della modalità base.
    this.stopTimer();
    if (this.phase === 'IDLE') {
      this.saveCheckpoint();
      return;
    }
    if (this.buzzedPlayer()) {
      this.saveCheckpoint();
      return;
    }
    const end = this.phaseEndHandler;
    if (end) {
      const remainingMs = Math.max(1, this.phaseRemainingMs || this.timer() * 1000);
      this.audioPlaying.set(
        this.phase === 'LISTEN' || this.phase === 'REVEAL' || this.phase === 'FADE',
      );
      this.schedulePhase(remainingMs / 1000, end);
    }
    this.saveCheckpoint();
  }

  protected onAnswer(_playerName: string, _answer: any, _result: any): void {
    // Nessuna risposta da tastiera: si prenota e si parla col presentatore.
  }

  protected validateAnswer(_answer: any, timeMs: number): any {
    return {isCorrect: false, points: 0, timeMs};
  }

  protected onConfirmCorrect(_result: GameModeResult): void {
    this.stopAllTimers();
    this.audioPlaying.set(false);
    // La prenotazione aveva messo in pausa la modalità: il reveal che parte
    // subito dopo la conferma deve correre, non restare fermo su isPaused.
    this.isPaused.set(false);
    // Il reveal parte subito, pulito, senza filtro e dall'inizio del brano.
    this.startReveal();
  }

  protected onConfirmWrong(result: GameModeResult): void {
    this.stopAllTimers();
    this.audioPlaying.set(false);
    this.markWrong(result.playerName);
    this.buzzedPlayer.set(null);
    const remainingMs = Math.max(0, this.phaseRemainingMs || this.timer() * 1000);
    if (remainingMs <= 0) {
      this.startReveal();
      return;
    }
    // Il brano riprende dal punto in cui la prenotazione l'aveva fermato.
    // Non si ricomincia da capo: i trenta secondi sono uno solo.
    this.phase = 'LISTEN';
    this.phaseSeconds = LISTEN_SECONDS;
    const end = () => this.startReveal();
    this.phaseEndHandler = end;
    this.audioPlaying.set(true);
    this.schedulePhase(remainingMs / 1000, end);
    this.saveCheckpoint();
    this.broadcast();
  }

  protected onStop(): void {
    this.stopAllTimers();
    this.audioPlaying.set(false);
  }

  protected onCleanup(): void {
    this.stopAllTimers();
    this.audioPlaying.set(false);
    this.mancheIndex = 0;
    this.phase = 'IDLE';
    this.phaseRemainingMs = 0;
    this.phaseEndsAt = 0;
    this.wrongPlayers = [];
    this.songs = [];
  }

  protected async onTimeout(): Promise<void> {
    this.closeRound();
  }

  /** Il presentatore anticipa la manca successiva (dock TV / admin). */
  nextManche(): void {
    if (this.buzzedPlayer()) return;
    this.finishManche();
  }

  hasNextManche(): boolean {
    return this.mancheIndex < MANCHES;
  }

  // ---------------------------------------------------------------- Punti

  /**
   * Il brano giusto vale 200 punti in qualunque punto dei trenta secondi:
   * aspettare non conviene, perché il brano diventa via via più chiaro.
   * Una risposta sbagliata a voce costa 50 e chiude la manca per la squadra.
   */
  protected calculatePoints(isCorrect: boolean): number {
    return musicPointsFor(1, isCorrect);
  }

  // ------------------------------------------------------------- Ripresa TV

  /**
   * Riprende round, manca e secondi salvati: un refresh della TV a metà
   * manche non ricomincia i trenta secondi.
   */
  restore(secondsLeft: number, snapshot?: unknown): void {
    const checkpoint = snapshot as { revision?: number; state?: any } | null | undefined;
    const state = checkpoint?.state ?? {};
    const manche = Math.floor(Number(state.manche));
    if (!Number.isFinite(manche) || manche < 1) return;

    this.mancheIndex = Math.min(MANCHES, manche);
    this.roundNumber = Math.max(1, Number(state.round) || this.roundNumber);
    this.theme = String(state.theme ?? this.theme).trim();
    this.wrongPlayers = Array.isArray(state.wrongPlayers)
      ? state.wrongPlayers.map((name: unknown) => String(name))
      : [];
    this.isActive.set(true);
    this.isPaused.set(false);

    const savedPhase = String(state.phase ?? 'LISTEN').toUpperCase() as MusicPhase;
    if (savedPhase === 'IDLE') {
      // Round chiuso: la TV mostra la soluzione, non riapre l'ascolto.
      this.phase = 'IDLE';
      this.phaseRemainingMs = 0;
      this.phaseEndsAt = 0;
      this.revealed.set(true);
      this.isActive.set(false);
      this.audioPlaying.set(false);
      this.timer.set(0);
      this.broadcast();
      return;
    }
    const known: MusicPhase[] = ['LISTEN', 'REVEAL', 'FADE', 'BREATH'];
    this.phase = known.includes(savedPhase) ? savedPhase : 'LISTEN';

    const elapsed = Math.max(0, Date.now() - Number(state.savedAt || 0));
    const savedSeconds = Number(state.secondsLeft);
    const savedMs = Number(state.remainingMs);
    const phaseSeconds = this.phase === 'REVEAL'
      ? REVEAL_SECONDS
      : this.phase === 'FADE'
        ? FADE_OUT_SECONDS
        : this.phase === 'BREATH'
          ? BREATH_SECONDS
          : LISTEN_SECONDS;
    const startMs = Number.isFinite(savedMs) && savedMs >= 0
      ? Math.min(phaseSeconds * 1000, savedMs)
      : Number.isFinite(savedSeconds)
        ? Math.min(phaseSeconds, savedSeconds) * 1000
        : phaseSeconds * 1000;
    const remainingMs = Math.max(0, Math.round(startMs - elapsed));
    const remaining = remainingMs / 1000;

    this.phaseSeconds = phaseSeconds;
    this.phaseRemainingMs = remainingMs;
    this.phaseEndsAt = Date.now() + remainingMs;
    const shown = Math.max(0, Math.ceil(remaining));
    this.timer.set(shown);
    this.config.onTimerTick?.(shown);

    const buzzed = String(state.buzzedPlayer ?? '').trim();
    if (buzzed) this.buzzedPlayer.set(buzzed);

    if (this.phase === 'REVEAL' || this.phase === 'FADE' || this.phase === 'BREATH') {
      this.revealed.set(true);
    }
    if (this.buzzedPlayer()) {
      this.audioPlaying.set(false);
      this.broadcast();
      return;
    }

    const end = this.phase === 'LISTEN'
      ? () => this.startReveal()
      : this.phase === 'REVEAL'
        ? () => this.startFade()
        : this.phase === 'FADE'
          ? () => this.afterFade()
          : () => this.finishManche();
    this.phaseEndHandler = end;
    this.audioPlaying.set(
      this.phase === 'LISTEN' || this.phase === 'REVEAL' || this.phase === 'FADE',
    );
    this.schedulePhase(remaining, end);
    this.broadcast();
  }

  private saveCheckpoint(): void {
    this.config.onTvCheckpoint?.({
      type: this.type,
      revision: Date.now(),
      state: {
        round: this.roundNumber,
        theme: this.theme,
        manche: this.mancheIndex,
        phase: this.phase,
        secondsLeft: this.timer(),
        remainingMs: Math.max(0, Math.round(this.phaseRemainingMs)),
        savedAt: Date.now(),
        buzzedPlayer: this.buzzedPlayer(),
        wrongPlayers: [...this.wrongPlayers],
        revealed: this.revealed(),
      },
    });
  }

  private broadcast(): void {
    this.config.onBroadcast?.({
      action: 'MUSIC_PHASE',
      state: this.getDisplayData(),
      // La regia riceve la soluzione della manca aperta a ogni fase: senza,
      // quando la manca avanza da sola resta la campagna della prima.
      solution: this.currentSolution(),
    });
  }

  // ------------------------------------------------------------------ Vista

  private currentSong(): MusicSong {
    return this.songs[this.mancheIndex - 1] ?? {};
  }

  /**
   * Soluzione per la regia. Nei temi a risposta diversa dal titolo la regia
   * deve vedere quello che il pubblico deve indovinare: l'opera nella
   * «Colonne sonore», la marca nella «Pubblicità».
   */
  currentSolution(): string {
    const song = this.currentSong();
    // La campagna intera, non solo la marca: due spot della stessa marca
    // possono convivere nel round e la regia deve poterli distinguere.
    const campaign = String(song.campaign ?? '').trim();
    if (campaign) return campaign;
    const work = String(song.work ?? '').trim();
    if (work) return work;
    const title = String(song.title ?? '').trim();
    if (!title) return '';
    return [title, String(song.artist ?? '').trim()].filter(Boolean).join(' — ');
  }

  private nextSong(): MusicSong {
    return this.songs[this.mancheIndex] ?? {};
  }

  private hasWrong(playerName: string): boolean {
    const key = playerName.trim().toLowerCase();
    return this.wrongPlayers.some((name) => name.trim().toLowerCase() === key);
  }

  private markWrong(playerName: string): void {
    if (!playerName || this.hasWrong(playerName)) return;
    this.wrongPlayers = [...this.wrongPlayers, playerName];
  }

  private label(): string {
    if (this.mancheIndex < 1) return '';
    if (this.phase === 'REVEAL' || this.phase === 'FADE' || this.phase === 'BREATH' || this.revealed()) {
      return `Round ${this.roundNumber} · manca ${this.mancheIndex} di ${MANCHES} · reveal`;
    }
    return `Round ${this.roundNumber} · manca ${this.mancheIndex} di ${MANCHES} · ascolto · ${signedPoints(MUSIC_FIRST_LISTEN_POINTS)} / ${signedPoints(MUSIC_WRONG_PENALTY)}`;
  }

  getDisplayData() {
    const song = this.currentSong();
    const revealed = this.isRevealed();
    const soundtrack = this.theme.trim().toLowerCase() === SOUNDTRACK_THEME.toLowerCase();
    const advertising = this.theme.trim().toLowerCase() === AD_THEME.toLowerCase();
    return {
      question: advertising ? AD_QUESTION : soundtrack ? SOUNDTRACK_QUESTION : 'Indovina la canzone!',
      kicker: advertising ? 'PUBBLICITÀ' : soundtrack ? 'COLONNE SONORE' : 'INDOVINA LA CANZONE',
      round: this.roundNumber,
      theme: this.theme,
      themes: Array.isArray(this.payload?.themes) ? this.payload.themes : [],

      manche: this.mancheIndex,
      mancheTotal: MANCHES,
      listen: 1,
      listenSeconds: [LISTEN_SECONDS],
      phase: this.phase,
      phaseSeconds: this.phaseSeconds,
      timer: this.timer(),
      points: MUSIC_FIRST_LISTEN_POINTS,
      malus: Math.abs(MUSIC_WRONG_PENALTY),
      label: this.label(),

      // Offset del brano nella fase: ascolto (anche dopo una prenotazione
      // sbagliata), reveal pulito dall'inizio e ripresa del fade dal punto
      // esatto. `phaseRemainingMs` serve a Song per riprendere senza scatti.
      audioPlaying: this.audioPlaying(),
      audioOffset: this.phase === 'LISTEN'
        ? Math.max(0, LISTEN_SECONDS - this.phaseRemainingMs / 1000)
        : this.phase === 'REVEAL'
          ? Math.max(0, REVEAL_SECONDS - this.phaseRemainingMs / 1000)
          : this.phase === 'FADE'
            ? REVEAL_SECONDS + Math.max(0, FADE_OUT_SECONDS - this.phaseRemainingMs / 1000)
            : 0,
      phaseRemainingMs: Math.max(0, Math.round(this.phaseRemainingMs)),
      previewUrl: song.previewUrl ?? '',
      startAt: Math.max(0, Number(song.startAt) || 0),
      nextPreviewUrl: this.nextSong().previewUrl ?? '',
      albumCover: song.albumCover ?? '',
      songTitle: revealed ? song.title ?? '' : '',
      artist: revealed ? song.artist ?? '' : '',
      year: revealed ? song.year ?? '' : '',
      // L'opera è la soluzione del tema: si svela con il titolo, mai prima.
      work: revealed ? song.work ?? '' : '',
      workKind: revealed ? song.workKind ?? '' : '',
      // F-2: la campagna è la soluzione della Pubblicità, come l'opera. Arriva
      // già pulita dai telefoni: qui la vede solo la TV.
      campaign: revealed ? song.campaign ?? '' : '',

      buzzing: this.phase === 'LISTEN' && !this.buzzedPlayer(),
      buzzedPlayer: this.buzzedPlayer(),
      wrongPlayers: [...this.wrongPlayers],
      revealed,
    };
  }
}
