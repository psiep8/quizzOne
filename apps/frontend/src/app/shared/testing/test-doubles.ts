import { signal, WritableSignal } from '@angular/core';
import { EMPTY, Observable, of, Subject, throwError } from 'rxjs';

/**
 * Doppi di test condivisi.
 *
 * Le spec dei componenti non devono aprire WebSocket, chiamare HTTP o creare
 * elementi `Audio`: qui trovano dei sostituti minimi e osservabili.
 * La cartella è esclusa da `tsconfig.app.json`, quindi non finisce nel bundle.
 */

export interface BroadcastedStatus {
  destination: string;
  body: any;
}

export class FakeWebSocketService {
  readonly responses: WritableSignal<any[]> = signal<any[]>([]);
  readonly connected = signal(false);
  readonly connectionState = signal<'online' | 'reconnecting' | 'offline'>('online');
  readonly reconnectAttempts = signal(0);
  readonly lastConnectedAt = signal<number | null>(null);
  readonly connectedAt$ = new Subject<number>();

  readonly status$ = new Subject<any>();
  readonly responses$ = new Subject<any>();

  readonly broadcasted: BroadcastedStatus[] = [];
  private readonly lastStates = new Map<string, { gameId: number; payload: any }>();
  readonly publishedAnswers: Array<{
    gameId: number;
    playerName: string;
    answerIndex: number;
    responseTimeMs: number;
  }> = [];
  readonly publishedScreams: Array<{ gameId: number; playerName: string; intensity: number }> = [];
  readonly subscribedGames: number[] = [];

  subscribeToGame(gameId: number): void {
    this.subscribedGames.push(gameId);
  }

  sendAnswer(gameId: number, playerName: string, answerIndex: number, responseTimeMs: number): boolean {
    this.publishedAnswers.push({ gameId, playerName, answerIndex, responseTimeMs });
    return true;
  }

  sendScream(gameId: number, playerName: string, intensity: number): void {
    this.publishedScreams.push({ gameId, playerName, intensity });
  }

  broadcastStatus(gameId: number, payload: any): boolean {
    const action = typeof payload?.action === 'string' ? payload.action : '';
    if (action.endsWith('_STATE')) this.lastStates.set(action, { gameId, payload });
    this.broadcasted.push({ destination: `/app/game/${gameId}/status`, body: payload });
    return true;
  }

  lastStateFor(gameId: number, action: string): any | null {
    const entry = this.lastStates.get(action);
    return entry && entry.gameId === gameId ? entry.payload : null;
  }

  /** La TV salva la fotografia alla pausa: qui basta contare le chiamate. */
  persistCalls = 0;

  persistLastStates(): void {
    this.persistCalls++;
  }

  clearLastStates(): void {
    this.lastStates.clear();
  }

  setSessionToken(_token: string): void {}

  connect(): void {
    this.connected.set(true);
  }

  disconnect(): void {
    this.connected.set(false);
  }

  clearResponses(): void {
    this.responses.set([]);
  }
}

export class FakeGameService {
  readonly categories = [
    { id: 1, name: 'CULTURA GENERALE', active: true },
    { id: 2, name: 'MUSICA', active: true },
    { id: 3, name: 'FORTUNA', active: true },
  ];

  readonly savedLeaderboards: Array<{
    gameId: number;
    entries: Array<{ playerName: string; totalPoints: number }>;
  }> = [];

  saveLeaderboard(
    gameId: number,
    entries: Array<{ playerName: string; totalPoints: number }>,
  ): Observable<any> {
    this.savedLeaderboards.push({ gameId, entries });
    return of({ saved: true });
  }

  readonly savedRoundScores: Array<{
    gameId: number;
    roundIndex: number;
    type: string | null;
    entries: Array<{ playerName: string; points: number; totalPoints: number }>;
  }> = [];

  saveRoundScores(
    gameId: number,
    roundIndex: number,
    type: string | null,
    entries: Array<{ playerName: string; points: number; totalPoints: number }>,
  ): Observable<any> {
    this.savedRoundScores.push({ gameId, roundIndex, type, entries });
    return of({ saved: entries.length });
  }

  /** Classifica letta dal telefono quando la TV la manda in onda. */
  leaderboardEntries: Array<{ playerName: string; totalPoints: number }> = [];

  getLeaderboard(_gameId: number): Observable<{ entries: Array<Record<string, unknown>> }> {
    return of({ entries: this.leaderboardEntries });
  }

  getRoundScores(gameId: number): Observable<any> {
    return of({
      gameId,
      rounds: this.savedRoundScores
        .filter((round) => round.gameId === gameId)
        .map((round) => ({
          roundIndex: round.roundIndex,
          type: round.type,
          entries: round.entries,
        })),
    });
  }

  getCategories(): Observable<any[]> {
    return of(this.categories);
  }

  getActiveGame(_current?: number): Observable<{ gameId: number | null }> {
    return of({ gameId: 1 });
  }

  createGame(): Observable<any> {
    return of({ id: 1 });
  }

  getNextRound(_gameId: number): Observable<any> {
    return of({ id: 1, status: 'ACTIVE', roundIndex: 0, type: 'QUIZ', payload: {} });
  }

  getCurrentRound(_gameId: number): Observable<any> {
    return of({ id: 1, status: 'ACTIVE', roundIndex: 0, type: 'QUIZ', payload: {} });
  }

  closeRound(_gameId: number, _reason?: string): Observable<any> {
    return of({ closed: true });
  }

  readonly pauseCalls: number[] = [];
  readonly resumeCalls: number[] = [];

  pauseRound(gameId: number): Observable<any> {
    this.pauseCalls.push(gameId);
    return of({ paused: true });
  }

  resumeRound(gameId: number): Observable<any> {
    this.resumeCalls.push(gameId);
    return of({ resumed: true });
  }

  readonly openMancheCalls: Array<{ gameId: number; type: string }> = [];
  /** Scadenza restituita dal finto server alla prossima apertura di manche. */
  openMancheDeadline: number | null = null;

  openManche(gameId: number, type: string): Observable<any> {
    this.openMancheCalls.push({ gameId, type });
    const deadlineAt = this.openMancheDeadline ?? Date.now() + 90_000;
    return of({ opened: true, gameId, deadlineAt });
  }

  readonly ultimaLevels: Array<{ gameId: number; playerName: string; level: number }> = [];

  recordUltimaSpiaggiaLevel(gameId: number, playerName: string, level: number): Observable<any> {
    this.ultimaLevels.push({ gameId, playerName, level });
    return of({ saved: true });
  }

  resetGame(_gameId: number): Observable<any> {
    return of({ reset: true });
  }

  submitTimeline(_gameId: number, _playerName: string, _order: number[], _key?: string, _roundId?: string): Observable<any> {
    return of({});
  }

  readonly timelineAnswerCalls: Array<{ gameId: number; playerName: string; roundId: string }> = [];
  /** Ordine che il server considera già inviato: la spec lo imposta per il rientro. */
  savedTimelineOrder: number[] | null = null;

  timelineAnswer(gameId: number, playerName: string, roundId: string): Observable<any> {
    this.timelineAnswerCalls.push({ gameId, playerName, roundId });
    return of({
      roundId,
      playerName,
      answered: !!this.savedTimelineOrder,
      order: this.savedTimelineOrder ?? [],
    });
  }

  readonly bombaStateCalls: Array<{ gameId: number; playerName: string }> = [];

  getBombaState(gameId: number, playerName: string): Observable<any> {
    this.bombaStateCalls.push({ gameId, playerName });
    return of(null);
  }

  readonly bombaPickCalls: Array<{ gameId: number; playerName: string; cellId: number }> = [];

  pickBomba(gameId: number, playerName: string, cellId: number): Observable<any> {
    this.bombaPickCalls.push({ gameId, playerName, cellId });
    return of(null);
  }

  getCavalloQuestions(_gameId: number, category: string, count: number): Observable<any[]> {
    const total = Math.max(1, Math.min(20, count));
    return of(Array.from({ length: total }, (_, index) => ({
      question: `Domanda ${index + 1} di ${category}`,
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
      correctAnswer: 'A',
      category,
    })));
  }

  getArenaQuestion(_gameId: number, _category: string, playerId: string): Observable<any> {
    return of({
      question: 'Domanda di prova?',
      options: ['A', 'B'],
      correctAnswer: 'A',
      questionId: 'q-test',
      playerId,
    });
  }

  answerArenaQuestion(
    _gameId: number,
    _playerId: string,
    _questionId: string,
    answer: string,
  ): Observable<any> {
    return of({ correct: answer === 'A', totalScore: 10, correctAnswer: 'A' });
  }

  startSpeedRush(_gameId: number, _players: string[]): Observable<any> {
    return of({ active: true });
  }

  getSpeedRushTask(_gameId: number): Observable<any> {
    return of({ taskId: 'sr-test', kind: 'math', text: '2 + 2', options: [4, 5, 6] });
  }

  readonly speedAnswers: Array<{ taskId: string; answer: unknown }> = [];

  answerSpeedRush(_gameId: number, taskId: string, answer: unknown): Observable<any> {
    this.speedAnswers.push({ taskId, answer });
    return of({ correct: true, progress: 9, nextTask: null });
  }

  finishSpeedRush(_gameId: number): Observable<{ results: any[] }> {
    return of({ results: [] });
  }

  readonly quizManches: number[] = [];
  readonly quizAnswersSent: number[] = [];
  quizFailNext = false;

  startQuizManche(_gameId: number, manche: number, _roundStartId?: string, _secondsLeft?: number, _readingMs?: number): Observable<any> {
    this.quizManches.push(manche);
    return of({ mancheIndex: manche });
  }

  submitQuizAnswer(_gameId: number, optionIndex: number, manche: number, _roundStartId: string): Observable<any> {
    if (this.quizFailNext) {
      this.quizFailNext = false;
      return throwError(() => ({ error: { error: 'network' } }));
    }
    this.quizAnswersSent.push(optionIndex);
    return of({ isCorrect: true, points: 500, manche });
  }

  quizAnswers(_gameId: number): Observable<any> {
    return of({ mancheIndex: 0, answers: [] });
  }

  startBasket(_gameId: number, _players: string[]): Observable<any> {
    return of({ active: true });
  }

  getBasketState(_gameId: number): Observable<any> {
    return of({ active: true, score: 0, targetPull: 0.5, targetTolerance: 0.055 });
  }

  basketShot(_gameId: number, _shotId: string, _pull: number, _side: number): Observable<any> {
    return of({ made: false, points: 0, score: 0 });
  }

  finishBasket(_gameId: number): Observable<{ results: any[] }> {
    return of({ results: [] });
  }
}

export class FakeAiGeneratorService {
  readonly calls: Array<{
    gameId: number | null;
    category: string;
    type: string;
    difficulty: string;
    round?: number;
    restartRound?: number | null;
  }> = [];

  triggerNewAiRound(
    gameId: number | null,
    category: string,
    type: string,
    difficulty: string,
    round?: number,
    restartRound?: number | null,
  ): Observable<any> {
    this.calls.push({ gameId, category, type, difficulty, round, restartRound });
    return of({
      id: 1,
      status: 'ACTIVE',
      roundIndex: 0,
      type,
      payload: { question: 'Domanda AI?', options: ['A', 'B'], correctAnswer: 'A', type },
    });
  }
}

export class FakeAudioService {
  readonly played: string[] = [];
  readonly unlocked = signal(false);
  readonly audioBlocked = signal(false);
  readonly audioBlockReason = signal<string | null>(null);
  readonly contextState = signal<string>('none');
  startTvCalls = 0;
  readonly previewPlaying = signal(false);
  readonly preview: { url: string | null; loop: boolean } = { url: null, loop: false };
  unlockCalls = 0;

  readonly playPreview = (url: string, options?: { loop?: boolean }) => {
    this.preview.url = url;
    this.preview.loop = options?.loop !== false;
    this.previewPlaying.set(true);
    this.unlocked.set(true);
    this.audioBlocked.set(false);
    this.audioBlockReason.set(null);
    this.played.push(`preview:${url}`);
    return Promise.resolve(true);
  };
  readonly pausePreview = () => {
    this.previewPlaying.set(false);
    this.played.push('preview-pause');
  };
  readonly stopPreview = () => {
    this.previewPlaying.set(false);
    this.preview.url = null;
    this.played.push('preview-stop');
  };

  private fakeClip?: any;
  private fakeMusic?: any;

  prepareClip(url: string, fromSeconds = 0): HTMLAudioElement | undefined {
    if (!this.fakeClip) {
      this.fakeClip = {
        src: '', currentTime: 0, loop: false, paused: true, error: null, volume: 1,
        onended: null, onerror: null,
        play: () => { this.fakeClip.paused = false; return Promise.resolve(); },
        pause: () => { this.fakeClip.paused = true; },
      };
    }
    this.fakeClip.src = url;
    this.fakeClip.currentTime = fromSeconds;
    this.fakeClip.loop = false;
    this.fakeClip.paused = true;
    this.fakeClip.error = null;
    this.played.push(`clip:${url}`);
    return this.fakeClip as HTMLAudioElement;
  }

  playClip = () => {
    if (this.fakeClip) this.fakeClip.paused = false;
    this.played.push('clip-play');
    return Promise.resolve(!!this.fakeClip);
  };

  pauseClip = () => {
    if (this.fakeClip) this.fakeClip.paused = true;
    this.played.push('clip-pause');
  };

  stopClip = () => {
    if (this.fakeClip) {
      this.fakeClip.paused = true;
      this.fakeClip.currentTime = 0;
    }
    this.played.push('clip-stop');
  };

  prepareMusic(url: string): HTMLAudioElement | undefined {
    if (!this.fakeMusic) {
      this.fakeMusic = {
        src: '', currentTime: 0, loop: false, paused: true, volume: 1,
        crossOrigin: '', preload: '', error: null,
        play: () => { this.fakeMusic.paused = false; return Promise.resolve(); },
        pause: () => { this.fakeMusic.paused = true; },
      };
    }
    this.fakeMusic.src = url;
    this.fakeMusic.currentTime = 0;
    this.fakeMusic.loop = false;
    this.fakeMusic.paused = true;
    this.played.push(`music:${url}`);
    return this.fakeMusic as HTMLAudioElement;
  }

  preloadMusic = (url: string) => this.played.push(`preload-music:${url}`);

  playMusic = () => {
    if (this.fakeMusic) this.fakeMusic.paused = false;
    this.played.push('music-play');
    return Promise.resolve(!!this.fakeMusic);
  };

  pauseMusic = () => {
    if (this.fakeMusic) this.fakeMusic.paused = true;
    this.played.push('music-pause');
  };

  stopMusic = () => {
    if (this.fakeMusic) {
      this.fakeMusic.paused = true;
      this.fakeMusic.currentTime = 0;
    }
    this.played.push('music-stop');
  };

  markMusicStopped = () => this.played.push('music-stopped');

  mediaSource(_element: HTMLAudioElement): MediaElementAudioSourceNode | undefined {
    return undefined;
  }

  readonly startAmbient = () => this.played.push('ambient');
  readonly stopAmbient = () => this.played.push('stop-ambient');
  readonly pauseBeds = () => this.played.push('pause-beds');
  readonly resumeBeds = () => this.played.push('resume-beds');
  readonly setGameBed = (type: string | null) => this.played.push(`bed-${type ?? 'lobby'}`);
  readonly setBedLoop = (id: string) => this.played.push(`bed-loop-${id}`);
  readonly setQuestionActive = (open: boolean) => this.played.push(open ? 'question-open' : 'question-closed');
  readonly setActBed = (act: number | null) => this.played.push(`act-${act ?? 'none'}`);
  readonly masterVolume = signal(1);
  readonly play = (id: string) => {
    this.played.push(`play-${id}`);
    return true;
  };
  readonly recentTicks = () => [];
  readonly playJoin = () => this.played.push('join');
  readonly playChip = () => this.played.push('chip');
  readonly playGong = () => this.played.push('gong');
  readonly playTimeUp = () => this.played.push('time-up');
  readonly playRankReveal = (position: number) => this.played.push(`rank-reveal-${position}`);
  readonly playRacketHit = () => this.played.push('racket');
  readonly playMarbleHit = () => this.played.push('marble-hit');
  readonly playMarbleWall = () => this.played.push('marble-wall');
  readonly playMarbleSurface = (soft = false) =>
    this.played.push(soft ? 'marble-surface-soft' : 'marble-surface-hard');
  readonly startMarbleBed = (trackId?: string | null) =>
    this.played.push(`marble-bed-${trackId ?? 'none'}`);
  readonly stopMarbleBed = () => this.played.push('stop-marble-bed');
  readonly setMasterVolume = (value: number) => this.masterVolume.set(value);
  readonly preloadAct = (_act: number | null) => this.played.push('preload-act');
  readonly warmBed = (_file: string) => undefined;
  readonly playCountdownTick = () => this.played.push('countdown-tick');
  readonly playCountdownBong = () => this.played.push('countdown-bong');
  readonly playElimination = () => this.played.push('elimination');
  readonly playPodium = () => this.played.push('podium');
  readonly playPodiumReveal = (position: number) => this.played.push(`podium-reveal-${position}`);
  readonly playDrumroll = (_seconds = 2, _strength = 0.6) => this.played.push('drumroll');
  readonly playTick = () => this.played.push('tick');
  readonly playWhoosh = () => this.played.push('whoosh');
  readonly startHeartbeat = (_intensity = 0) => this.played.push('heartbeat');
  readonly stopHeartbeat = () => this.played.push('stop-heartbeat');
  readonly startSuspense = (round: number) => this.played.push(`suspense-${round}`);
  readonly stopSuspense = () => this.played.push('stop-suspense');
  readonly startClock = () => this.played.push('clock');
  readonly stopClock = () => this.played.push('stop-clock');
  readonly playBell = () => this.played.push('bell');
  readonly playCorrect = () => this.played.push('correct');
  readonly playWrong = () => this.played.push('wrong');
  readonly playApplause = () => this.played.push('applause');
  readonly playBombSiren = () => this.played.push('bomb-siren');
  readonly playFuse = () => this.played.push('fuse');
  readonly playExplosion = () => this.played.push('explosion');
  readonly playReveal = () => this.played.push('reveal');
  readonly playBonusEntrance = (type: string) => this.played.push(`bonus-entrance-${type}`);
  readonly playRouletteTicks = (_ms = 0, _offsetSeconds = 0, _restart = false) => this.played.push('roulette-ticks');
  readonly playRouletteLanding = () => this.played.push('roulette-landing');
  readonly stopAll = () => this.played.push('stop-all');
  readonly setOwner = (owner: string) => this.played.push(`owner-${owner}`);
  readonly resetAudio = () => this.played.push('reset-audio');
  readonly endSession = () => this.played.push('end-session');
  readonly channelSnapshot = () => [];

  isEnabled(): boolean {
    return true;
  }

  toggleAudio(): void {}

  context(): AudioContext | undefined {
    return undefined;
  }

  output(): AudioNode | undefined {
    return undefined;
  }

  startTvAudio(): void {
    this.startTvCalls++;
  }

  unlock(): Promise<boolean> {
    this.unlockCalls++;
    this.unlocked.set(true);
    this.audioBlocked.set(false);
    this.audioBlockReason.set(null);
    return Promise.resolve(true);
  }
}

export class FakeSwUpdate {
  readonly isEnabled = false;
  readonly versionUpdates = EMPTY;
  readonly activateUpdate = () => Promise.resolve(false);
  readonly checkForUpdate = () => Promise.resolve(false);
}

/**
 * Doppio del livello di affidabilità: nessuna HTTP, nessun localStorage.
 * La spec verifica il comportamento del componente, non la rete.
 */
export class FakeReliabilityService {
  /** La TV dei test nasce abilitata alla regia, come quella aperta col segreto. */
  readonly regia = signal(true);
  readonly online = signal(true);
  readonly syncing = signal(false);
  readonly stateVersion = signal(0);
  readonly seq = signal(0);
  readonly lastSyncAt = signal<number | null>(null);
  readonly sessionToken = signal<string | null>(null);
  readonly resumedSession = signal(false);
  readonly duplicateDisplay = signal(false);
  readonly serverSkewMs = signal(0);
  readonly lastError = signal<string | null>(null);
  readonly reconnectCount = signal(0);
  readonly syncState$ = new Subject<any>();
  readonly syncEvent$ = new Subject<any>();
  readonly sessionRevoked$ = new Subject<void>();
  readonly started: Array<{ gameId: number; role: string; playerName?: string }> = [];
  /** Tentativi di avvio che i test possono far fallire, uno per chiamata. */
  startFailures = 0;
  readonly controlSecrets: Array<string | null> = [];
  /** Segreto memorizzato al momento dell'apertura sessione. */
  readonly secretAtStart: Array<string | null> = [];

  async start(gameId: number, role: string, playerName = ""): Promise<boolean> {
    this.started.push({ gameId, role, playerName });
    this.secretAtStart.push(this.controlSecrets.at(-1) ?? null);
    if (this.startFailures > 0) {
      this.startFailures -= 1;
      return false;
    }
    return true;
  }

  stop(): void {}

  setControlSecret(secret: string | null): void {
    this.controlSecrets.push(secret);
  }

  forgetSession(): void {}

  readonly setteMezzoStates: Array<unknown | null> = [];

  saveSetteMezzoState(state: unknown | null): void {
    this.setteMezzoStates.push(state);
  }

  readonly tvCheckpoints: Array<{ mode: string; roundIndex: number; revision: number; state: unknown }> = [];

  saveTvCheckpoint(checkpoint: { mode: string; roundIndex: number; revision: number; state: unknown }): void {
    this.tvCheckpoints.push(checkpoint);
  }

  readonly bonusActs: Array<{ act: number; type: string; status: string }> = [];

  saveBonusAct(bonus: { act: number; type: string; status: string }): void {
    this.bonusActs.push(bonus);
  }

  readonly bonusSessions: Array<{
    act: number;
    type: string;
    status: string;
    state?: unknown;
    scores?: Array<{ playerName: string; score: number }>;
    paused?: boolean;
    reset?: boolean;
  }> = [];

  readonly observedBonusRevisions: number[] = [];

  observeBonusRevision(revision: unknown): void {
    const value = Number(revision);
    if (Number.isFinite(value) && value >= 0) this.observedBonusRevisions.push(Math.floor(value));
  }

  saveBonusSession(update: {
    act: number;
    type: string;
    status: string;
    state?: unknown;
    scores?: Array<{ playerName: string; score: number }>;
    paused?: boolean;
    reset?: boolean;
  }): void {
    this.bonusSessions.push(update);
  }

  token(): string | null {
    return this.sessionToken();
  }

  serverNow(): number {
    return Date.now();
  }

  deviceId(): string {
    return 'device-test';
  }

  idempotencyKey(kind: string, discriminator: string): string {
    return `${kind}:${discriminator}`;
  }

  async ensureSession(): Promise<boolean> {
    return true;
  }

  /** Codice regia: nei test parte spento, così la lobby non avvia timer. */
  requestPairingCodeResult: { code: string; ttlSeconds: number; expiresAt?: number } | null = null;
  pairingStatusResult: { code: string | null; expiresAt: number; ttlSeconds: number } | null = null;

  async requestPairingCode(): Promise<{ code: string; ttlSeconds: number; expiresAt?: number } | null> {
    return this.requestPairingCodeResult;
  }

  async pairingCodeStatus(): Promise<{ code: string | null; expiresAt: number; ttlSeconds: number } | null> {
    return this.pairingStatusResult;
  }

  /** Abbinamenti chiesti dal pannello: i test verificano il codice inviato. */
  readonly paired: Array<{ gameId: number; code: string }> = [];

  async pairAdmin(gameId: number, code: string): Promise<boolean> {
    this.paired.push({ gameId, code });
    return true;
  }

  async sync(): Promise<void> {}

  async heartbeat(): Promise<void> {}

  /** Risposta da restituire a `diagnostics`; i test la impostano quando serve. */
  diagnosticsResult: any | null = null;

  async diagnostics(): Promise<any | null> {
    return this.diagnosticsResult;
  }

  /** Seme degli ingressi a sorpresa: nei test è fisso, così la scena è nota. */
  readonly bonusSeedRequests: number[] = [];
  async bonusEntranceSeed(gameId = 0): Promise<number> {
    this.bonusSeedRequests.push(gameId);
    return 424242;
  }
}
