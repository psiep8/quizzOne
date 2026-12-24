import { GamePhase } from '../../shared/enums/game-phase';
import { WsAction } from '../../shared/enums/ws-action';
import { bonusEntranceFor, type BonusEntranceEntry } from '../../shared/bonus-entrances';
import type { AudioEventId } from '../../core/services/audio-catalog';
import * as QRCode from 'qrcode';


import {
  Component,
  signal,
  inject,
  OnInit,
  HostListener,
  OnDestroy,
  ChangeDetectorRef,
  DestroyRef,
  computed,
  ChangeDetectionStrategy,
  effect,
  isDevMode,
  NgZone
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { trigger, transition, style, animate } from '@angular/animations';
import { firstValueFrom } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { GameRound, GameService } from '../../core/services/game.service';
import { WebSocketService } from '../../core/websocket/web-socket.service';
import { AiGeneratorService } from '../../core/services/ai-generator-service';
import { GameModeService } from '../../core/services/game-mode-factory.service';
import { RoundManagerService } from '../../core/services/round-manager.service';
import { LeaderboardService, PlayerScore } from '../../core/services/leaderboard.service';
import { AudioService } from '../../core/services/audio.service';
import { PlayerAvatarService } from '../../core/services/player-avatar.service';
import { ButtonTestService, ButtonTestSnapshot } from '../../core/services/button-test.service';
import { teamReadiness } from '../../shared/models/team-readiness';
import { gameCode } from '../../shared/game-code';
import { AppTheme, ThemeService } from '../../core/services/theme.service';
import { ReliabilityService } from '../../core/services/reliability.service';
import { CacciaApiService } from '../../core/services/caccia-api.service';
import { CacciaRegiaService } from '../../core/services/caccia-regia.service';
import { CACCIA_BASE, loadCacciaIndex } from '../caccia/prova/caccia-map';
import { CACCIA_TEMA_DEFAULT } from '../caccia/personaggi/caccia-personaggi';
import { DiagnosticLog, stuckTickLoops, tickStorm } from '../../core/services/diagnostic-log';
import { slotTickSchedule } from './slot-roll';
import { ConnectionBadge } from '../../shared/components/connection-badge/connection-badge.component';

import { ImageBlur } from '../games/image-blur/image-blur.component';
import { Quiz } from '../games/quiz/quiz.component';
import { WheelFortune } from '../games/wheel-fortune/wheel-fortune.component';
import { Song } from '../games/song/song.component';
import { environment } from '../../core/environment/environment';
import { GAME_MODE_TYPES } from '../../shared/enums/game-mode-type';
import { GameModeConfig, GameModeType, IGameMode } from '../../shared/models/game-mode-type';
import { LeaderboardQuick } from './leaderboard/leaderboard-quick-component/leaderboard-quick.component';
import { LeaderboardDetailed } from './leaderboard/leaderboard-detailed-component/leaderboard-detailed.component';
import {
  type RoundScoreHistory,
  type RoundScoreRound,
} from './leaderboard/leaderboard-detailed-component/leaderboard-film';
import { RoundRecap } from './round-recap/round-recap.component';
import { recapRows, shouldRecap, type RecapRow } from './round-recap/round-recap-model';
import { ArenaComponent } from '../games/arena/arena.component';
import { Timeline } from '../games/timeline/timeline.component';
import { TimeBuzzer } from '../games/time-buzzer/time-buzzer.component';
import { Bomba } from '../games/bomba/bomba.component';
import { SpeedRush } from '../games/speed-rush/speed-rush.component';
import { TennisBattle } from '../games/tennis-battle/tennis-battle.component';
import { UltimaSpiaggia } from '../games/ultima-spiaggia/ultima-spiaggia.component';
import { Azzardo } from '../games/azzardo/azzardo.component';
import { levelForOccurrence } from '../games/azzardo/azzardo-rules';
import { preloadSetteCards } from '../games/sette-e-mezzo/carte-napoletane';
import { demoScriptFor } from './demo-scripts';
import { DemoStageComponent } from './demo-stage.component';
import { StageRunner } from './stage-runner';
import { ALIVE_SEED, AliveDirective, AliveRuntime, aliveBubbles } from './alive';
import { TV_TIMING, countdownNumbers, stageFor, type StagePhase } from './tv-timing';
import { REVEAL_DELAY_MS, scoringRuleFor } from '../../shared/models/scoring-rules';
import { TvKeepAlive } from './tv-keepalive';
import { ROUNDS_PER_ACT } from '../../shared/schedule';
import { GAME_TIMINGS } from '../../shared/models/game-timings';

/**
 * Quante fotografie delle presenze devono mancare prima di togliere una squadra
 * a zero punti. Una sola può essere in ritardo: chi è appena entrato sparirebbe.
 */
const PRESENCE_MISSES_BEFORE_FORGET = 2;
/** Attese fra i tentativi della sessione TV: rapide all'avvio, poi stabili. */
const TV_SESSION_RETRY_MS = 800;
const TV_SESSION_RECOVERY_MS = 4000;
/** Ruota: la frase resta in scena perché il presentatore la dica. */
const WHEEL_REVEAL_MS = 6000;
/** Indovina chi: foto nitida e nome restano in scena prima della manche dopo (NF-06). */
const IMAGE_BLUR_REVEAL_MS = GAME_TIMINGS.IMAGE_BLUR.revealSeconds * 1000;
import { BonusType, BONUS_LABELS, BONUS_TYPES } from '../../shared/models/bonus-type';

/** Stato che il telefono sa applicare, per ogni round con eventi in diretta. */
const ROUND_STATE_ACTIONS: Partial<Record<GameModeType, WsAction>> = {
  QUIZ: WsAction.QUIZ_STATE,
  TIME_BUZZER: WsAction.TIME_BUZZER_STATE,
  TENNIS_BATTLE: WsAction.TENNIS_BATTLE_STATE,
  ULTIMA_SPIAGGIA: WsAction.ULTIMA_SPIAGGIA_STATE,
  AZZARDO: WsAction.AZZARDO_STATE,
  BIGLIE: WsAction.BIGLIE_STATE,
};

/** Stato del bonus: Casino 5 manche e numero secco condividono la stessa ruota. */
const BONUS_STATE_ACTIONS: Record<BonusType, WsAction> = {
  KARAOKE: WsAction.KARAOKE_STATE,
  SETTE_E_MEZZO: WsAction.SETTE_MEZZO_STATE,
  // La Caccia vive sulla sua schermata: dopo un refresh si rimanda il PLAY
  // ai telefoni, che è l'unico stato che la TV conserva.
  CACCIA: WsAction.CACCIA_NAV,
  CAVALLO: WsAction.CAVALLO_STATE,
  CASINO: WsAction.CASINO_STATE,
};

/** D-1: la Caccia gioca cinque minuti sulla mappa della serata. */
const CACCIA_GAME_SECONDS = 300;
import { CasinoBonus } from '../bonus/casino/casino-bonus.component';
import { KaraokeService, type KaraokeStatus } from '../bonus/karaoke/karaoke.service';
import { KaraokeBonus } from '../bonus/karaoke/karaoke-bonus.component';
import { CavalloBonus } from '../bonus/cavallo/cavallo-bonus.component';
import { Biglie } from '../games/biglie/biglie.component';
import { SetteEMezzoBonus } from '../bonus/sette-e-mezzo/sette-e-mezzo-bonus.component';
import { BonusEntrance } from '../bonus/bonus-entrance/bonus-entrance.component';
import { CacciaTvComponent } from '../caccia/tv/caccia-tv.component';
import { CASINO_BONUS_TYPES } from '../../shared/models/bonus-type';

type TvPhase = 'IDLE' | 'SPINNING' | 'SELECTED' | 'QUESTION' | typeof GamePhase.INTRO;

/** Punti del round aperto: il verdetto del vincitore deve sopravvivere al refresh. */
const ROUND_POINTS_KEY = 'roundPoints';
/** Fotografia della classifica all'apertura di ogni round: serve a rigiocarlo. */
const ROUND_START_SNAPSHOTS_KEY = 'roundStartSnapshots';
/** Scrittura di classifica in coda (debounce 250 ms) non ancora confermata. */
const PENDING_LEADERBOARD_KEY = 'leaderboardPending';

/**
 * Bolle dei temi Musica: id sintetici (non sono le 16 categorie del Quiz) e
 * posizioni fisse sul tabellone, con il colore preso dalla palette.
 */
const MUSIC_THEME_BASE = 9000;
const MUSIC_THEME_LAYOUT = [
  { top: '6%', left: '7%', color: 'var(--acid)' },
  { top: '4%', left: '38%', color: 'var(--tomato)' },
  { top: '9%', left: '70%', color: 'var(--cobalt)' },
  { top: '34%', left: '20%', color: 'var(--mustard)' },
  { top: '30%', left: '52%', color: 'var(--mint)' },
  { top: '38%', left: '80%', color: 'var(--acid)' },
  { top: '64%', left: '5%', color: 'var(--cobalt)' },
  { top: '70%', left: '34%', color: 'var(--tomato)' },
  { top: '62%', left: '63%', color: 'var(--mustard)' },
  { top: '78%', left: '86%', color: 'var(--mint)' },
] as const;

@Component({
  selector: 'app-game-component',
  standalone: true,
  imports: [
    CommonModule,
    ConnectionBadge,
    WheelFortune,
    Quiz,
    ImageBlur,
    Song,
    LeaderboardQuick,
    LeaderboardDetailed,
    RoundRecap,
    ArenaComponent,
    Timeline,
    TimeBuzzer,
    Bomba,
    SpeedRush,
    TennisBattle,
    UltimaSpiaggia,
    Azzardo,
    CasinoBonus,
    KaraokeBonus,
    CavalloBonus,
    CacciaTvComponent,
    Biglie,
    SetteEMezzoBonus,
    BonusEntrance,
    DemoStageComponent,
    AliveDirective
  ],
  templateUrl: './game.component.html',
  styleUrls: ['./game.component.css', './restyle.css', './alive.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // La classifica occupa lo schermo intero e la dock le sta sopra: la scena
  // usa questa classe per lasciare libera la fascia in alto.
  host: {
    '[class.leaderboard-open]': 'isShowingLeaderboard()',
    // La dock comandi può stare a schermo (solo con `?debug=1`): le scene a
    // tutta pagina le lasciano la fascia in alto.
    '[class.commands-open]': 'commandsVisible()',
    // La regia ferma la ripartenza automatica anche da tastiera; sul
    // riepilogo del round ESC è la pausa, non un salto al gioco dopo.
    '(document:keydown.escape)': 'onEscapeKey()',
  },
  animations: [
    trigger('fadeInOut', [
      transition(':enter', [
        style({ opacity: 0, transform: 'scale(0.8)' }),
        animate('300ms ease-out', style({ opacity: 1, transform: 'scale(1)' }))
      ])
    ])
  ]
})
export class GameComponent implements OnInit, OnDestroy {
  public ws = inject(WebSocketService);
  private gameService = inject(GameService);
  private aiService = inject(AiGeneratorService);
  private gameModeService = inject(GameModeService);
  private cdr = inject(ChangeDetectorRef);
  private zone = inject(NgZone);


  public roundManager = inject(RoundManagerService);
  private leaderboardService = inject(LeaderboardService);
  private karaokeService = inject(KaraokeService);
  private cacciaApi = inject(CacciaApiService);
  private cacciaRegia = inject(CacciaRegiaService);
  private buttonTests = inject(ButtonTestService);
  public audioService = inject(AudioService);
  public theme = inject(ThemeService);
  // La TV tiene vivo il canale avatar per tutta la serata, non solo in classifica.
  readonly playerAvatars = inject(PlayerAvatarService);


  allCategories = signal<any[]>([]);
  round = signal<GameRound | null>(null);
  currentMode = signal<IGameMode | null>(null);


  /** L'intro è una fase della TV, non una modale separata: così il resto
   *  della schermata sa sempre cosa sta mostrando. */
  private readonly introSeenKey = 'quizzone.intro.seen';
  private readonly introSeen = localStorage.getItem(this.introSeenKey) === '1';
  phase = signal<TvPhase>(this.introSeen ? 'IDLE' : GamePhase.INTRO);
  readonly introVisible = computed(() => this.phase() === GamePhase.INTRO);
  /** Senza token di sessione la TV non è abbinata: la lobby lo dice invece di
   *  sembrare pronta mentre il badge resta OFFLINE. */
  readonly tvUnpaired = computed(() => !this.reliability.sessionToken());
  readonly introReducedMotion = signal(
    typeof window !== 'undefined'
    && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  );
  readonly introDurationMs = signal(7800);
  /** I browser sbloccano l'audio solo dopo un gesto: il pulsante lo dichiara. */
  readonly audioArmed = signal(false);
  /** Icone statiche: raccontano i giochi della serata, non sono decorazione. */
  readonly introIcons = [
    { glyph: '?', label: 'QUIZ' },
    { glyph: '♫', label: 'MUSICA' },
    { glyph: '◉', label: 'IMMAGINI' },
    { glyph: '⌛', label: 'TEMPO' },
    { glyph: '♠', label: 'CARTE' },
    { glyph: '⚄', label: 'AZZARDO' },
    { glyph: '◎', label: 'ARENA' },
    { glyph: '★', label: 'CLASSIFICA' },
  ];
  private introTimer?: ReturnType<typeof setTimeout>;
  private phaseBeforeIntro: Exclude<TvPhase, typeof GamePhase.INTRO> = 'IDLE';
  isSpinning = signal(false);
  selectedCategoryId = signal<number | null>(null);
  showQuestion = signal(false);
  /**
   * N-10b: la scena Musica si monta quando il mode è pronto (durante il rullo
   * categorie, 4 s prima del reveal) e si accende solo con `showQuestion`.
   * Il primo render costa un task lungo: farlo qui lo toglie dall'ingresso
   * misurato e, in sala, dal fotogramma in cui la scena appare.
   */
  readonly sceneMounted = computed(() => {
    if (this.showQuestion()) return true;
    const mode = this.currentMode();
    // Solo un mode completo: la scena legge `getDisplayData()` appena monta, e
    // un MUSIC senza dati (mode finto nei test, mode a metà costruzione) non
    // deve far esplodere il primo render.
    return mode?.type === 'MUSIC'
      && typeof (mode as { getDisplayData?: unknown }).getDisplayData === 'function';
  });
  showTypeReveal = signal<string | null>(null);
  timer = signal(0);
  isPaused = signal(false);

  /** PP-08: wake lock schermo e Web Lock per la TV in secondo piano. */
  private readonly keepAlive = new TvKeepAlive();
  /** Vita continua: bolle e livelli, con la riduzione automatica sotto i 50 fps. */
  readonly alive = new AliveRuntime();
  readonly aliveFps = signal(60);
  readonly aliveReduced = signal(false);
  readonly perfMode = signal(false);
  private readonly bubbles = aliveBubbles(ALIVE_SEED);
  /** Sotto i 50 fps restano poche bolle: il respiro non si spegne. */
  readonly visibleBubbles = computed(() =>
    this.aliveReduced() ? this.bubbles.slice(0, Math.ceil(this.bubbles.length / 3)) : this.bubbles);
  private aliveFrame?: number;
  /** Pausa di suspense fra la scadenza e il reveal. */
  revealPending = signal(false);
  /** Serata finita: il pannello resta in scena al posto di un alert bloccante. */
  gameOverNotice = signal(false);
  demoType = signal<string | null>(null);
  /** Test locale della regia: il round scelto non deve far ripartire bonus o classifiche. */
  private localTestMode = false;
  /**
   * Banco di prova del Karaoke (`?karaoke-demo=1`): cinque manche con testi
   * finti e clip muta, per percorrere stop, silenzio, prenotazione, verdetto,
   * riapertura, pausa e ricarica senza toccare i testi protetti.
   */
  readonly karaokeDemo = signal(
    new URLSearchParams(window.location.search).get('karaoke-demo') === '1',
  );
  /** Canzoni cantabili: la lobby le dichiara, la scaletta salta il bonus se mancano. */
  readonly karaokeStatus = signal<KaraokeStatus | null>(null);
  /** Modalità regia: mostra il copione del presentatore accanto alla demo. */
  readonly regiaMode = signal(
    new URLSearchParams(window.location.search).get('regia') === '1',
  );
  /** Fase della regia scenica: decide cosa il pubblico vede e cosa aspetta. */
  readonly stagePhase = signal<StagePhase>('idle');
  /** Numero del 3-2-1 a schermo, `null` fuori dal conto alla rovescia. */
  readonly stageCountdown = signal<number | null>(null);
  /** Domanda in lettura: il presentatore la legge, le opzioni non ci sono. */
  readonly stageReading = signal<string | null>(null);
  private readonly stage = new StageRunner({
    onPhase: (phase) => this.onStagePhase(phase),
  });
  /** Il round è aperto ma la sua scadenza è ferma per l'introduzione. */
  private introHold = false;
  /** Scadenza assoluta del round aperto, annunciata ai telefoni col via. */
  private roundDeadlineAtMs = 0;
  /** Seme degli ingressi per partita: lo decide il server, la TV lo ricorda. */
  private readonly bonusSeedByGame = new Map<number, number>();
  private countdownTimer?: ReturnType<typeof setInterval>;
  /** PP-08: istante di partenza del 3-2-1 sul clock reale. */
  private countdownStartedAt = 0;
  /** Canali audio attivi: pannello di sala dietro `?audiodebug=1`. */
  readonly audioDebug = signal(
    new URLSearchParams(window.location.search).get('audiodebug') === '1',
  );
  readonly audioDebugRows = signal<Array<{ channel: string; label: string; owner: string }>>([]);
  /** Registro datato della voce N-07b (console: `quizzOneDiag()`). */
  private readonly diagnostic = inject(DiagnosticLog);
  private audioDiagnosticTimer?: ReturnType<typeof setInterval>;
  /** Tipo estratto in attesa che la scena sia montata (N-33). */
  readonly openingRoundType = signal<GameModeType | null>(null);
  /** Q-01: pannello diagnostico del bonus, nascosto dietro `?debug=1`. */
  readonly bonusDebug = signal(
    new URLSearchParams(window.location.search).get('debug') === '1',
  );
  readonly lastBonusAction = signal('—');
  readonly bonusGuardReason = signal('libero');
  bonusActive = signal(false);
  bonusType = signal<BonusType | null>(null);
  /** Stato completo del bonus da riaprire dopo un refresh, letto dal server. */
  bonusResume = signal<any | null>(null);
  /** Caccia: la mappa gira nello stage e la chiusura arriva dalla sua FINE. */
  private cacciaStopped = false;
  /** Vero solo tra start e fine: evita uno STOP a una caccia mai avviata. */
  private cacciaRunning = false;
  /** Mano del Sette e Mezzo senza timer: solo in simulazione (`?sim=1&mano=telefono`). */
  readonly manualHand = signal(false);
  /** Ingresso scenografico in corso: il bonus vero parte alla fine. */
  bonusEntrance = signal<BonusType | null>(null);
  /** L'ingresso a sorpresa scelto per questa partita (uno per bonus). */
  bonusEntranceEntry = signal<BonusEntranceEntry | null>(null);
  bonusShowResult = signal(false);
  bonusResult = signal<Array<{ playerName: string; score: number }>>([]);
  autoAdvanceSeconds = signal(0);
  animatedCategoryId = signal<number | null>(null);
  /** Roll da slot machine: nomi che scorrono prima di svelare la categoria. */
  readonly slotRolling = signal(false);
  readonly slotRollName = signal('');
  /** Bolle già chiuse: dal rullo in poi non devono più tornare a schermo. */
  readonly bubblesDismissed = signal(false);
  /**
   * Musica: gli undici temi restano fermi sul tabellone prima di girare, così il
   * pubblico legge le categorie e capisce che gioco sta per cominciare.
   */
  readonly bubblesStill = signal(false);


  showResetModal = signal(false);
  showResultPopup = signal(false);
  resultType = signal<'correct' | 'wrong'>('correct');
  resultPoints = signal(0);
  resultPlayerName = signal('');


  showLeaderboardQuick = signal(false);
  showLeaderboardDetailed = signal(false);
  /** Storico server passato alla classifica «da film» (N-15). */
  readonly leaderboardHistory = signal<RoundScoreHistory | null>(null);
  /** Ultimi round scritti dalla TV: coprono la finestra fra PUT e rilettura. */
  private readonly roundHistoryCache = new Map<number, RoundScoreRound>();
  private roundHistoryGameId = 0;
  /** N-11: riepilogo con punti fatti e persi nel round, prima di bonus e classifica. */
  readonly roundRecapOpen = signal(false);
  readonly roundRecapRows = signal<RecapRow[]>([]);
  readonly roundRecapLabel = signal('');
  /** Q-05: pausa fra un atto e il successivo, decisa dalla regia. */
  actPause = signal(false);
  actPauseSeconds = signal(180);
  actPauseLeft = signal(180);
  private actPauseTimer?: ReturnType<typeof setInterval>;
  private actPauseDeadlineAt = 0;
  /** PP-08: scadenza reale dell'attesa automatica e tempo congelato in pausa. */
  private autoAdvanceDeadlineAt = 0;
  private autoAdvanceRemainingMs = 0;
  private autoAdvancePaused = false;
  /** La flash aperta dopo la pausa deve far partire il primo round del nuovo atto. */
  private flashResumePending = false;
  roundInfo = signal<string>('');
  isShowingLeaderboard = signal(false);
  pendingLeaderboardType = signal<'QUICK' | 'DETAILED' | null>(null);

  readonly reliability = inject(ReliabilityService);
  currentGameId = signal<number>(1);

  /**
   * Round rimasto aperto sul server quando la TV si collega (refresh o altro
   * dispositivo). Non si riapre da soli: le fasi interne dei giochi vivono in
   * TV, quindi il presentatore sceglie se riprendere o chiudere.
   */
  readonly recoveredRound = signal<{
    type: GameModeType;
    label: string;
    secondsLeft: number;
    resumable: boolean;
    paused: boolean;
  } | null>(null);
  private recoveredPayload: any = null;
  private recoveredQuizRoundStartId = '';
  private recoveredSetteMezzoState: any = null;
    /** Checkpoint TV del round precedente: uno solo, con la modalità che lo ha scritto. */
  private recoveredTvCheckpoint: { type: GameModeType; value: any } | null = null;
  /** Stato del round Biglie da riprendere, letto dal checkpoint del server. */
  readonly biglieResume = signal<any | null>(null);
  /** Indice del round aperto secondo il server: può restare dietro alla scaletta. */
  private serverRoundIndex: number | null = null;
  private leaderboardFlush?: ReturnType<typeof setTimeout>;
  /** Ultima variazione locale e ultima confermata dal server. */
  private leaderboardPendingSeq = 0;
  private leaderboardSavedSeq = 0;
  /** Punti assegnati mentre il round era aperto: solo questi fanno vincere. */
  private roundPoints = new Map<string, number>();
  private roundScoring = false;
  /** Totali all'apertura del round: il riepilogo conta la differenza (N-11). */
  private roundStartTotals = new Map<string, number>();
  /** La fotografia esiste: una mappa vuota è valida (nessuno aveva punti). */
  private roundStartKnown = false;
  /** Classifica completa com'era all'apertura del round corrente. */
  private roundStartEntries: PlayerScore[] | null = null;
  /** Riapertura da regia (rigioca / indietro): la scaletta non avanza. */
  private replayingRound = false;
  /** Ripresa dopo refresh della Caccia: riattacca anche lo stato FINE. */
  private cacciaRecoveryPending = false;
  /** Tema del vincitore del round chiuso; null = acido. */
  private roundWinnerTheme: AppTheme | null = null;

  /** Tema del round Musica: lo decide il server, non il tabellone del Quiz. */
  readonly musicTheme = signal<string | null>(null);

  categoryName = computed(() => {
    const theme = this.musicTheme();
    if (theme) return theme;
    const id = this.selectedCategoryId();
    return this.allCategories().find((cat) => cat.id === id)?.name ?? '';
  });

  /**
   * Il timer si vede solo mentre si può ancora rispondere. A soluzione svelata
   * (o a tempo scaduto) la cifra sparisce: resta la soluzione, non il conto
   * alla rovescia. Vale per la barra della TV e per i cerchi dei giochi.
   */
  readonly timerVisible = computed(() => {
    // Durante la lettura, le opzioni e il 3-2-1 il timer non esiste ancora.
    if (this.stagePhase() !== 'live') return false;
    if (this.revealPending()) return false;
    const mode = this.currentMode();
    if (mode && typeof mode.isRevealed === 'function' && mode.isRevealed()) return false;
    return this.round()?.status !== GamePhase.REVEAL;
  });

  /** Nomi del rullo che si ferma sulla categoria estratta. */
  slotNames = computed(() => {
    const categories = this.currentMode()?.type === 'MUSIC'
      ? this.bubbleCategories()
      : this.allCategories();
    if (!categories.length) return [];
    const selectedId = this.selectedCategoryId();
    const index = Math.max(0, categories.findIndex((category) => category.id === selectedId));
    const names: string[] = [];
    for (let offset = -2; offset <= 2; offset++) {
      names.push(categories[(index + offset + categories.length) % categories.length].name);
    }
    return names;
  });

  /**
   * Bolle mostrate prima della domanda: la Timeline pesca solo nelle categorie
   * abilitate al gioco, le altre modalità usano tutto il tabellone.
   */
  bubbleCategories = computed(() => {
    if (this.currentMode()?.type === 'MUSIC') {
      const themes = this.roundThemes();
      if (themes.length > 0) {
        return themes.map((name, index) => ({
          id: MUSIC_THEME_BASE + index,
          name,
          ...MUSIC_THEME_LAYOUT[index % MUSIC_THEME_LAYOUT.length],
        }));
      }
    }
    const categories = this.allCategories();
    if (this.currentMode()?.type !== 'TIMELINE') return categories;
    const allowed = categories.filter((category) => category.timeline);
    return allowed.length > 0 ? allowed : categories;
  });

  /** Temi del payload Musica: la TV anima quelle bolle, non le 16 del Quiz. */
  private roundThemes(): string[] {
    const payload = this.currentRoundPayload();
    const themes = Array.isArray(payload?.themes) ? payload.themes : [];
    return themes.map((name: unknown) => String(name).trim()).filter((name: string) => name.length > 0);
  }

  private arenaFinished = false;
  private speedRushFinished = false;
  /** Telefoni presenti sul backend: i bonus li usano anche senza classifica
   *  (dopo un reset la leaderboard è vuota e i tavoli sparirebbero). */
  readonly presencePlayers = signal<string[]>([]);
  /** Telefono (deviceId) → nome attuale: serve a riconoscere un rientro rinominato. */
  private readonly deviceNames = new Map<string, string>();
  /** Nomi già visti in una fotografia delle presenze, e assenze consecutive. */
  private readonly seenInPresence = new Set<string>();
  private readonly presenceMisses = new Map<string, number>();
  /** Codice di abbinamento regia, con l'ora di scadenza già formattata. */
  readonly pairingCode = signal<string | null>(null);
  readonly pairingExpiresAt = signal('');
  /** Secondi al codice nuovo; il codice si rigenera da solo, senza pulsanti. */
  readonly pairingCountdown = signal(0);
  /** QR della regia: contiene /admin?pair=<codice>, una inquadratura e basta. */
  readonly adminPairUrl = signal('');
  readonly adminQrCodeUrl = signal('');
  private pairingExpiresAtMs = 0;
  private pairingPoll?: ReturnType<typeof setInterval>;
  private pairingClock?: ReturnType<typeof setInterval>;
  private pairingBusy = false;
  private destroyed = false;
  private lastAdminQrUrl = '';
  /** Comandi in TV solo con `?debug=1`: in serata decide tutto la regia. */
  readonly commandsVisible = signal(
    new URLSearchParams(window.location.search).get('debug') === '1',
  );
  readonly buttonTestSnapshot = signal<ButtonTestSnapshot | null>(null);
  /** Squadre espulse: la prova non deve più mostrarle, nemmeno dopo il poll. */
  private readonly expelledPlayers = new Set<string>();
  private expelledLoadedFor = 0;
  /** Semaforo condiviso con la regia: pronto, in prova, da controllare. */
  readonly teamReadiness = teamReadiness;
  readonly pageVisible = signal(!document.hidden);

  /**
   * PP-08: la scheda nascosta non ferma la TV. Prima qui si apriva una pausa
   * automatica sul server e si sospendevano i suoni; ora la partita continua
   * e l'audio resta acceso anche con la regia in primo piano. La pausa resta
   * solo quella voluta dal presentatore.
   */
  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    this.pageVisible.set(!document.hidden);
  }
  private presenceTimer?: ReturnType<typeof setInterval>;
  private buttonTestTimer?: ReturnType<typeof setInterval>;
  private lastButtonTestPing = 0;
  /** Bonus dell'atto salvato sul server: avviato o già chiuso. */
  private serverBonus: { act: number; type: string; status: string } | null = null;
  /** Punti del bonus già maturati, letti dalla sessione sul server. */
  private pendingBonusScores: Array<{ playerName: string; score: number }> | null = null;
  private bonusScoresMap = new Map<string, number>();
  private bonusAwarded = false;
  private bonusTimer?: ReturnType<typeof setInterval>;
  private bonusEntranceTimer?: ReturnType<typeof setTimeout>;
  private autoAdvanceTimer?: ReturnType<typeof setInterval>;
  /**
   * Modalità viva: un timer o checkpoint della modalità precedente non deve
   * chiudere, far ripartire o sovrascrivere il round appena aperto dalla regia.
   */
  private activeModeToken: object | null = null;
  private demoCloseTimer?: ReturnType<typeof setTimeout>;
  /** Round in attesa che la demo della prima apparizione finisca. */
  private pendingRoundOpen?: () => void;
  /** Giochi già spiegati in questa partita: la demo non si ripete. */
  private demoSeen?: Set<string>;
  private lastTimerTick = -1;
  private lastAutoTick = -1;
  private lastMusicTick = -1;

  /** Giochi con un conto alla rovescia: qui parte il heartbeat di suspense. */
  private readonly countdownModes = new Set<GameModeType>([
    'QUIZ',
    'IMAGE_BLUR',
    'MUSIC',
    'WHEEL_OF_FORTUNE',
    'TIMELINE',
    'BOMBA',
    'SPEED_RUSH',
    'TENNIS_BATTLE',
    'ARENA',
    'ULTIMA_SPIAGGIA',
    'AZZARDO',
  ]);

  /**
   * Link ai telefoni: contiene l'ID della partita aperta, così un QR vecchio
   * o una seconda TV non portano i giocatori nella serata sbagliata.
   */
  readonly remoteUrl = computed(() => {
    const gameId = this.currentGameId();
    const code = gameCode(gameId);
    return `${environment.frontendUrl}${code ? `/p/${code}` : '/play'}`;
  });

  /**
   * QR generato in locale: nessun servizio esterno, quindi la serata funziona
   * anche senza internet. Il template mostra l'URL in chiaro come ripiego.
   */
  qrCodeUrl = signal<string>('');
  private lastQrUrl = '';

  private destroyRef = inject(DestroyRef);

  /** Il reset ha già la conferma dell'utente: il reload non deve richiederla di nuovo. */
  private resetReloadInFlight = false;
  /** Unico timer che apre la manche successiva dopo conferma o scadenza. */
  private mancheAdvanceTimer?: ReturnType<typeof setTimeout>;
  /** Avanzamento manche in attesa: la pausa lo congela e la ripresa lo riprende. */
  private pendingMancheAdvance?: {
    mode: IGameMode;
    advance: () => void;
    modeToken?: object;
    manche: number;
    remainingMs: number;
    deadline: number;
    timer?: ReturnType<typeof setTimeout>;
  };
  /** Ultima manche di Musica annunciata dal mode: evita doppi avanzamenti. */
  private musicAnnouncedManche = 0;
  /** Il reveal di Musica in corso nasce da una conferma giusta. */
  private musicConfirmedAdvance = false;

  @HostListener('window:beforeunload', ['$event'])
  unloadNotification($event: any) {
    // La pagina sta per andare via: nessun loop deve restare acceso.
    this.audioService.endSession();
    if (this.resetReloadInFlight) return;
    if (this.phase() !== 'IDLE' && this.phase() !== GamePhase.INTRO) {
      $event.returnValue = "Hai una partita in corso!";
    }
  }

  @HostListener('window:keyup', ['$event'])
  handleKeyboard(event: KeyboardEvent) {
    if (this.phase() === GamePhase.INTRO) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') {
        event.preventDefault();
        this.dismissIntro();
      }
      return;
    }

    // Riepilogo in scena: ESC è la pausa, non un verdetto sul buzz.
    if (this.roundRecapOpen()) return;

    const mode = this.currentMode();
    if (!mode || !mode.requiresBuzz) return;

    if (event.key === 'Enter' || event.key === 'ArrowUp') {
      this.confirmCorrect();
    } else if (event.key === 'Escape' || event.key === 'ArrowDown') {
      this.confirmWrong();
    }
  }

  constructor() {
    // PP-03: lo stato dell'audio TV arriva alla regia (banner se bloccato).
    effect(() => {
      const unlocked = this.audioService.unlocked();
      const blocked = this.audioService.audioBlocked();
      const reason = this.audioService.audioBlockReason();
      // Legge anche lo stato reale del contesto, per il banner della regia.
      this.audioService.contextState?.();
      this.broadcastAudioState(unlocked, blocked, reason);
    });

    // Rigenera il QR quando cambia la partita (prima apertura o recupero).
    effect(() => {
      this.currentGameId();
      void this.refreshQrCode();
    });

    // L'intro finisce dopo qualche secondo: il codice compare appena la lobby
    // è davvero a schermo, senza pulsanti e senza intervento della regia.
    effect(() => {
      if (this.phase() === 'IDLE' && this.currentGameId()) void this.ensurePairingCode();
    });

    // Tick e bong dei countdown: toni brevi, così non coprono musica e voce.
    effect(() => {
      const t = this.timer();
      // Scadenza raggiunta: il ticchettio non deve sopravvivere al timer,
      // anche se il ramo di timeout della modalità non passa dal clock.
      if (t === 0) this.audioService.stopClock();
      if (this.showQuestion() && !this.bonusActive() && !this.isPaused()) {
        if (t > 5) {
          this.lastTimerTick = -1;
        } else if (t > 0 && t !== this.lastTimerTick) {
          this.lastTimerTick = t;
          this.audioService.playCountdownTick();
        } else if (t === 0 && this.lastTimerTick > 0) {
          this.lastTimerTick = 0;
          this.audioService.playCountdownBong();
        }
      }

      const auto = this.autoAdvanceSeconds();
      if (auto > 5 || auto === 0) {
        this.lastAutoTick = -1;
      } else if (auto !== this.lastAutoTick) {
        this.lastAutoTick = auto;
        this.audioService.playCountdownTick();
      }

      if (this.audioDebug()) {
        this.audioDebugRows.set(this.audioService.channelSnapshot());
      }
    });

    // N-07b: campione ogni 5 s, solo con il pannello audio aperto. Il tick
    // infinito non si riproduce, ma se ricapita resta scritto con orario.
    if (this.audioDebug()) {
      this.audioDiagnosticTimer = setInterval(() => this.sampleAudioDiagnostics(), 5000);
    }
  }

  /**
   * N-07b — un tick o un orologio acceso senza il suo conto alla rovescia
   * finisce nel registro con fase, round, tempo e proprietario dei loop.
   */
  private sampleAudioDiagnostics(): void {
    const rows = this.audioService.channelSnapshot();
    const context = {
      countdownActive: this.showQuestion() && !this.isPaused() && this.timer() > 0,
      leaderboardVisible: this.isShowingLeaderboard(),
    };
    const stuck = stuckTickLoops(rows, context);
    // Il ticchettio è un colpo singolo: senza questo conteggio la diagnostica
    // dei soli loop non lo vedeva mai (per questo N-07b non si riproduceva).
    const storm = tickStorm(this.audioService.recentTicks(), Date.now(), context);
    if (!stuck.length && !storm) return;
    this.diagnostic.record('audio', 'N-07b', 'ticchettio acceso senza countdown', {
      phase: this.phase(),
      mode: this.currentMode()?.type ?? null,
      round: this.roundManager.getCurrentRound(),
      timer: this.timer(),
      paused: this.isPaused(),
      question: this.showQuestion(),
      ticksIn5s: storm,
      loops: stuck.map((row) => `${row.event}:${row.owner}:${row.label}`),
    });
  }

  /**
   * N-42 — traccia datata della scaletta: round, modalità, fase e presenze.
   * Se un round non si gioca, la sequenza dice dove si è fermata.
   */
  private traceRound(event: string, extra: Record<string, unknown> = {}): void {
    this.diagnostic.record('round', 'N-42', event, {
      round: this.roundManager.getCurrentRound(),
      total: this.roundManager.getTotalRounds(),
      phase: this.phase(),
      mode: this.currentMode()?.type ?? null,
      paused: this.isPaused(),
      players: this.presencePlayers().length,
      ...extra,
    });
  }

  /**
   * Codice sempre presente nella lobby.
   *
   * <p>Causa del blocco in serata: il codice si generava solo premendo un
   * pulsante e la TV chiedeva il segreto di regia in un `prompt`. Con il
   * database azzerato nessuno poteva generarlo. Ora la TV lo chiede al server
   * appena la lobby è aperta, lo rigenera alla scadenza e dopo l'uso, e mostra
   * anche il QR che porta la regia dentro con il codice già compilato.</p>
   */
  async ensurePairingCode(): Promise<void> {
    // TV senza segreto: niente codice, niente polling di un 401 ogni 5 s.
    if (!this.reliability.regia()) return;
    if (this.pairingBusy || this.phase() !== 'IDLE' || !this.currentGameId()) return;
    this.pairingBusy = true;
    try {
      const status = await this.reliability.pairingCodeStatus();
      let code = status?.code ?? null;
      let expiresAt = Number(status?.expiresAt ?? 0);
      if (!code || !expiresAt || expiresAt <= Date.now()) {
        const issued = await this.reliability.requestPairingCode();
        if (!issued) return;
        code = issued.code;
        expiresAt = Number(issued.expiresAt ?? 0) || Date.now() + issued.ttlSeconds * 1000;
      }
      this.applyPairingCode(code, expiresAt);
    } finally {
      this.pairingBusy = false;
    }
  }

  /** Un solo punto aggiorna codice, scadenza, conto alla rovescia e QR regia. */
  private applyPairingCode(code: string, expiresAt: number): void {
    this.pairingCode.set(code);
    this.pairingExpiresAtMs = expiresAt;
    const expires = new Date(expiresAt);
    this.pairingExpiresAt.set(
      expires.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }));
    this.pairingCountdown.set(Math.max(0, Math.round((expiresAt - Date.now()) / 1000)));
    const url = `${location.origin}/admin?pair=${code}`;
    this.adminPairUrl.set(url);
    void this.refreshAdminQrCode(url);
    this.startPairingClock();
  }

  /** Il codice si controlla ogni 5 s: scaduto o usato, ne arriva subito uno nuovo. */
  private startPairingClock(): void {
    if (this.pairingClock) return;
    this.pairingClock = setInterval(() => {
      const left = Math.max(0, Math.round((this.pairingExpiresAtMs - Date.now()) / 1000));
      this.pairingCountdown.set(left);
      if (left <= 0) void this.ensurePairingCode();
    }, 1000);
    this.pairingPoll = setInterval(() => void this.ensurePairingCode(), 5000);
  }

  /** QR della regia generato in locale, come quello dei telefoni. */
  private async refreshAdminQrCode(url: string): Promise<void> {
    if (!url || url === this.lastAdminQrUrl) return;
    this.lastAdminQrUrl = url;
    try {
      this.adminQrCodeUrl.set(await QRCode.toDataURL(url, {
        width: 800,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#15150f', light: '#ffffff' },
      }));
    } catch {
      this.adminQrCodeUrl.set('');
    }
  }

  /** Comandi TV: in serata la barra non c'è, torna solo con `?debug=1`. */
  pairingCountdownLabel(): string {
    const total = this.pairingCountdown();
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  /**
   * La mano senza timer serve ai test, non alla serata: vale solo se la TV è
   * già in simulazione (`sim=1`). Senza quel flag `mano=telefono` è ignorato,
   * così una TV vera non può restare con una mano che nessuno chiude.
   */
  private manualHandFromSearch(search: string): boolean {
    const params = new URLSearchParams(search);
    return params.get('sim') === '1' && params.get('mano') === 'telefono';
  }

  async ngOnInit() {
    this.armIntro();
    this.perfMode.set(new URLSearchParams(window.location.search).get('perf') === '1');
    this.manualHand.set(this.manualHandFromSearch(window.location.search));
    this.startAliveMonitor();
    this.keepAlive.start();
    // PP-08: l'audio della TV non dipende dalla visibilità né dal tocco
    // iniziale quando il Launcher concede l'autoplay.
    this.audioService.startTvAudio();

    // La simulazione usa una scaletta dedicata: non tocca la serata vera.
    const params = new URLSearchParams(window.location.search);
    if (params.get('sim') === '1') {
      this.roundManager.enableSimulation();
    }
    // Serata di prova (`?prova=1`): un giro di tutti i giochi, con i cinque
    // bonus dentro il giro e le classifiche di serata.
    if (params.get('prova') === '1') {
      this.roundManager.enableProva();
    }
    // Anteprima rapida (`?sim=1&demo=QUIZ`): la scheda del gioco parte da sola,
    // senza aprire un round e senza chiedere il codice TV, per la pagina sim-duo.
    const demoPreview = params.get('demo');
    if (demoPreview) {
      this.dismissIntro();
      setTimeout(() => this.startDemo(demoPreview), 800);
      return;
    }

    // La TV aperta col segreto di regia (`?regia=...`) può generare il codice
    // di abbinamento e leggere le soluzioni; senza, resta una lobby. Il segreto
    // si applica prima di ogni attesa: se la prima richiesta al server fosse
    // lenta, la sessione partirebbe da schermo anonimo e la lobby resterebbe
    // senza codice. Si tiene in locale per i riavvii e si toglie dall'URL, dove
    // finirebbe nella cronologia del browser della serata.
    const regiaFromUrl = params.get('regia')?.trim();
    if (regiaFromUrl) {
      localStorage.setItem('quizzone.regia', regiaFromUrl);
      params.delete('regia');
      const query = params.toString();
      history.replaceState(null, '', `${location.pathname}${query ? '?' + query : ''}${location.hash}`);
    }
    this.reliability.setControlSecret(regiaFromUrl || localStorage.getItem('quizzone.regia'));

    // La partita non è più solo quella dell'ultimo browser: si riparte
    // dall'ID salvato e si chiede al server quale serata è in corso.
    const storedRaw = Number(localStorage.getItem('activeGameId')) || 0;
    const storedGameId = storedRaw || this.currentGameId() || 1;
    this.currentGameId.set(storedGameId);
    this.ws.subscribeToGame(storedGameId);

    // Iscrizione prima di start(): il primo sync può concludersi mentre la
    // sessione si apre e la classifica non deve andare persa.
    this.reliability.syncState$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((snapshot: any) => this.applyAuthoritativeState(snapshot));

    // Il socket cade e torna (o si apre per la prima volta): lo stato di un
    // bonus vive solo in questa scheda, quindi un annuncio perso mentre era
    // giù non lo rimanda nessuno. Senza questa ripetizione la TV mostrava la
    // mano del Sette e Mezzo e i telefoni restavano senza, incapaci di STAI.
    this.ws.connectedAt$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.bonusActive()) this.republishLiveState();
        this.broadcastAudioState();
      });

    // La serata in corso è quella del server, non quella rimasta nello storage
    // del browser: si risolve prima di chiedere il codice, altrimenti una TV
    // con un vecchio token si ferma sulla partita sbagliata con 401.
    const activeGameId = await this.fetchActiveGameId(storedRaw || undefined);
    if (activeGameId > 0 && activeGameId !== this.currentGameId()) {
      this.currentGameId.set(activeGameId);
      localStorage.setItem('activeGameId', String(activeGameId));
      this.ws.subscribeToGame(activeGameId);
    }

    // La TV si registra da sola; il segreto, quando c'è, la apre come regia.
    // La sessione si apre in parallelo alla lobby: se il backend non è ancora
    // pronto si riprova da sola, senza lasciare la TV "NON IN LINEA" fino al
    // reload della postazione.
    void this.openTvSession(this.currentGameId());
    // Lobby aperta = codice in schermo appena la sessione risponde.
    await this.bootLobby();

    // Banco di prova del Karaoke: la TV apre il bonus con i testi finti, così
    // tutto il flusso si percorre senza banca e senza sessione di regia.
    if (this.karaokeDemo()) {
      this.dismissIntro();
      setTimeout(() => void this.startBonus('KARAOKE'), 600);
    }
  }

  /**
   * Tutto ciò che serve alla lobby una volta che la sessione TV è aperta.
   *
   * <p>Sta fuori da `ngOnInit` perché la sessione può arrivare in ritardo: la
   * TV apre la lobby lo stesso e la recupera appena il server risponde.</p>
   */
  private async bootLobby(): Promise<void> {
    // Il vincitore del round si conta sui punti guadagnati a round aperto:
    // chi entra a metà o i bonus fra due round restano fuori dal conteggio.
    this.leaderboardService.setPointListener((playerName, points) => {
      if (!this.roundScoring) return;
      this.roundPoints.set(playerName, (this.roundPoints.get(playerName) ?? 0) + points);
      this.persistRoundPoints();
    });
    this.playerAvatars.connect(this.ws);
    void this.refreshLobbyPresence();
    // Conteggio del Karaoke: la lobby lo mostra e la scaletta lo usa per saltare
    // il bonus quando i testi non bastano.
    void this.refreshKaraokeStatus();
    this.presenceTimer = setInterval(() => void this.refreshLobbyPresence(), 5000);
    void this.refreshButtonTests();
    this.buttonTestTimer = setInterval(() => void this.refreshButtonTests(), 2000);
    try {
      const cats = await firstValueFrom(this.gameService.getCategories());
      const positioned = this.generateNonOverlappingPositions(cats);
      this.allCategories.set(positioned);


    } catch (err) {
      console.error("Errore inizializzazione:", err);
    }

    const progress = this.roundManager.getProgress();
    this.roundInfo.set(progress.text);



    const allowAudioOnce = () => {
      this.activateAudio();
      window.removeEventListener('click', allowAudioOnce);
      window.removeEventListener('keydown', allowAudioOnce);
    };
    window.addEventListener('click', allowAudioOnce);
    window.addEventListener('keydown', allowAudioOnce);


    // 📨 SOTTOSCRIZIONE RESPONSES (Per azioni veloci come urla)
    this.ws.responses$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((resp: any) => {
      if (!resp) return;

      const mode = this.currentMode();
      // Voti e prenotazioni dei telefoni: prima finivano solo nel log, quindi
      // Quiz non assegnava punti e i giochi a prenotazione non si chiudevano.
      const playerName = String(resp.playerName || resp.name || '').trim();
      if (!mode || !playerName) return;

      if (resp.answerIndex === -1) {
        this.onPlayerBuzz(playerName);
        return;
      }

      if (typeof resp.answerIndex === 'number') {
        mode.handleAnswer(playerName, resp.answerIndex, Number(resp.responseTimeMs) || 0);
        this.cdr.detectChanges();
      }
    });

    this.ws.status$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((status: any) => {
      if (!status) return;

      const mode = this.currentMode();

      // Un round chiuso mentre la TV sta ancora aprendo (pausa lunga, chiusura
      // dalla regia o dal server) non deve lasciare il rullo acceso e il timer
      // a zero: si annulla l'apertura e AVANTI torna disponibile.
      if (status.action === WsAction.ROUND_ENDED) {
        this.abortOpeningRound('round-ended');
        return;
      }

      if (status.action === WsAction.CHRISTMAS_TOGGLE) {
        this.theme.setXmas(!!status.enabled);
        return;
      }

      // Il colore scelto dal telefono prima del tutorial diventa la palette
      // della serata: la TV la adotta e la tiene anche dopo il refresh.
      if (status.action === WsAction.SELECT_THEME && status.theme) {
        // La palette della squadra non colora subito la TV: entra in scena al
        // round dopo, e solo se quella squadra ha vinto il round appena chiuso.
        this.theme.setTeamTheme(status.playerName ?? status.nickname ?? '', status.theme);
        return;
      }

      // 🤝 Nuovo giocatore si è unito
      if (status.action === WsAction.JOIN_GAME && status.playerName) {
        const normalizedName = status.playerName.trim();
        // Una squadra espulsa non rientra da sola: serve una partita nuova o
        // un reset, altrimenti il telefono espulso ricompare come doppione.
        if (this.isExpelled(normalizedName)) return;
        // Il telefono si presenta con un identificativo stabile: se rientra
        // cambiando nome è la stessa squadra, con la sua palette e i suoi punti.
        const deviceId = String(status.deviceId ?? '').trim();
        const previousName = deviceId ? this.deviceNames.get(deviceId) : undefined;
        const isRename = Boolean(previousName && previousName !== normalizedName);
        if (previousName && previousName !== normalizedName) {
          this.renameTeam(previousName, normalizedName);
        }
        if (deviceId) this.deviceNames.set(deviceId, normalizedName);
        const alreadyPresent = this.presencePlayers().includes(normalizedName);
        const newTeam = !alreadyPresent && !isRename;
        this.presencePlayers.update((names) => alreadyPresent ? names : [...names, normalizedName]);
        // JOIN_GAME viene ritrasmesso ad ogni riconnessione Android/iPhone.
        // Ripubblica lo stato e aggiorna presenza, ma suona «join» solo se la
        // squadra entra davvero per la prima volta o rientra dopo espulsione.
        if (newTeam) this.audioService.playJoin();
        // Palette assegnata all'ingresso: chi non sceglie il colore non resta
        // nell'acido uguale a tutti e il tema del round vinto si vede.
        this.theme.ensureTeamTheme(normalizedName);
        this.leaderboardService.addPoints(normalizedName, 0, false);
        // Chi rientra (reload o riconnessione) deve ritrovare la pausa attiva:
        // il telefono la conosce solo dagli annunci della TV.
        const joinedGameId = this.currentGameId();
        if (joinedGameId && this.isPaused()) {
          this.ws.broadcastStatus(joinedGameId, {
            action: WsAction.GAME_PAUSED,
            secondsLeft: this.timer(),
          });
        }
        // Chi rientra deve ritrovare il round o il bonus già disegnato, non
        // solo il cartello di pausa: si ripete l'ultimo stato pubblicato.
        this.republishLiveState();

      }

      // Squadra espulsa dalla regia: sparisce dalla TV, ma i punti già presi
      // restano in classifica perché non si cancellano senza una decisione.
      if (status.action === WsAction.PLAYER_REMOVED && status.playerName) {
        const expelled = String(status.playerName).trim();
        const expelledKey = this.normalizeTeamName(expelled);
        this.presencePlayers.update((names) =>
          names.filter((name) => this.normalizeTeamName(name) !== expelledKey));
        this.expelledPlayers.add(expelled);
        this.persistExpelled();
        this.buttonTestSnapshot.update((snapshot) => this.visibleButtonTest(snapshot));
        // La palette torna libera solo se la squadra sparisce anche dalla
        // classifica: chi ha già punti resta in tabella e non può cedere il
        // colore a una squadra nuova.
        if (this.leaderboardService.forgetIfNoPoints(expelled)) {
          this.theme.releaseTeamTheme(expelled);
          this.playerAvatars.forget(expelled);
        }
        // La squadra espulsa esce dal gioco: se lo stesso telefono rientra con
        // un altro nome non deve portarsi dietro i punti che sono rimasti qui.
        for (const [deviceId, playerName] of this.deviceNames) {
          if (this.normalizeTeamName(playerName) === expelledKey) this.deviceNames.delete(deviceId);
        }
      }

      // 🏟️ Esito Arena calcolato e trasmesso dal backend.
      if (mode?.type === 'ARENA' && status.action === 'ARENA_ANSWER') {
        // Un esito arrivato dopo la chiusura del round non assegna più punti:
        // altrimenti una risposta in ritardo falsava la classifica.
        if (mode.acceptsArenaAnswers && !mode.acceptsArenaAnswers()) return;
        const playerName = (status.playerName || status.name || 'Sconosciuto').trim();
        const isCorrect = !!status.isCorrect;
        // Il server ora assegna +10/-10: usiamo i suoi punti se presenti.
        const points = typeof status.points === 'number' ? status.points : (isCorrect ? 10 : -10);

        // Un evento già applicato non deve assegnare due volte né movimento né punti.
        const rawSeq = Number(status.eventSeq);
        const eventSeq = Number.isSafeInteger(rawSeq) && rawSeq > 0 ? rawSeq : undefined;
        if (eventSeq && mode.hasArenaAnswer?.(eventSeq)) return;
        // Il piazzamento può chiudere il round durante il movimento: i punti
        // della risposta devono entrare in classifica prima della chiusura.
        this.leaderboardService.addPoints(playerName, points, isCorrect);
        mode.applyArenaAnswer?.(playerName, isCorrect, points, eventSeq);
        this.cdr.detectChanges();
      }

      // 🎯 Quiz: l'esito lo calcola il server, la TV lo applica una volta sola.
      if (mode?.type === 'QUIZ' && status.action === WsAction.QUIZ_ANSWER) {
        if (!mode.applyServerAnswer?.(status)) return;
        const playerName = String(status.playerName ?? '').trim();
        if (!playerName) return;
        this.leaderboardService.addPoints(playerName, Number(status.points) || 0, !!status.isCorrect);
        this.cdr.detectChanges();
      }

      // 🆕 Giochi simultanei: risultati dal server e progressi dai telefoni.
      if (mode && ['TIMELINE_RESULT', 'TIME_BUZZER_ANSWER', 'SPEED_RUSH_PROGRESS', 'SPEED_RUSH_RESULT', 'TENNIS_BATTLE_ANSWER', 'ULTIMA_SPIAGGIA_ACTION', 'AZZARDO_ACTION', 'SETTE_MEZZO_ACTION'].includes(status.action)) {
        mode.handlePartyEvent?.(status);
        this.cdr.detectChanges();
      }

    });

    this.ws.status$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((status: any) => {
      if (!status) return;

      if (status.action === 'MUSIC_PHASE') {
        this.onMusicPhase(status);
        return;
      }

      if (status.action === 'ADMIN_CONFIRM_CORRECT') {
        this.confirmCorrect();
      } else if (status.action === 'ADMIN_CONFIRM_WRONG') {
        this.confirmWrong();
      } else if (status.action === 'ADMIN_NEXT_ROUND') {
        this.adminNextRound();
      } else if (status.action === WsAction.ADMIN_REPLAY_ROUND) {
        void this.replayCurrentRound();
      } else if (status.action === WsAction.ADMIN_PREVIOUS_ROUND) {
        void this.goBackOneRound();
      } else if (status.action === WsAction.ADMIN_NEXT_MANCHE) {
        // Canzone e Indovina chi: il via alla manche successiva lo decide il
        // presentatore. La nuova manche va riannunciata a telefoni e regia,
        // altrimenti la regia resta sulla soluzione della manche precedente.
        // Un eventuale timer di conferma/scadenza ancora in volo è vecchio.
        this.cancelMancheAdvance();
        this.musicConfirmedAdvance = false;
        const mode = this.currentMode();
        if (mode?.type === 'MUSIC' && mode.hasNextManche?.()) {
          mode.nextManche?.();
          this.timer.set(mode.getTimerValue());
          this.showResultPopup.set(false);
          const current = this.round();
          if (current) this.round.set({ ...current, status: GamePhase.PLAYING });
          this.publishNextManche(mode);
        } else {
          mode?.nextManche?.();
          if (mode?.type === 'IMAGE_BLUR') {
            // Se l'AVANTI manuale annulla il timer del reveal di scadenza, la
            // nuova manche deve ripartire pulita: revealPending spegneva il
            // timer e il popup timeout restava nei dati della TV.
            this.revealPending.set(false);
            this.timer.set(mode.getTimerValue());
            this.showResultPopup.set(false);
            this.resultType.set('correct');
            this.resultPoints.set(0);
            this.resultPlayerName.set('');
            const current = this.round();
            if (current) this.round.set({ ...current, status: GamePhase.PLAYING });
            this.publishNextManche(mode);
          }
        }
      } else if (status.action === WsAction.ADMIN_START_ROUND) {
        // Pulsante unico "Parti": apre il round se la TV è in lobby, altrimenti
        // chiude quello in corso e passa al successivo. Il test locale manda
        // anche `test: true` e il tipo scelto: solo in sviluppo viene forzato.
        const forced = isDevMode() && status.test === true && typeof status.type === 'string'
          && (GAME_MODE_TYPES as readonly string[]).includes(status.type)
          ? (status.type as GameModeType)
          : null;
        if (forced) {
          // Un test deve poter ripartire anche se la scena è rimasta appesa
          // in pausa: prima si scioglie la pausa (server compreso), poi si
          // libera un'apertura che non ha più una modalità viva.
          this.forceResumeGame(false);
          if (this.isSpinning()) this.abortOpeningRound('test locale');
          this.adminNextRound(forced);
        }
        else if (this.currentMode()) this.adminNextRound();
        else void this.startNewRound();
      } else if (status.action === WsAction.ADMIN_REQUEST_STATE) {
        this.sendAdminState();
        this.broadcastAudioState();
      } else if (status.action === 'ADMIN_SHOW_LEADERBOARD') {
        this.adminShowLeaderboard();
      } else if (status.action === WsAction.ADMIN_CLOSE_LEADERBOARD) {
        this.closeLeaderboard();
      } else if (status.action === WsAction.ADMIN_RESET_GAME) {
        // Compatibilità con una regia vecchia: la TV esegue lo stesso reset
        // del pulsante in dock, con pulizia locale e ricarica.
        this.confirmReset();
      } else if (status.action === 'GAME_RESET') {
        // Il server ha già azzerato tutto (reset diretto della regia): qui
        // non si richiama il reset, si buttano solo stato locale e cache.
        this.applyServerReset();
      } else if (status.action === 'ADMIN_TOGGLE_PAUSE') {
        // La regia manda lo stato desiderato: il toggle secco non basta se la
        // pausa è rimasta sul server e la TV non ha un round da riprendere.
        if (status.paused === false) this.forceResumeGame();
        else if (status.paused === true) {
          if (!this.isPaused()) this.togglePause();
        } else this.togglePause();
      } else if (status.action === WsAction.ADMIN_SHOW_DEMO) {
        this.startDemo(status.type || this.currentMode()?.type || 'QUIZ');
      } else if (status.action === WsAction.ADMIN_SHOW_INTRO) {
        this.replayIntro();
      } else if (status.action === WsAction.ADMIN_HIDE_DEMO) {
        this.closeDemo();
      } else if (status.action === 'ADMIN_START_BONUS') {
        // `resume` arriva dal server quando la mano è già creata (banco E2E): la
        // scena parte da quelle carte invece di rifare la mano da zero.
        if (status.type) {
          this.cacciaRecoveryPending = false;
          void this.startBonus(
            status.type,
            status.resume ?? null,
            isDevMode() && status.test === true,
          );
        }
      } else if (status.action === 'ADMIN_STOP_BONUS') {
        this.finishBonus();
      } else if (status.action === WsAction.ADMIN_RESUME_ACT) {
        this.resumeAct();
      } else if (status.action === WsAction.ADMIN_ACT_PAUSE_SECONDS) {
        this.setActPauseSeconds(Number(status.seconds));
      } else if (status.action === WsAction.ADMIN_RESTART_BONUS) {
        void this.restartBonus(
          status.type || this.bonusType() || (this.serverBonus?.type as BonusType) || 'CAVALLO',
        );
      }
    });

    // Nessun battito in lobby: il cuore della serata parte con il round
    // (startRoundSuspense) o dopo una classifica, non prima dell'avvio.
  }

  /**
   * Apre la sessione della TV e la riprova finché il backend risponde.
   *
   * <p>Causa del blocco in sala: un solo tentativo all'avvio e, se il backend
   * non era ancora pronto, la TV restava "NON IN LINEA" per sempre. Le prime
   * attese sono brevi, poi si riprova ogni pochi secondi mentre la lobby resta
   * a schermo. Il codice di abbinamento si chiede solo qui, quando la sessione
   * c'è davvero: chiederlo anche all'apertura della lobby lo perdeva quando le
   * due richieste si sovrapponevano. Presenza e pulsanti hanno già i loro giri
   * periodici, il seme del bonus viene richiesto all'apertura del bonus.</p>
   */
  private async openTvSession(gameId: number): Promise<void> {
    let attempt = 0;
    while (!this.destroyed) {
      attempt += 1;
      if (await this.reliability.start(gameId, 'TV', '', false)) {
        // La lobby può essere già a schermo: qui arrivano codice e persistenza.
        this.bindLeaderboardPersistence();
        void this.ensurePairingCode();
        return;
      }
      const wait = attempt < 4 ? TV_SESSION_RETRY_MS * attempt : TV_SESSION_RECOVERY_MS;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.keepAlive.dispose();
    this.cancelMancheAdvance();
    if (this.aliveFrame !== undefined) cancelAnimationFrame(this.aliveFrame);
    if (this.introTimer) clearTimeout(this.introTimer);
    if (this.bonusEntranceTimer) clearTimeout(this.bonusEntranceTimer);
    if (this.presenceTimer) clearInterval(this.presenceTimer);
    if (this.buttonTestTimer) clearInterval(this.buttonTestTimer);
    if (this.pairingClock) clearInterval(this.pairingClock);
    if (this.pairingPoll) clearInterval(this.pairingPoll);
    this.leaderboardService.setPointListener(null);
    this.gameModeService.cleanup();
    if (this.audioDiagnosticTimer) {
      clearInterval(this.audioDiagnosticTimer);
      this.audioDiagnosticTimer = undefined;
    }
    this.clearActPauseTimer();
    this.stopDemoTimer();

    // Uscita dalla TV: i loop del round in corso non sopravvivono alla rotta.
    this.audioService.endSession();
    this.audioService.stopAmbient();
  }

  /** Stato del Karaoke: verde se almeno cinque canzoni hanno il testo. */
  private refreshKaraokeStatus(): void {
    this.karaokeService.getStatus().subscribe((status) => {
      if (status) this.karaokeStatus.set(status);
    });
  }

  /** Presenze effettive: la classifica può contenere squadre non più collegate. */
  private async refreshLobbyPresence(): Promise<void> {
    if (this.phase() !== 'IDLE' || !this.currentGameId()) return;
    const diagnostics = await this.reliability.diagnostics(this.currentGameId());
    if (!Array.isArray(diagnostics?.presence)) return;
    const names = diagnostics.presence
      .filter((device: any) => device?.connected && device?.role === 'REMOTE' && device?.playerName)
      .map((device: any) => String(device.playerName).trim())
      .filter((name: string) => name.length > 0 && !this.isExpelled(name));
    this.presencePlayers.set(Array.from(new Set<string>(names)));
    this.assignTeamThemes(this.presencePlayers());
    this.forgetAbsentTeams();
  }

  /** Ogni squadra presente ha una palette sua, anche dopo un refresh della TV. */
  private assignTeamThemes(names: string[]): void {
    for (const name of names) this.theme.ensureTeamTheme(name);
  }

  /** Espulse salvate per partita: un reload della TV non le fa tornare. */
  private ensureExpelledLoaded(): void {
    const gameId = this.currentGameId();
    if (!gameId || this.expelledLoadedFor === gameId) return;
    this.expelledLoadedFor = gameId;
    try {
      const raw = localStorage.getItem(`quizzone.expelled.${gameId}`);
      if (!raw) return;
      for (const name of JSON.parse(raw) as string[]) {
        const cleaned = String(name ?? '').trim();
        if (cleaned) this.expelledPlayers.add(cleaned);
      }
    } catch {
      // Storage non disponibile: resta il filtro in memoria.
    }
  }

  private persistExpelled(): void {
    const gameId = this.currentGameId();
    if (!gameId) return;
    try {
      localStorage.setItem(`quizzone.expelled.${gameId}`, JSON.stringify([...this.expelledPlayers]));
    } catch {
      // Storage pieno o bloccato: il filtro in memoria basta per questa TV.
    }
  }

  private normalizeTeamName(name: unknown): string {
    return String(name ?? '').trim().toLowerCase();
  }

  /** Confronto senza maiuscole e spazi: la regia e il server non li allineano. */
  private isExpelled(name: unknown): boolean {
    const key = this.normalizeTeamName(name);
    if (!key) return false;
    for (const expelled of this.expelledPlayers) {
      if (this.normalizeTeamName(expelled) === key) return true;
    }
    return false;
  }

  /** Prova pulsanti senza le squadre espulse dalla regia. */
  private visibleButtonTest(snapshot: ButtonTestSnapshot | null): ButtonTestSnapshot | null {
    if (!snapshot) return null;
    const present = new Set(this.presencePlayers().map((name) => this.normalizeTeamName(name)));
    const teams = snapshot.teams.filter((team) =>
      !this.isExpelled(team.playerName)
      && (present.size === 0 || present.has(this.normalizeTeamName(team.playerName))));
    return {
      ...snapshot,
      teams,
      allReady: teams.length > 0 && teams.every((team) => team.completed),
    };
  }

  /**
   * Sposta una squadra dal vecchio nome a quello nuovo: presenze, palette,
   * punti in classifica e punti del round restano gli stessi.
   */
  private renameTeam(previousName: string, nextName: string): void {
    this.presencePlayers.update((names) => Array.from(new Set(
      names.map((name) => (name === previousName ? nextName : name)),
    )));
    this.theme.renameTeam(previousName, nextName);
    this.playerAvatars.rename(previousName, nextName);
    this.leaderboardService.renamePlayer(previousName, nextName);

    const roundPoints = this.roundPoints.get(previousName);
    if (roundPoints !== undefined) {
      this.roundPoints.delete(previousName);
      this.roundPoints.set(nextName, (this.roundPoints.get(nextName) ?? 0) + roundPoints);
    }
  }

  /**
   * Toglie dalla classifica le squadre a zero punti non più collegate, ma solo
   * dopo due fotografie consecutive senza: una singola fotografia può essere in
   * ritardo e non vede ancora chi è appena entrato.
   */
  private forgetAbsentTeams(): void {
    const present = new Set(this.presencePlayers().map((name) => name.trim()).filter(Boolean));
    const absent: string[] = [];

    for (const { playerName } of this.leaderboardService.getLeaderboard()) {
      if (present.has(playerName)) {
        this.seenInPresence.add(playerName);
        this.presenceMisses.delete(playerName);
        continue;
      }
      // Mai vista in una fotografia: è appena entrata, non si tocca.
      if (!this.seenInPresence.has(playerName)) continue;

      const misses = (this.presenceMisses.get(playerName) ?? 0) + 1;
      if (misses < PRESENCE_MISSES_BEFORE_FORGET) {
        this.presenceMisses.set(playerName, misses);
        continue;
      }
      this.presenceMisses.delete(playerName);
      this.seenInPresence.delete(playerName);
      absent.push(playerName);
    }

    const removed = this.leaderboardService.forgetAbsent(absent);
    for (const name of removed) {
      this.theme.releaseTeamTheme(name);
      this.playerAvatars.forget(name);
      for (const [deviceId, playerName] of this.deviceNames) {
        if (playerName === name) this.deviceNames.delete(deviceId);
      }
    }
  }

  /** Avanzamento della prova pulsanti, mostrato nella home. */
  private async refreshButtonTests(): Promise<void> {
    if (this.phase() !== 'IDLE' || this.roundManager.getCurrentRound() > 1) return;
    // Prima della sessione il server risponde 401: il primo giro utile è dopo
    // l'apertura della TV, non a ogni tick del timer.
    if (!this.reliability.token()) return;
    const gameId = this.currentGameId();
    if (!gameId) return;
    this.ensureExpelledLoaded();
    try {
      const snapshot = await firstValueFrom(this.buttonTests.snapshot(gameId));
      const visible = this.visibleButtonTest(snapshot);
      this.buttonTestSnapshot.set(visible);
      const waiting = visible?.active && visible.teams.some((team) => !team.completed);
      if (waiting && Date.now() - this.lastButtonTestPing > 3000) {
        this.lastButtonTestPing = Date.now();
        this.ws.broadcastStatus(gameId, { action: WsAction.BUTTON_TEST_PING, at: this.lastButtonTestPing });
      }
    } catch {
      // Il backend può essere momentaneamente occupato: il prossimo poll riprova.
    }
  }

  /** Rigenera il QR in locale: nessuna chiamata a servizi esterni. */
  private async refreshQrCode(): Promise<void> {
    const url = this.remoteUrl();
    if (url === this.lastQrUrl) return;
    this.lastQrUrl = url;
    try {
      const dataUrl = await QRCode.toDataURL(url, {
        width: 800,
        margin: 4,
        errorCorrectionLevel: 'M',
        color: { dark: '#15150f', light: '#ffffff' },
      });
      this.qrCodeUrl.set(dataUrl);
    } catch (error) {
      // Canvas non disponibile: il template mostra l'URL in chiaro.
      console.warn('QR non generato', error);
      this.qrCodeUrl.set('');
    }
  }

  /** Avvia il conto alla rovescia dell'intro, senza ripeterla al refresh. */
  private armIntro(): void {
    if (this.phase() !== GamePhase.INTRO) return;
    this.introReducedMotion.set(
      typeof window !== 'undefined'
      && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    );
    this.introDurationMs.set(this.introReducedMotion() ? 1500 : 7800);
    localStorage.setItem(this.introSeenKey, '1');
    if (this.introTimer) clearTimeout(this.introTimer);
    this.introTimer = setTimeout(() => this.dismissIntro(), this.introDurationMs());
  }

  /**
   * Misura i fotogrammi senza disegnare nulla: se la serata scende sotto i
   * 50 fps per tre secondi, le bolle si riducono da sole. Con `?perf=1` la
   * misura si vede in un angolo.
   */
  private startAliveMonitor(): void {
    if (typeof requestAnimationFrame !== 'function') return;
    // Fuori dalla zone: il campione è una lettura, non un cambio di stato. Se
    // resta dentro, ogni frame fa partire un change detection e il browser
    // ricalcola lo stile della scena 60 volte al secondo anche quando nulla è
    // cambiato. I signal si aggiornano solo al cambio di fps (una volta al
    // secondo), e quelli sì devono tornare nella zone per ridisegnare.
    this.zone.runOutsideAngular(() => {
      const loop = (now: number) => {
        const sample = this.alive.tick(now);
        if (sample.fps !== this.aliveFps()) {
          this.zone.run(() => this.aliveFps.set(sample.fps));
        }
        if (sample.reduced !== this.aliveReduced()) {
          this.zone.run(() => this.aliveReduced.set(sample.reduced));
        }
        this.aliveFrame = requestAnimationFrame(loop);
      };
      this.aliveFrame = requestAnimationFrame(loop);
    });
  }

  /**
   * Sblocca l'audio con un gesto esplicito.
   *
   * <p>Senza gesto il browser tiene i suoni sospesi: il pulsante «ATTIVA
   * AUDIO» dell'intro fa partire la base e segna l'audio come attivo.</p>
   */
  activateAudio(event?: Event): void {
    event?.stopPropagation();
    void this.audioService.unlock();
    this.audioService.startAmbient();
    this.audioArmed.set(true);
    this.broadcastAudioState();
  }

  /**
   * PP-03: stato audio della TV per la regia. Ripete l'annuncio alla
   * connessione, alla richiesta della regia e a ogni cambio di stato.
   */
  private broadcastAudioState(
    unlocked = this.audioService.unlocked(),
    blocked = this.audioService.audioBlocked(),
    reason = this.audioService.audioBlockReason(),
  ): void {
    if (!this.ws.connected()) return;
    const gameId = this.currentGameId();
    if (!gameId) return;
    this.ws.broadcastStatus(gameId, {
      action: WsAction.AUDIO_STATE,
      unlocked: !!unlocked,
      blocked: !!blocked,
      reason: reason ?? null,
      state: this.audioService.contextState?.() ?? 'none',
    });
  }

  /** Tocco, Invio o fine del conto alla rovescia: si entra nella home. */
  dismissIntro(): void {
    if (this.phase() !== GamePhase.INTRO) return;
    if (this.introTimer) {
      clearTimeout(this.introTimer);
      this.introTimer = undefined;
    }
    localStorage.setItem(this.introSeenKey, '1');
    this.phase.set(this.phaseBeforeIntro);
    this.cdr.detectChanges();
  }

  /** Comando admin: rivede l'intro anche se il browser l'ha già salvata. */
  replayIntro(): void {
    if (this.phase() !== GamePhase.INTRO) {
      this.phaseBeforeIntro = this.phase() as Exclude<TvPhase, typeof GamePhase.INTRO>;
    }
    this.phase.set(GamePhase.INTRO);
    this.armIntro();
    this.cdr.detectChanges();
  }

  async openLobby(): Promise<void> {
    if (this.currentGameId()) return;

    // Lobby: il proprietario dei loop torna alla sala d'attesa.
    this.audioService.setOwner('lobby');
    // Partita nuova, palette nuove: le assegnazioni della precedente non valgono più.
    this.theme.resetTeamThemes();
    const newGame = await firstValueFrom(this.gameService.createGame());
    this.currentGameId.set(newGame.id);
    localStorage.setItem('activeGameId', newGame.id.toString());
    this.ws.subscribeToGame(newGame.id);
    void this.ensurePairingCode();
  }

  /**
   * Apre il conteggio del round: da qui in poi i punti valgono per il vincitore.
   * Fuori da questa finestra (bonus, attese, ingressi a metà) non contano.
   */
  private beginRoundScoring(): void {
    this.roundPoints.clear();
    // Fotografia completa della classifica: il riepilogo usa i totali e la
    // rigioca round riporta la classifica esattamente a questo punto.
    this.roundStartEntries = this.leaderboardService.entries().map((entry) => ({ ...entry }));
    this.rememberRoundStartSnapshot(this.openRoundIndex(), this.roundStartEntries);
    this.roundStartTotals = new Map(
      this.roundStartEntries.map((player) => [player.playerName, player.totalPoints]),
    );
    this.roundStartKnown = true;
    this.roundScoring = true;
    this.persistRoundPoints();
  }

  /** Salva la fotografia d'inizio round su disco, per poter tornare indietro. */
  private rememberRoundStartSnapshot(roundIndex: number | null, entries: PlayerScore[]): void {
    const gameId = this.currentGameId();
    if (!gameId || roundIndex == null || roundIndex < 0) return;
    try {
      const all = this.readRoundStartSnapshots(gameId);
      all.rounds[String(roundIndex)] = entries.map((entry) => ({
        playerName: entry.playerName,
        totalPoints: entry.totalPoints,
        correctAnswers: entry.correctAnswers,
        wrongAnswers: entry.wrongAnswers,
      }));
      const keys = Object.keys(all.rounds)
        .map((key) => Number(key))
        .filter((key) => Number.isInteger(key))
        .sort((a, b) => a - b);
      // Le fotografie vecchie non servono: restano le ultime 40 della partita.
      for (const key of keys.slice(0, Math.max(0, keys.length - 40))) {
        delete all.rounds[String(key)];
      }
      localStorage.setItem(ROUND_START_SNAPSHOTS_KEY, JSON.stringify(all));
    } catch {
      // Storage pieno o negato: resta la fotografia in memoria del round corrente.
    }
  }

  private readRoundStartSnapshots(gameId: number | null): { gameId: number | null; rounds: Record<string, any[]> } {
    if (!gameId) return { gameId: null, rounds: {} };
    try {
      const raw = JSON.parse(localStorage.getItem(ROUND_START_SNAPSHOTS_KEY) ?? 'null');
      if (raw && Number(raw.gameId) === Number(gameId)
          && raw.rounds && typeof raw.rounds === 'object' && !Array.isArray(raw.rounds)) {
        return { gameId, rounds: raw.rounds };
      }
    } catch {
      // Storage illeggibile: nessuna fotografia disponibile.
    }
    return { gameId, rounds: {} };
  }

  private roundStartSnapshotFor(gameId: number | null, roundIndex: number): PlayerScore[] | null {
    const all = this.readRoundStartSnapshots(gameId);
    const rows = all.rounds[String(roundIndex)];
    if (!Array.isArray(rows)) return null;
    const entries: PlayerScore[] = [];
    for (const row of rows) {
      const playerName = String(row?.playerName ?? '').trim();
      if (!playerName) continue;
      entries.push({
        playerName,
        totalPoints: Number(row?.totalPoints) || 0,
        correctAnswers: Number(row?.correctAnswers) || 0,
        wrongAnswers: Number(row?.wrongAnswers) || 0,
        position: 0,
      });
    }
    return entries;
  }

  private removeRoundStartSnapshotsFrom(gameId: number | null, fromRoundIndex: number): void {
    if (!gameId) return;
    const all = this.readRoundStartSnapshots(gameId);
    let changed = false;
    for (const key of Object.keys(all.rounds)) {
      const index = Number(key);
      if (Number.isInteger(index) && index >= fromRoundIndex) {
        delete all.rounds[key];
        changed = true;
      }
    }
    if (!changed) return;
    try {
      if (Object.keys(all.rounds).length > 0) {
        localStorage.setItem(ROUND_START_SNAPSHOTS_KEY, JSON.stringify(all));
      } else {
        localStorage.removeItem(ROUND_START_SNAPSHOTS_KEY);
      }
    } catch {
      // Storage negato: la fotografia resterà solo in memoria.
    }
  }

  /**
   * Il verdetto del round vive in memoria: dopo un refresh va ritrovato, o il
   * tema della TV passerebbe a chi ha fatto punti solo nella seconda parte.
   * Sta in storage con l'indice del round, così un conteggio di un altro round
   * non viene applicato.
   */
  private persistRoundPoints(): void {
    const gameId = this.currentGameId();
    const roundIndex = this.openRoundIndex();
    if (!gameId || roundIndex == null) return;
    try {
      localStorage.setItem(ROUND_POINTS_KEY, JSON.stringify({
        gameId,
        roundIndex,
        points: [...this.roundPoints],
        // Base del riepilogo: un refresh a metà round non deve gonfiare i delta.
        start: [...this.roundStartTotals],
        entries: this.roundStartEntries,
      }));
    } catch {
      // Quota piena: resta la memoria della sessione, che copre il caso comune.
    }
  }

  private restoreRoundPoints(roundIndex: number | null): void {
    const gameId = this.currentGameId();
    if (!gameId || roundIndex == null) return;
    let stored: any = null;
    try {
      stored = JSON.parse(localStorage.getItem(ROUND_POINTS_KEY) ?? 'null');
    } catch {
      return;
    }
    if (!stored || !Array.isArray(stored.points)) return;
    if (Number(stored.gameId) !== gameId || Number(stored.roundIndex) !== roundIndex) return;

    // Senza la base salvata il riepilogo non ha numeri credibili: meglio
    // saltarlo che mostrare il totale di serata come guadagno del round.
    this.roundStartKnown = Array.isArray(stored.start);
    this.roundStartTotals = new Map(
      (this.roundStartKnown ? stored.start : [])
        .filter((row: unknown) => Array.isArray(row) && String(row[0] ?? '').trim())
        .map((row: [string, unknown]) => [String(row[0]).trim(), Number(row[1]) || 0]),
    );
    this.roundStartEntries = Array.isArray(stored.entries)
      ? stored.entries
          .filter((row: any) => row && String(row.playerName ?? '').trim())
          .map((row: any) => ({
            playerName: String(row.playerName).trim(),
            totalPoints: Number(row.totalPoints) || 0,
            correctAnswers: Number(row.correctAnswers) || 0,
            wrongAnswers: Number(row.wrongAnswers) || 0,
            position: 0,
          }))
      : null;
    this.roundPoints.clear();
    for (const row of stored.points) {
      if (!Array.isArray(row)) continue;
      const playerName = String(row[0] ?? '').trim();
      const points = Number(row[1]);
      if (!playerName || !Number.isFinite(points) || points <= 0) continue;
      this.roundPoints.set(playerName, points);
    }
    // Il round è di nuovo aperto: i punti che arrivano ora si sommano.
    this.roundScoring = true;
  }

  /**
   * Indice 0-based del round aperto, preso dalla scaletta.
   *
   * `startNewRound` incrementa `currentRound` all'apertura e `completeRound`
   * non lo tocca: il round in corso è quindi `currentRound - 1`. Non si usa
   * `round().roundIndex`, che dopo un refresh può essere ancora quello della
   * fotografia precedente (o mancare del tutto) e sposterebbe il conteggio su
   * un altro round.
   */
  private openRoundIndex(): number | null {
    const index = this.roundManager.getCurrentRound() - 1;
    return index >= 0 ? index : null;
  }

  /**
   * Atto della serata (1–5) del round aperto: decide la base d'atto e i file
   * da caricare. Prima del primo round si resta sull'atto 1, come la lobby.
   */
  private currentActNumber(): number {
    return Math.floor((this.openRoundIndex() ?? 0) / ROUNDS_PER_ACT) + 1;
  }

  private clearPersistedRoundPoints(): void {
    try {
      localStorage.removeItem(ROUND_POINTS_KEY);
    } catch {
      // Storage non disponibile: niente da pulire.
    }
  }

  /**
   * Chiude il conteggio e memorizza il tema del vincitore. Vince chi ha fatto
   * più punti DENTRO il round: il totale in classifica non c'entra, così chi
   * entra a metà o incassa un bonus fra due round non falsa il colore della TV.
   */
  private settleRoundWinner(): void {
    if (!this.roundScoring) return;
    this.roundScoring = false;
    this.persistRoundScoreHistory();

    let best = 0;
    let winner: string | null = null;
    let tie = false;

    for (const [name, points] of this.roundPoints) {
      if (points <= 0) continue;
      if (points > best) {
        best = points;
        winner = name;
        tie = false;
      } else if (points === best) {
        tie = true;
      }
    }

    this.roundWinnerTheme = winner && !tie ? this.theme.themeForTeam(winner) : null;
    this.roundPoints.clear();
    // Verdetto assegnato: un refresh non deve riassegnarlo a un altro round.
    this.clearPersistedRoundPoints();
  }

  /**
   * N-15: la TV manda al server i punti del round prima di azzerarli. Il
   * server tiene una riga per roundIndex, quindi un retry sostituisce la riga
   * e non somma due volte. Include anche le squadre a zero: servono per il
   * round peggiore nelle statistiche.
   */
  private persistRoundScoreHistory(): void {
    const roundIndex = this.openRoundIndex();
    const gameId = this.currentGameId();
    if (roundIndex == null || !gameId) return;

    const totals = new Map(
      this.leaderboardService.getLeaderboard().map((player) => [player.playerName, player.totalPoints]),
    );
    const names = new Set<string>([...totals.keys(), ...this.roundPoints.keys()]);
    const entries = [...names].map((playerName) => ({
      playerName,
      points: this.roundPoints.get(playerName) ?? 0,
      totalPoints: totals.get(playerName) ?? 0,
    }));
    if (!entries.length) return;

    const type = this.currentMode()?.type ?? null;
    this.rememberRoundHistory(gameId, roundIndex, type, entries);
    this.queueRoundScoresSave(gameId, roundIndex, type, entries);
  }

  /** Copia locale dell'ultimo round: la classifica non aspetta il PUT. */
  private rememberRoundHistory(
    gameId: number,
    roundIndex: number,
    type: string | null,
    entries: Array<{ playerName: string; points: number; totalPoints: number }>,
  ): void {
    if (gameId !== this.roundHistoryGameId) {
      this.roundHistoryCache.clear();
      this.roundHistoryGameId = gameId;
    }
    this.roundHistoryCache.set(roundIndex, {
      roundIndex,
      type,
      savedAt: Date.now(),
      entries: entries.map((entry) => ({ ...entry })),
    });
  }

  private async loadLeaderboardHistory(): Promise<void> {
    // Al primo avvio la classifica può essere richiesta prima della sessione:
    // senza token il server risponde 401 e la console si sporca per nulla.
    if (!this.reliability.token()) return;
    const gameId = this.currentGameId();
    if (!gameId) return;
    if (gameId !== this.roundHistoryGameId) {
      this.roundHistoryCache.clear();
      this.roundHistoryGameId = gameId;
    }
    // Nessuna storia vecchia resta appesa mentre arriva quella della partita.
    this.leaderboardHistory.set(null);

    let serverRounds: RoundScoreRound[] = [];
    try {
      const history = await firstValueFrom(this.gameService.getRoundScores(gameId));
      serverRounds = Array.isArray(history?.rounds) ? history.rounds : [];
    } catch {
      // La TV resta in scena: le righe già scritte localmente bastano per il round.
    }

    const rounds = new Map<number, RoundScoreRound>();
    for (const round of serverRounds) rounds.set(Number(round.roundIndex), round);
    for (const [roundIndex, round] of this.roundHistoryCache) rounds.set(roundIndex, round);
    this.leaderboardHistory.set({
      gameId,
      rounds: [...rounds.values()].sort((a, b) => Number(a.roundIndex) - Number(b.roundIndex)),
    });
  }

  private queueRoundScoresSave(
    gameId: number,
    roundIndex: number,
    type: string | null,
    entries: Array<{ playerName: string; points: number; totalPoints: number }>,
    attempt = 0,
  ): void {
    void firstValueFrom(this.gameService.saveRoundScores(gameId, roundIndex, type, entries))
      .catch(() => {
        if (attempt >= 2) return;
        // La partita è fissata all'inizio: un reset nel frattempo non deve
        // spostare lo storico del vecchio round sulla nuova serata.
        setTimeout(() => this.queueRoundScoresSave(gameId, roundIndex, type, entries, attempt + 1), 1500);
      });
  }

  /** La TV parte in acido e adotta il tema del round precedente, se c'è stato un vincitore. */
  private applyRoundWinnerTheme(): void {
    this.theme.applyFromRemote(this.roundWinnerTheme ?? 'editorial-acid');
    this.roundWinnerTheme = null;
  }

  /**
   * Rullo da slot machine: i nomi delle categorie (o dei temi Musica) scorrono
   * per `durationMs`, poi il nastro si ferma sulla scelta. Serve a dare
   * suspense all'estrazione, non è decorazione: senza si passa dal buio alla
   * domanda.
   *
   * T-6: il suono segue il rullo, non il contrario. La cadenza viene da
   * `slotTickSchedule` (parte veloce, rallenta) e a ogni cambio di nome parte un
   * tick; allo stop un clack solo, poi il jingle della scelta. In pausa gli
   * eventi tacciono da soli (`AudioService.play` risponde `false`), alla ripresa
   * la cadenza continua da dove era.
   */
  private async rollSlot(
    pool: ReadonlyArray<{ id: number; name?: string }>,
    durationMs = 5000,
  ): Promise<void> {
    const names = pool
      .map((category) => String(category.name ?? '').trim())
      .filter((name) => name.length > 0);
    if (names.length === 0) return;

    this.slotRolling.set(true);
    const startedAt = Date.now();
    const ticks = slotTickSchedule(durationMs);
    let index = 0;
    for (const tick of ticks) {
      const wait = startedAt + tick.atMs - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      this.slotRollName.set(names[index % names.length]);
      index += 1;
      this.audioService.playSlotSpin();
    }

    // Un ultimo tick se la coda del nastro supera l'ultimo passo della tabella.
    if (Date.now() - startedAt < durationMs && ticks.length > 0) {
      const wait = startedAt + durationMs - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      this.slotRollName.set(names[index % names.length]);
      this.audioService.playSlotSpin();
    }

    const chosen = pool.find((category) => category.id === this.selectedCategoryId())?.name;
    this.slotRollName.set(String(chosen ?? names[0]));
    this.slotRolling.set(false);
    this.audioService.playSlotStop();
    await new Promise((resolve) => setTimeout(resolve, 140));
    this.audioService.playSlotWin();
  }

  /**
   * Primo round: la lobby deve dare il tempo agli ultimi telefoni di entrare.
   * Non si conosce il numero atteso, quindi si usa la presenza reale: appena
   * il conteggio resta fermo per 1,2 s si parte; al massimo dopo 4 s.
   */
  private async waitForFirstRoundPlayers(): Promise<void> {
    if (this.roundManager.getCurrentRound() !== 0 || this.roundManager.isSimulation()) return;
    if (this.presencePlayers().length === 0) return;

    const startedAt = Date.now();
    let lastCount = this.presencePlayers().length;
    let stableSince = Date.now();
    while (Date.now() - startedAt < 4000) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      const count = this.presencePlayers().length;
      if (count !== lastCount) {
        lastCount = count;
        stableSince = Date.now();
      } else if (Date.now() - stableSince >= 1200) {
        return;
      }
    }
  }

  async startNewRound(forcedType?: GameModeType) {
    // Un solo round alla volta. Un secondo AVANTI durante l'apertura (uscita,
    // targa, preparazione) prima faceva partire un altro round: i due
    // caricamenti finivano in ordine imprevedibile, vinceva l'ultimo e la sala
    // vedeva il gioco sbagliato mentre la scaletta perdeva un round. Il test
    // locale può ancora forzare il tipo e interrompere l'apertura.
    if (this.openingRound && !forcedType) return;
    // Solo la schermata TEST LOCALE passa il tipo: in serata resta undefined.
    this.localTestMode = Boolean(forcedType);
    // La scena sta uscendo e il server non ha ancora il round nuovo: uno
    // snapshot "nessun round" in questa finestra non deve riavvolgere la
    // scaletta. Il finally copre anche uscite anticipate ed errori.
    this.openingRound = true;
    try {
      await this.startNewRoundNow(forcedType);
    } finally {
      this.openingRound = false;
      this.replayingRound = false;
    }
  }

  /** Corpo di `startNewRound`, separato per delimitare la finestra di apertura. */
  private async startNewRoundNow(forcedType?: GameModeType) {
    // Test locale o rigioca/indietro: se la serata era finita, il palco riapre.
    if (forcedType || this.replayingRound) this.gameOverNotice.set(false);
    this.openingRoundType.set(null);
    if (this.phase() === GamePhase.INTRO) this.dismissIntro();
    // N-13: il primo round non parte mentre i telefoni stanno ancora
    // entrando. Si aspetta che la lista delle presenze si fermi, con un
    // tetto di 4 s; senza nessuno collegato non ha senso aspettare.
    await this.waitForFirstRoundPlayers();
    // Un round nuovo cancella l'apertura rimasta in attesa di una demo.
    this.pendingRoundOpen = undefined;
    this.stopDemo();
    // Uscita scenica del gioco precedente: nessun cambio di scena a taglio.
    await this.playExit();

    // Un round nuovo deve poter partire anche con la classifica a schermo:
    // altrimenti la TV resta bloccata sulla classifica e la regia non riesce
    // più ad andare avanti.
    if (this.isShowingLeaderboard()) this.closeLeaderboard();
    if (this.roundRecapOpen()) {
      this.roundRecapOpen.set(false);
      this.roundRecapRows.set([]);
      const recapGameId = this.currentGameId();
      if (recapGameId != null) this.ws.broadcastStatus(recapGameId, { action: WsAction.ROUND_RECAP_END });
    }

    if (this.isSpinning()) return;
    this.cancelAutoAdvance();

    if (!forcedType && !this.replayingRound && this.roundManager.isGameOver()) {
      // Un alert blocca la TV e copre la dock: a serata finita il palco resta
      // raggiungibile, con le due uscite scritte sul pannello.
      this.gameOverNotice.set(true);
      return;
    }

    this.reset();
    this.revealPending.set(false);
    this.settleRoundWinner();
    this.applyRoundWinnerTheme();

    if (!this.currentGameId()) {
      const newGame = await firstValueFrom(this.gameService.createGame());
      this.currentGameId.set(newGame.id);
      localStorage.setItem('activeGameId', newGame.id.toString());

      // Sottoscrivi ai topic del nuovo gioco
      this.ws.subscribeToGame(newGame.id);
    }


    let extractedType: GameModeType;
    if (this.replayingRound) {
      const replayType = this.roundManager.currentRoundType();
      if (!replayType) return;
      extractedType = replayType;
    } else {
      extractedType = this.roundManager.startNewRound(forcedType);
    }
    this.openingRoundType.set(extractedType);
    this.traceRound('round aperto', { type: extractedType });
    // I telefoni devono lasciare il gioco precedente adesso, non quando la
    // scena è montata: l'annuncio porta solo il tipo e il numero del round.
    // SHOW_QUESTION arriverà dopo l'intro e riempirà la schermata nuova.
    this.ws.broadcastStatus(this.currentGameId()!, {
      action: WsAction.ROUND_INTRO,
      type: extractedType,
      round: this.roundManager.getCurrentRound(),
      roundTotal: this.roundManager.getTotalRounds(),
    });

    // Il round appena aperto è il proprietario dei loop che stanno per partire:
    // il round precedente ha già lasciato la scena.
    this.audioService.setOwner(
      `round:${this.roundManager.getCurrentRound()}:${extractedType}`,
    );


    // La TV mantiene viva la propria sessione: se il Wi-Fi cade torna
    // online da sola e riallinea versione ed eventi al server.
    this.reliability.start(this.currentGameId() ?? 1, 'TV');

    const progress = this.roundManager.getProgress();
    this.roundInfo.set(progress.text);


    this.audioService.stopSuspense();

    this.phase.set('SPINNING');
    this.showTypeReveal.set(extractedType);
    // Stesso titolo per tutti i giochi: la sala legge il nome prima del round.
    await new Promise(r => setTimeout(r, TV_TIMING.typeRevealMs));
    this.showTypeReveal.set(null);

    // Prima apparizione del gioco nella serata: parla la demo, poi il round apre.
    // Solo nella serata vera: in prova e simulazione la demo fermerebbe la sala.
    if (!this.replayingRound && !forcedType && this.firstAppearance(extractedType)) {
      this.pendingRoundOpen = () => void this.openRound(extractedType);
      this.startDemo(extractedType);
      return;
    }
    await this.openRound(extractedType);
  }

  /**
   * Apertura vera del round. Sta separata da `startNewRound` perché la demo
   * della prima apparizione può mettersi in mezzo e chiudersi con SALTA.
   */
  private async openRound(extractedType: GameModeType): Promise<void> {
    this.isSpinning.set(true);

    try {
      const categories = this.allCategories();
      const categoryName = this.getCategoryForType(extractedType);
      const selectedCategory = categories.find(c => c.name === categoryName);
      if (selectedCategory) this.selectedCategoryId.set(selectedCategory.id);

      // Anche il Black Jack passa dal backend: così il round entra nello stato
      // autorevole (roundIndex, evento ROUND_STARTED, snapshot) come tutti gli
      // altri giochi. Mazzo e banco restano nel mode della TV, il payload è
      // solo la configurazione del round.
      const nextRound: any = await firstValueFrom(
        this.aiService.triggerNewAiRound(
          this.currentGameId()!,
          categoryName,
          extractedType,
          this.azzardoDifficulty(extractedType),
          this.roundManager.getCurrentRound(),
          this.replayingRound ? this.openRoundIndex() : null,
        )
      );



      let parsedPayload = nextRound.payload;
      if (typeof parsedPayload === 'string') {
        parsedPayload = JSON.parse(parsedPayload);
      }

      const quizRoundStartId = extractedType === 'QUIZ' ? String(nextRound?.roundStartId ?? '') : '';
      if (extractedType === 'QUIZ' && !quizRoundStartId) throw new Error('Identità del round Quiz assente');
      this.round.set(nextRound);
      this.rememberServerRoundIndex(nextRound?.roundIndex);
      // Il server ha aperto il round adesso: la sua scadenza non deve correre
      // durante l'introduzione. Si tiene in pausa finché il round non parte.
      this.holdRoundDeadline();

      // La categoria dell'animazione a bolle deve essere quella reale del payload:
      // per Ultima spiaggia il backend sceglie la categoria dell'occorrenza.
      // Per Musica il payload porta gli undici temi e quello estratto: la TV
      // ferma il rullo su quella bolla, senza toccare il tabellone del Quiz.
      if (parsedPayload?.type === 'MUSIC') {
        const theme = String(parsedPayload?.theme ?? '').trim();
        this.musicTheme.set(theme || null);
        const themes = Array.isArray(parsedPayload?.themes) ? parsedPayload.themes : [];
        const index = themes.findIndex((name: unknown) => String(name).trim() === theme);
        if (index >= 0) this.selectedCategoryId.set(MUSIC_THEME_BASE + index);
      } else {
        this.musicTheme.set(null);
      }

      const payloadCategory = String(parsedPayload?.category ?? '').trim();
      if (payloadCategory) {
        const selected = categories.find((category) =>
          String(category.name).trim().toLowerCase() === payloadCategory.toLowerCase()
        );
        if (selected) this.selectedCategoryId.set(selected.id);
      }

      let activePlayers = this.leaderboardService.getLeaderboard()
        .map(p => p.playerName)
        .filter(name => !this.isExpelled(name));
      // Anche chi ha 0 punti (o è appena entrato) deve giocare: unisco la
      // classifica con i telefoni presenti sul backend. Altrimenti Bomba e
      // gli altri mode a squadre partono con un solo nome dopo un reset e il
      // server li rifiuta ("servono almeno 2 squadre").
      try {
        const diagnostics = await this.reliability.diagnostics(this.currentGameId()!);
        const deviceRows = Array.isArray(diagnostics?.presence)
          ? diagnostics.presence
          : Array.isArray(diagnostics?.devices)
            ? diagnostics.devices
            : Array.isArray(diagnostics?.devices?.devices)
              ? diagnostics.devices.devices
              : [];
        const presentPlayers = deviceRows
          .filter((device: any) => device?.playerName
            && (device.role === 'REMOTE' || device.role === 'TV'))
          .map((device: any) => String(device.playerName).trim())
          .filter((playerName: string) => playerName.length > 0 && !this.isExpelled(playerName));
        this.presencePlayers.set(presentPlayers);
        this.assignTeamThemes(presentPlayers);
        activePlayers = Array.from(new Set([...activePlayers, ...presentPlayers]));
      } catch {
        // Senza diagnostica si gioca con la classifica: meglio che niente.
      }

      const mode = this.gameModeService.createMode(
        this.buildModeConfig(
          parsedPayload.type || extractedType,
          parsedPayload,
          activePlayers,
          quizRoundStartId,
          Number(nextRound?.roundIndex),
        ),
      );

      this.currentMode.set(mode);
      // Bomba: il tabellone si prepara durante l'intro, in pausa sul server.
      // Così la scena non mostra «TOCCA A —» e «0 / 0» per sette secondi.
      if (mode.type === 'BOMBA') void mode.preload?.();
      this.openingRoundType.set(null);
      this.traceRound('modalità montata', { type: mode.type, players: activePlayers.length });
      // L'atto decide la base e i file da tenere in memoria; il gioco, se ha
      // un loop suo, prende il posto della base.
      this.audioService.setActBed(this.currentActNumber());
      this.audioService.setGameBed(mode.type);

      if (mode.requiresBubbles && categories.length > 0) {
        const bubblePool = this.bubbleCategories();
        const randomIndex = Math.floor(Math.random() * bubblePool.length);
        this.animatedCategoryId.set(bubblePool[randomIndex].id);

        this.bubblesDismissed.set(false);
        this.bubblesStill.set(false);
        this.phase.set('SPINNING');
        if (mode.type === 'MUSIC') {
          // Quattro secondi di temi fermi: prima si leggono le undici bolle,
          // poi partono. Senza questa pausa il rullo arriva subito e nessuno
          // fa in tempo a capire di che gioco si tratta.
          this.bubblesStill.set(true);
          await new Promise(r => setTimeout(r, 4000));
          this.bubblesStill.set(false);
        }
        // Prima le bolle girano sul tabellone, poi parte il rullo da slot.
        await new Promise(r => setTimeout(r, 2600));
        // Da qui le bolle non tornano più: il rullo le sostituisce e resta
        // a schermo fino alla categoria estratta, senza pause intermedie.
        this.bubblesDismissed.set(true);
        this.bubblesStill.set(false);
        await this.rollSlot(bubblePool);

        // Il rullo si ferma sulla categoria scelta, poi resta a schermo
        // come titolo sopra la domanda.
        this.phase.set('SELECTED');
        this.animatedCategoryId.set(this.selectedCategoryId());
        await new Promise(r => setTimeout(r, 1600));
      }

      this.phase.set('QUESTION');
      this.showQuestion.set(true);
      // Il pannello RISPOSTE mostra il round in corso: senza azzerarlo
      // accumulava le risposte di tutta la serata e ne tagliava sei.
      this.ws.clearResponses();

      // La domanda si legge senza timer: titolo, lettura, opzioni sfalsate,
      // respiro e 3-2-1. Il timer e i telefoni partono solo alla fine.
      const question = String(
        parsedPayload?.question ?? this.currentRoundPayload()?.question ?? '',
      );
      const optionCount = Array.isArray(parsedPayload?.options)
        ? parsedPayload.options.length
        : (this.getSafeDisplayData().options?.length ?? 0);
      const arrived = await this.runStage(mode.type, question, optionCount);
      if (!arrived || this.currentMode() !== mode) {
        // Scena cancellata: la pausa dell'introduzione non resta appesa.
        this.openingRoundType.set(null);
        this.releaseRoundDeadline();
        return;
      }

      // Fine dell'introduzione: la scadenza del round riparte da qui. Si
      // attende la risposta del server perché la TV deve annunciare ai telefoni
      // la stessa scadenza assoluta, non una calcolata sul proprio orologio.
      await this.releaseRoundDeadline();
      // Se nel frattempo il round è stato chiuso, l'apertura non deve andare
      // avanti: il timer a zero e il rullo acceso sono lo stato che si vedeva
      // in sala dopo una pausa con chiusura del round.
      if (!this.isSpinning()) return;
      this.timer.set(mode.timerDuration);
      this.beginRoundScoring();

      const safeData = this.getSafeDisplayData();
      // Musica: i telefoni non devono poter leggere titolo, artista né URL
      // della clip, altrimenti la soluzione è nel payload della WebSocket.
      const phoneData = this.phoneSafeState(safeData);
      const payloadString = JSON.stringify(phoneData);
      const rawPayloadString = (parsedPayload.type || extractedType) === 'MUSIC'
        ? JSON.stringify(phoneData)
        : (typeof nextRound.payload === 'string'
          ? nextRound.payload
          : JSON.stringify(nextRound.payload));

      this.ws.broadcastStatus(this.currentGameId()!, {
        action: WsAction.SHOW_QUESTION,
        type: parsedPayload.type || extractedType,
        ...(quizRoundStartId ? { roundStartId: quizRoundStartId } : {}),
        payload: payloadString,
        rawPayload: rawPayloadString,
        round: this.roundManager.getCurrentRound(),
        roundTotal: this.roundManager.getTotalRounds(),
        ...(this.roundDeadlineAtMs > 0 ? { roundDeadlineAt: this.roundDeadlineAtMs } : {}),
        ...(safeData.manche ? { manche: safeData.manche, mancheTotal: safeData.mancheTotal, points: safeData.manchePoints, category: safeData.categoryLabel } : {}),
      });


      if (this.roundClockApplies(mode)) this.audioService.startClock(mode.getTimerValue());
      this.startRoundSuspense(mode.type);
      if (mode.type === 'BOMBA') {
        this.audioService.playBombSiren();
        // Miccia sotto la sirena: la TV fa sentire che la bomba è accesa.
        this.audioService.playFuse();
      }

      if (!this.isSpinning()) return;
      await mode.start();
      if (!this.isSpinning()) return;

      // Musica: il payload di SHOW_QUESTION è di prima dell'avvio del mode e
      // porta ancora manche 0 e fase IDLE. Il via deve dire la manche vera e
      // la soluzione, altrimenti la regia resta su N/A e i telefoni si
      // disarmano subito dopo il primo MUSIC_PHASE.
      const musicVoting = mode.type === 'MUSIC' ? this.getSafeDisplayData() : null;
      const musicPhone = musicVoting ? this.phoneSafeState(musicVoting) : null;
      const votingPayload = musicPhone ? JSON.stringify(musicPhone) : payloadString;
      const votingRaw = musicPhone ? votingPayload : rawPayloadString;
      const votingManche = Number(musicVoting?.manche) || 0;

      this.ws.broadcastStatus(this.currentGameId()!, {
        action: WsAction.START_VOTING,
        type: parsedPayload.type || extractedType,
        ...(quizRoundStartId ? { roundStartId: quizRoundStartId } : {}),
        payload: votingPayload,
        rawPayload: votingRaw,
        round: this.roundManager.getCurrentRound(),
        roundTotal: this.roundManager.getTotalRounds(),
        ...(this.roundDeadlineAtMs > 0 ? { roundDeadlineAt: this.roundDeadlineAtMs } : {}),
        ...(votingManche > 0
          ? { manche: votingManche, mancheTotal: Number(musicVoting?.mancheTotal) || 5 }
          : {}),
        ...(mode.type === 'MUSIC' ? { solution: this.solutionForMode(mode) } : {}),
      });

      this.isSpinning.set(false);

    } catch (err) {
      console.error('❌ Errore nuovo round:', err);
      this.openingRoundType.set(null);
      this.traceRound('apertura fallita', {
        type: extractedType,
        error: String((err as Error)?.message ?? err),
      });
      this.isSpinning.set(false);
      this.phase.set('IDLE');
      this.audioService.stopClock();
      this.audioService.stopSuspense();
    }
  }


  /**
   * Un round chiuso durante l'apertura (per esempio mentre la TV era in pausa)
   * non deve lasciare il rullo acceso e il timer a zero. Si annulla la
   * sequenza, si spegne `isSpinning` e si ferma la modalità: AVANTI torna
   * disponibile e il round successivo riparte da uno stato pulito.
   */
  private abortOpeningRound(reason: string): void {
    if (!this.isSpinning()) return;
    this.traceRound('apertura annullata', { reason });
    this.stage.cancel();
    this.clearStageOverlays();
    this.isSpinning.set(false);
    this.openingRoundType.set(null);
    this.revealPending.set(false);
    this.timer.set(0);
    const mode = this.currentMode();
    (mode as any)?.stop?.();
  }

  /**
   * Configurazione comune a un round: la usano sia l'apertura normale sia la
   * ripresa dopo un refresh, così i due percorsi non possono divergere.
   */
  private buildModeConfig(
    type: GameModeType,
    payload: any,
    activePlayers: string[],
    quizRoundStartId = '',
    roundIndex?: number,
  ): GameModeConfig {
    const modeToken = {};
    this.activeModeToken = modeToken;
    const isCurrentMode = () => modeToken === this.activeModeToken;
    /**
     * Una modalità chiusa può ancora emettere callback mentre la regia ha già
     * aperto il round dopo. Tutte quelle che toccano TV, audio o server devono
     * restare della modalità che le ha create.
     */
    const guard = <T extends (...args: any[]) => any>(callback: T): T => ((...args: Parameters<T>) => {
      if (!isCurrentMode()) return undefined as ReturnType<T>;
      return callback(...args);
    }) as T;

    return {
      type,
      payload,
      gameId: this.currentGameId() ?? 1,
      roundIndex: Number.isFinite(roundIndex) ? roundIndex : undefined,
      serverNow: () => this.reliability.serverNow(),
      onTimerTick: guard((seconds) => this.timer.set(seconds)),
      onTimerEnd: guard(() => this.onModeTimeout(modeToken)),
      onBuzz: guard((playerName) => this.onPlayerBuzz(playerName)),
      // La domanda di Quiz e Indovina chi tiene la base d'atto 6 dB sotto.
      onQuestionOpenChange: guard((open) => this.audioService.setQuestionActive(open)),
      activePlayers: activePlayers,
      onCountdownTick: guard((seconds) => this.onCountdownTick(seconds)),
      onPlayerEliminated: guard((playerName) => this.onArenaEliminated(playerName)),
      onRoundEnded: guard(() => this.onModeRoundEnded()),
      onTvCheckpoint: guard((checkpoint) => {
        // Una modalità chiusa può ancora emettere il suo ultimo stato: se il
        // round aperto è un altro, il server risponderebbe 409 (checkpoint di
        // un gioco diverso dal suo), o salverebbe 5/5 sul round nuovo. Si manda
        // solo quello della modalità viva.
        const mode = this.currentMode();
        if (!mode || mode.type !== checkpoint.type) return;
        const roundIndex = this.tvRoundIndex();
        if (roundIndex == null || this.closingRound) return;
        this.reliability.saveTvCheckpoint({
          mode: checkpoint.type,
          revision: checkpoint.revision,
          state: checkpoint.state,
          roundIndex,
        });
      }),
      onArenaInactivityCheck: async (players: string[]) => {
        if (!isCurrentMode()) return [];
        const response = await firstValueFrom(
          this.gameService.tickArenaInactivity(this.currentGameId()!, players),
        );
        return Array.isArray(response?.penalties) ? response.penalties : [];
      },
      quizRoundStartId,
      // PP-06: ogni modalità che apre una manche (Azzardo, Ultima Spiaggia,
      // Tennis, Biglie) rinnova la scadenza con lo stesso metodo di PP-01.
      onMancheStart: guard(() => this.openMancheOnServer(type)),
      onBroadcast: guard((event: any) => {
        // PP-01: ogni annuncio di manche rinnova la scadenza sul server. Il
        // relay del server rimette comunque la scadenza autorevole nel
        // messaggio; la TV intanto si allinea per i prossimi annunci.
        let outgoing = event;
        if (event?.action === WsAction.START_VOTING) {
          void this.openMancheOnServer(String(event.type ?? ''));
          if (!(Number(event.roundDeadlineAt) > 0) && this.roundDeadlineAtMs > 0) {
            outgoing = { ...event, roundDeadlineAt: this.roundDeadlineAtMs };
          }
        }
        this.ws.broadcastStatus(this.currentGameId()!,
          this.phoneSafeState(outgoing.action === WsAction.QUIZ_STATE
            ? { ...outgoing, roundStartId: quizRoundStartId }
            : outgoing));
        // Musica: il mode annuncia qui ogni fase e ogni manche. La TV si
        // riallinea subito sullo stato locale, senza aspettare l'eco del
        // WebSocket; l'eco resta solo un ripiego innocuo.
        if (event?.action === 'MUSIC_PHASE') this.onMusicPhase(event);
      }),
      onSetteMezzoState: guard((state: unknown | null) => this.reliability.saveSetteMezzoState(state)),
      onUltimaSpiaggiaLevel: guard((playerName: string, level: number) => {
        // Il livello è consumato per tutta la partita, non solo per la manche:
        // la prossima occorrenza lo legge dal backend e non lo ripropone.
        this.gameService.recordUltimaSpiaggiaLevel(this.currentGameId()!, playerName, level)
          .subscribe({
            error: (err) => console.error('❌ Registrazione livello Ultima spiaggia:', err),
          });
      }),
      playerPoints: (playerName: string) =>
        this.leaderboardService.getPlayerStats(playerName)?.totalPoints ?? 0,
      startTimeBuzzer: (manche: number) => new Promise<number | null>((resolve) => {
        // Il via ai telefoni lo manda il backend, non la TV: così è lui a
        // sapere da quando parte il cronometro e può validare i tempi.
        this.gameService.startTimeBuzzer(this.currentGameId()!, manche).subscribe({
          next: (res) => {
            // PP-01: la scadenza rinnovata per questa manche arriva col via.
            const deadline = Number(res?.deadlineAt);
            if (Number.isFinite(deadline) && deadline > 0) this.roundDeadlineAtMs = deadline;
            resolve(Number(res?.startedAt) || null);
          },
          error: () => resolve(null),
        });
      }),
      loadTennisQuestions: async (difficulty: string) => {
        const rows = await firstValueFrom(
          this.gameService.getTennisQuestions(this.currentGameId()!, difficulty, 60),
        );
        return rows.map((row) => ({
          text: row.question,
          options: row.options,
          correctIndex: Math.max(0, row.options.indexOf(row.correctAnswer)),
          difficulty: (row.difficulty === 'MEDIUM' || row.difficulty === 'HARD'
            ? row.difficulty
            : 'EASY') as 'EASY' | 'MEDIUM' | 'HARD',
        }));
      },
      startSpeedRush: async (players: string[]) => firstValueFrom(
        this.gameService.startSpeedRush(this.currentGameId()!, players),
      ),
      finishSpeedRush: async () => {
        const response = await firstValueFrom(this.gameService.finishSpeedRush(this.currentGameId()!));
        return Array.isArray(response?.results) ? response.results : [];
      },
      startQuizManche: async (manche: number, secondsLeft?: number, readingMs?: number) => firstValueFrom(
        this.gameService.startQuizManche(this.currentGameId()!, manche, quizRoundStartId, secondsLeft, readingMs),
      ),
      loadQuizAnswers: async () => firstValueFrom(this.gameService.quizAnswers(this.currentGameId()!)),
      bomba: {
        start: (players: string[], act: number, roundIndex?: number) => firstValueFrom(
          this.gameService.startBomba(this.currentGameId()!, players, act, roundIndex),
        ),
        state: (player?: string) => firstValueFrom(
          this.gameService.getBombaState(this.currentGameId()!, player),
        ),
        pick: (playerName: string, cellId: number) => firstValueFrom(
          this.gameService.pickBomba(this.currentGameId()!, playerName, cellId),
        ),
        pause: () => firstValueFrom(this.gameService.pauseBomba(this.currentGameId()!)),
        resume: () => firstValueFrom(this.gameService.resumeBomba(this.currentGameId()!)),
        reset: () => firstValueFrom(this.gameService.resetBomba(this.currentGameId()!)),
      },
      onAnswerReceived: guard((result: any) => {

        if (result && result.playerName) {


          const points = result.points || 0;
          const isCorrect = !!result.isCorrect;

          // Durante un bonus i punti del round non contano: si classifica
          // il risultato del bonus e si premiano solo i primi tre.
          if (this.bonusActive()) {
            this.recordBonusResult(result.playerName, isCorrect ? 1 : 0);
            return;
          }


          // I premi di fine partita (Tennis: −200 a chi perde) non sono
          // risposte: cambiano i punti, non il conto delle sbagliate.
          this.leaderboardService.addPoints(result.playerName, points, isCorrect, result.countAnswer !== false);


          this.ws.responses.update(list => {
            return list.map(r => {
              if (r.playerName === result.playerName) {
                return { ...r, points: points };
              }
              return r;
            });
          });
        }
      }),
      // N-30: lo scoppio si sente appena il server registra la bomba.
      playBombExplosion: () => this.audioService.playExplosion(),
    };
  }

  private getCategoryForType(type: GameModeType): string {
    switch (type) {
      case 'QUIZ':
        // Il Quiz usa davvero la categoria estratta: la banca ha 10 domande
        // per ognuna delle 16 categorie ufficiali.
        return this.pickCategoryName();
      case 'MUSIC':
        // I temi musicali non sono le categorie del Quiz: li sceglie il server
        // e arrivano nel payload (theme/themes).
        return '';
      case 'IMAGE_BLUR':
        // Le foto sono trasversali (cinema, musica, sport): la categoria
        // serve solo al filtro della banca, che cade sulle altre se vuota.
        return 'CELEBRITÀ';
      case 'WHEEL_OF_FORTUNE':
        return 'PROVERBI E MODI DI DIRE';
      case 'ARENA':
        return 'ARENA';
      case 'TIMELINE':
        // Timeline pesca solo categorie con eventi catalogabili in ordine
        // temporale; il backend filtra gli eventi su questa categoria.
        return this.pickTimelineCategoryName();
      case 'ULTIMA_SPIAGGIA':
        // Ultima spiaggia estrae una categoria per occorrenza: servono cinque
        // domande della stessa categoria, una per livello.
        return this.pickCategoryName();
      case 'TIME_BUZZER':
      case 'AZZARDO':
      case 'BOMBA':
      case 'SPEED_RUSH':
      case 'TENNIS_BATTLE':
        return 'CULTURA GENERALE';
      default:
        return this.pickCategoryName();
    }
  }

  /**
   * Categorie già uscite nella serata. Il caso puro faceva uscire Storia molto
   * più spesso delle altre: si sceglie tra quelle uscite meno, poi a caso.
   */
  private categoryUses = new Map<string, number>();

  private pickCategoryName(): string {
    return this.pickFairCategory(this.allCategories());
  }

  private pickTimelineCategoryName(): string {
    const categories = this.allCategories().filter((category) => category.timeline);
    if (categories.length === 0) return this.pickFairCategory(this.allCategories());
    return this.pickFairCategory(categories);
  }

  private pickFairCategory(pool: ReadonlyArray<{ name: string }>): string {
    if (pool.length === 0) return 'CULTURA GENERALE';
    const uses = (name: string): number => this.categoryUses.get(name) ?? 0;
    const minimum = Math.min(...pool.map((category) => uses(category.name)));
    const leastUsed = pool.filter((category) => uses(category.name) === minimum);
    const chosen = leastUsed[Math.floor(Math.random() * leastUsed.length)];
    this.categoryUses.set(chosen.name, uses(chosen.name) + 1);
    return chosen.name;
  }

  /**
   * 🎮 Ottieni nome italiano del mode
   */
  /** Livello di Azzardo: la serata lo incontra tre volte, sempre più difficile. */
  private azzardoDifficulty(type: GameModeType): string {
    if (type !== 'AZZARDO') return 'medio';
    const played = this.roundManager.getRoundStats().distribution['AZZARDO'] ?? 0;
    const level = levelForOccurrence(played + 1);
    return level === 1 ? 'facile' : level === 3 ? 'difficile' : 'medio';
  }

  getModeName(type: string): string {
    switch (type) {
      case 'QUIZ':
        return 'QUIZ';
      case 'MUSIC':
        return 'INDOVINA LA CANZONE';
      case 'WHEEL_OF_FORTUNE':
        return 'RUOTA DELLA FORTUNA';
      case 'IMAGE_BLUR':
        return 'INDOVINA CHI';
      // case '1VS1':
      //   return '1 CONTRO 1';
      case 'ARENA':
        return 'ARENA BATTLE ROYALE';
      case 'TIMELINE':
        return 'TIMELINE';
      case 'TIME_BUZZER':
        return 'TIME BUZZER';
      case 'ULTIMA_SPIAGGIA':
        return 'ULTIMA SPIAGGIA';
      case 'AZZARDO':
        return 'AZZARDO';
      case 'BIGLIE':
        return 'BIGLIE';
      case 'BOMBA':
        return 'BOMBA';
      case 'SPEED_RUSH':
        return 'SPEED RUSH';
      case 'TENNIS_BATTLE':
        return 'TENNIS BATTLE';
      default:
        return type;
    }
  }

  /**
   * ⏰ Timeout mode
   */
  /** Una squadra è uscita dal cerchio: la TV avvisa il telefono interessato. */
  private onArenaEliminated(playerName: string): void {
    this.audioService.playElimination();
    this.ws.broadcastStatus(this.currentGameId(), {
      action: WsAction.ARENA_ELIMINATED,
      playerName,
    });
  }

  /** Fine del round decisa dalla modalità: Speed Rush chiude subito, Arena ha il podio. */
  private onModeRoundEnded(): void {
    const mode = this.currentMode();
    if (mode?.type === 'SPEED_RUSH') {
      this.onSpeedRushEnded();
      return;
    }
    this.onArenaEnded();
  }

  /** NF-03: arrivano tutti (o scade il conto): il round TV si chiude subito. */
  private onSpeedRushEnded(): void {
    if (this.speedRushFinished) return;
    const mode = this.currentMode();
    if (!mode || mode.type !== 'SPEED_RUSH') return;
    this.speedRushFinished = true;
    mode.stop();
    this.audioService.stopClock();
    this.audioService.stopSuspense();
    this.audioService.playPodium();
    this.isSpinning.set(false);

    const currentRound = this.round();
    if (currentRound) {
      this.round.set({ ...currentRound, status: GamePhase.REVEAL });
    }
    this.ws.broadcastStatus(this.currentGameId()!, { action: WsAction.ROUND_ENDED });
    this.roundManager.completeRound('SPEED_RUSH');
    this.traceRound('round chiuso', { type: 'SPEED_RUSH' });
    const closedMode = this.currentMode();
    setTimeout(() => {
      if (this.destroyRef.destroyed || this.currentMode() !== closedMode) return;
      this.checkLeaderboardDisplay();
    }, REVEAL_DELAY_MS);
  }

  /**
   * Arena finita: niente pulsante nascosto, il round si chiude da solo e la
   * classifica (se prevista) parte in automatico dopo qualche secondo.
   */
  private onArenaEnded(): void {
    if (this.arenaFinished) return;
    this.arenaFinished = true;

    const data = this.currentMode()?.getDisplayData?.();
    const winners = data?.winners ?? [];

    // N-48: nessun piazzamento da versare. I ±10 di ogni risposta sono già in
    // classifica al momento di `ARENA_ANSWER`; sommare qui `team.score` li
    // contava una seconda volta.
    this.ws.broadcastStatus(this.currentGameId(), { action: WsAction.ARENA_ENDED, winners });

    this.audioService.stopClock();
    this.audioService.stopSuspense();
    this.audioService.playPodium();

    const currentRound = this.round();
    if (currentRound) {
      this.round.set({ ...currentRound, status: GamePhase.REVEAL });
    }

    this.roundManager.completeRound('ARENA');
    this.traceRound('round chiuso', { type: 'ARENA' });
    // Stesso respiro degli altri giochi: il podio suona, poi i risultati.
    const closedMode = this.currentMode();
    setTimeout(() => {
      if (this.destroyRef.destroyed || this.currentMode() !== closedMode) return;
      this.checkLeaderboardDisplay();
    }, REVEAL_DELAY_MS);

  }

  /**
   * Biglie: ogni gara versa i punti appena taglia il traguardo. Il round si
   * chiude solo alla fine della finale, quando il componente emette `finished`.
   */
  private onBiglieRoundResult(event: { playerName: string; score: number }): void {
    const playerName = String(event?.playerName ?? '').trim();
    const points = Number(event?.score) || 0;
    if (!playerName || points === 0) return;
    this.leaderboardService.addPoints(playerName, points, points > 0);
  }

  private finishBiglieRound(): void {
    const mode = this.currentMode();
    if (!mode || mode.type !== 'BIGLIE') return;

    mode.stop();
    this.audioService.stopClock();
    this.audioService.stopSuspense();
    this.audioService.playPodium();
    this.isSpinning.set(false);

    const currentRound = this.round();
    if (currentRound) {
      this.round.set({ ...currentRound, status: GamePhase.REVEAL });
    }

    this.ws.broadcastStatus(this.currentGameId()!, { action: WsAction.ROUND_ENDED });
    this.roundManager.completeRound('BIGLIE');
    this.traceRound('round chiuso', { type: 'BIGLIE' });
    // Round chiuso: lo stato salvato non deve riaprire una gara già pagata.
    this.biglieResume.set(null);
    // Stesso respiro degli altri giochi: il podio suona, poi i risultati.
    setTimeout(() => {
      if (this.destroyRef.destroyed || this.currentMode() !== mode) return;
      this.checkLeaderboardDisplay();
    }, REVEAL_DELAY_MS);
  }

  /** PP-06: Biglie chiede il rinnovo a ogni fase della gara. */
  onBiglieMancheStart(): void {
    if (this.currentMode()?.type !== 'BIGLIE') return;
    this.openMancheOnServer('BIGLIE');
  }

  /** Round di serata (0-based) del Biglie aperto: decide le due piste del round. */
  biglieRoundIndex(): number {
    return this.tvRoundIndex() ?? 0;
  }

  /** Le Biglie salvano gare chiuse e classifica: un refresh non rigioca i punti. */
  onBiglieCheckpoint(state: any): void {
    if (this.currentMode()?.type !== 'BIGLIE') return;
    const roundIndex = this.tvRoundIndex();
    if (!state || roundIndex == null || this.closingRound) return;
    this.reliability.saveTvCheckpoint({
      mode: 'BIGLIE',
      revision: Date.now(),
      state,
      roundIndex,
    });
  }

  private onModeTimeout(modeToken?: object) {
    // La modalità precedente può chiudersi dopo il click della regia: il suo
    // timer non deve toccare il round nuovo (né avviarne l'auto-avanzamento).
    if (modeToken && modeToken !== this.activeModeToken) return;

    if (this.bonusActive()) {
      this.audioService.stopClock();
      this.finishBonus();
      return;
    }

    const mode = this.currentMode();
    if (!mode) {
      this.audioService.stopClock();
      return;
    }

    // NF-06: Indovina chi apre sempre il reveal (vincitore o NESSUNO), con
    // foto nitida e nome, e poi passa alla manche dopo o chiude il round.
    if (mode.type === 'IMAGE_BLUR') {
      this.audioService.stopClock();
      this.audioService.stopSuspense();
      this.audioService.playTimeUp();
      this.isSpinning.set(false);
      this.startImageBlurReveal(mode, modeToken);
      return;
    }

    this.cancelMancheAdvance();

    // L'Arena chiude da sola il round quando resta un solo giocatore:
    // evitiamo di completare il round due volte, ma il timer scaduto deve
    // comunque spegnere la suspense.
    if (mode.type === 'ARENA') {
      this.audioService.stopClock();
      this.audioService.stopSuspense();
      return;
    }

    this.audioService.stopClock();
    this.audioService.stopSuspense();
    this.audioService.playTimeUp();
    this.isSpinning.set(false);

    // Il reveal non è mai simultaneo alla scadenza: la TV mostra il battito
    // di suspense, poi arriva la soluzione.
    this.revealPending.set(true);
    setTimeout(() => {
      if (modeToken && modeToken !== this.activeModeToken) return;
      this.revealPending.set(false);

      const currentRound = this.round();
      if (currentRound) {
        this.round.set({ ...currentRound, status: GamePhase.REVEAL });
      }

      if (mode.type === 'WHEEL_OF_FORTUNE') {
        this.showTimeoutPopup();
      }

      this.audioService.playReveal();
      this.ws.broadcastStatus(this.currentGameId()!, { action: WsAction.ROUND_ENDED });
      this.roundManager.completeRound(mode.type);
      this.traceRound('round chiuso', { type: mode.type });
      this.checkLeaderboardDisplay();
    }, mode.type === 'WHEEL_OF_FORTUNE' ? WHEEL_REVEAL_MS : REVEAL_DELAY_MS);
  }

  /**
   * 🎤 Buzz giocatore
   */
  private onPlayerBuzz(playerName: string) {


    const mode = this.currentMode();
    if (!mode) return;


    // Prenotazione: vince solo il primo telefono che arriva; i buzz successivi
    // non devono sovrascrivere il nome mostrato su TV e admin.
    if (!mode.canBuzz()) return;

    this.audioService.playBell();

    mode.handleBuzz(playerName);

    // Anteprima per il presentatore: i punti dipendono dal tempo congelato
    // dal buzz, quindi il valore mostrato è quello che verrà applicato.
    const elapsedMs = (mode.timerDuration * 1000) - (this.timer() * 1000);
    // La prenotazione viaggia con il round e la manca a cui appartiene: senza,
    // quella della manche precedente arrivata in ritardo spegne il tasto che
    // la manca nuova ha appena riarmato (N-03).
    const display = mode.getDisplayData();
    const manche = Number(display?.manche ?? 0);
    this.ws.broadcastStatus(this.currentGameId()!, {
      action: WsAction.PLAYER_PRENOTATO,
      name: playerName,
      type: mode.type,
      round: this.roundManager.getCurrentRound(),
      ...(manche > 0 ? { manche } : {}),
      correctPoints: mode.pointsFor(true, elapsedMs),
      wrongPoints: mode.pointsFor(false, elapsedMs),
      solution: this.solutionForMode(mode),
      scoring: scoringRuleFor(mode.type),
    });
  }

  /**
   * ✅ Conferma corretto
   */
  confirmCorrect() {
    const mode = this.currentMode();
    if (!mode) return;

    const playerName = mode.getDisplayData().buzzedPlayer;
    if (!playerName) return;

    // NF-06: nel reveal di Indovina chi una seconda conferma non deve
    // riassegnare punti né riaprire il verdetto.
    if (mode.type === 'IMAGE_BLUR'
        && (mode.isRevealed?.() || this.round()?.status === GamePhase.REVEAL)) return;

    const elapsedMs = (mode.timerDuration * 1000) - (this.timer() * 1000);
    const realPoints = mode.pointsFor(true, elapsedMs);
    // La Ruota svela il proverbio: resta in scena il tempo di dirlo, prima
    // della manche dopo o del riepilogo del round.
    const revealMs = mode.type === 'WHEEL_OF_FORTUNE' ? WHEEL_REVEAL_MS
      : mode.type === 'IMAGE_BLUR' ? IMAGE_BLUR_REVEAL_MS
      : 3000;


    this.leaderboardService.addPoints(playerName, realPoints, true);


    this.ws.responses.update(res => res.map(r => r.playerName === playerName ? { ...r, points: realPoints } : r));

    mode.confirmCorrect(playerName);

    this.audioService.stopSuspense();
    // Il brano pulito parte subito: la conferma non deve più aspettare una
    // intro filtrata di quattro secondi.
    this.audioService.playCorrect();

    // NF-06: Indovina chi mostra il reveal con foto e nome per 8 s, senza
    // popup che coprono la foto; l'avanzamento o la chiusura arrivano dopo.
    if (mode.type === 'IMAGE_BLUR') {
      this.isSpinning.set(false);
      this.startImageBlurReveal(mode);
      return;
    }

    const currentRound = this.round();
    if (currentRound) {
      this.round.set({ ...currentRound, status: GamePhase.REVEAL });
    }

    this.isSpinning.set(false);

    this.resultType.set('correct');
    this.resultPoints.set(realPoints);
    this.resultPlayerName.set(playerName);
    this.showResultPopup.set(true);
    // Musica: il verdetto è piccolo e in un angolo, ma sparisce presto. Il
    // reveal e la copertina devono restare leggibili fino alla manche dopo.
    if (mode.type === 'MUSIC') {
      setTimeout(() => this.showResultPopup.set(false), 1600);
    }

    // Indovina chi: la prima e la seconda manche non chiudono il round. La
    // TV mostra il verdetto, poi apre la foto successiva e riarma i telefoni;
    // la classifica e la chiusura arrivano solo dopo la terza.
    if (mode.hasNextManche?.()) {
      // Musica: il reveal di 16 secondi, il fade, il respiro e l'avvio della
      // manche successiva appartengono alla modalità (NF-02). La TV non deve
      // programmare un secondo avanzamento: saltarebbe una manche e falserebbe
      // sfocatura e prenotazioni.
      if (mode.type === 'MUSIC') {
        this.musicConfirmedAdvance = true;
        return;
      }
      this.scheduleMancheAdvance(mode, revealMs, () => {
        this.showResultPopup.set(false);
        mode.nextManche?.();
        this.timer.set(mode.getTimerValue());
        const current = this.round();
        if (current) this.round.set({ ...current, status: GamePhase.PLAYING });
        this.audioService.playReveal();
        this.publishNextManche(mode);
      });
      return;
    }

    this.ws.broadcastStatus(this.currentGameId()!, {
      action: WsAction.ROUND_ENDED,
      winner: playerName,
      points: realPoints
    });

    setTimeout(() => {
      this.showResultPopup.set(false);
      // Musica: sotto la canzone pulita non parte il rullo del reveal, che
      // coprirebbe proprio i primi secondi del brano.
      if (mode.type !== 'MUSIC') this.audioService.playReveal();
    }, revealMs);


    this.roundManager.completeRound(mode.type);
    this.traceRound('round chiuso', { type: mode.type });

    // Stesso respiro degli altri giochi: il verdetto resta in scena, poi i
    // risultati. Musica, Quiz, Indovina chi e Ruota passano da qui. La Ruota
    // tiene la frase più a lungo, così il presentatore la dice.
    setTimeout(() => {
      if (this.destroyRef.destroyed || this.currentMode() !== mode) return;
      if (this.bonusActive() || this.bonusEntrance()) return;
      this.checkLeaderboardDisplay();
    }, mode.type === 'WHEEL_OF_FORTUNE' ? WHEEL_REVEAL_MS : REVEAL_DELAY_MS);
  }

  /** Annulla l'avanzamento automatico di manche ancora in volo. */
  private cancelMancheAdvance(): void {
    if (this.pendingMancheAdvance?.timer) clearTimeout(this.pendingMancheAdvance.timer);
    this.pendingMancheAdvance = undefined;
    if (this.mancheAdvanceTimer) {
      clearTimeout(this.mancheAdvanceTimer);
      this.mancheAdvanceTimer = undefined;
    }
  }

  /** NF-06: la pausa congela il tempo che resta prima della manche dopo. */
  private freezeMancheAdvance(): void {
    const pending = this.pendingMancheAdvance;
    if (!pending?.timer) return;
    clearTimeout(pending.timer);
    pending.timer = undefined;
    this.mancheAdvanceTimer = undefined;
    pending.remainingMs = Math.max(0, pending.deadline - Date.now());
  }

  /** NF-06: la ripresa riarma il tempo rimasto dell'avanzamento manche. */
  private resumeMancheAdvance(): void {
    const pending = this.pendingMancheAdvance;
    if (!pending || pending.timer) return;
    this.armMancheAdvance(pending, pending.remainingMs);
  }

  /** Manche corrente dichiarata dalla modalità (0 se non disponibile). */
  private currentMancheOf(mode: IGameMode): number {
    const value = Number((mode.getDisplayData?.() as any)?.manche ?? 0);
    return Number.isFinite(value) ? value : 0;
  }

  /**
   * Programma l'apertura della manche successiva con un solo timer.
   *
   * Il timer viene annullato se nel frattempo la modalità è già avanzata
   * (timer del reveal di Musica, scadenza, AVANTI o regia) o se il round è
   * cambiato: un vecchio timeout non deve mai saltare una manche.
   */
  private scheduleMancheAdvance(
    mode: IGameMode,
    delayMs: number,
    advance: () => void,
    modeToken?: object,
  ): void {
    this.cancelMancheAdvance();
    const pending = {
      mode,
      advance,
      modeToken,
      manche: this.currentMancheOf(mode),
      remainingMs: delayMs,
      deadline: 0,
    };
    this.pendingMancheAdvance = pending;
    this.armMancheAdvance(pending, delayMs);
  }

  private armMancheAdvance(
    pending: NonNullable<GameComponent['pendingMancheAdvance']>,
    delayMs: number,
  ): void {
    pending.deadline = Date.now() + delayMs;
    pending.timer = setTimeout(() => {
      pending.timer = undefined;
      this.mancheAdvanceTimer = undefined;
      if (this.pendingMancheAdvance === pending) this.pendingMancheAdvance = undefined;
      if (this.destroyRef.destroyed || this.currentMode() !== pending.mode) return;
      if (pending.modeToken && pending.modeToken !== this.activeModeToken) return;
      if (pending.manche > 0 && this.currentMancheOf(pending.mode) !== pending.manche) return;
      pending.advance();
    }, delayMs);
    this.mancheAdvanceTimer = pending.timer;
  }

  /**
   * NF-06: il reveal di Indovina chi, con o senza vincitore. La foto è già
   * nitida perché la base ha chiuso la manche; qui si annuncia l'esito ai
   * telefoni e si programma la manche dopo (o la chiusura del round).
   */
  private startImageBlurReveal(mode: IGameMode, modeToken?: object): void {
    if (mode.type !== 'IMAGE_BLUR') return;
    this.revealPending.set(false);
    this.showResultPopup.set(false);
    this.isSpinning.set(false);
    const currentRound = this.round();
    this.round.set({ ...(currentRound ?? ({} as GameRound)), status: GamePhase.REVEAL });
    this.broadcastImageBlurReveal(mode);

    if (mode.hasNextManche?.()) {
      this.scheduleMancheAdvance(mode, IMAGE_BLUR_REVEAL_MS, () => {
        mode.nextManche?.();
        this.timer.set(mode.getTimerValue());
        const current = this.round();
        if (current) this.round.set({ ...current, status: GamePhase.PLAYING });
        this.audioService.playReveal();
        this.publishNextManche(mode);
      }, modeToken);
      return;
    }

    const winner = String((mode.getDisplayData?.() as any)?.revealedBy ?? '').trim();
    this.scheduleMancheAdvance(mode, IMAGE_BLUR_REVEAL_MS, () => {
      this.ws.broadcastStatus(this.currentGameId()!, {
        action: WsAction.ROUND_ENDED,
        ...(winner ? { winner } : {}),
      });
      this.roundManager.completeRound(mode.type);
      this.traceRound('round chiuso', { type: mode.type });
      this.checkLeaderboardDisplay();
    }, modeToken);
  }

  /** Manda ai telefoni l'esito del reveal: soluzione solo a manche chiusa. */
  private broadcastImageBlurReveal(mode: IGameMode): void {
    const gameId = this.currentGameId();
    if (!gameId) return;
    const data = mode.getDisplayData?.() as any;
    const winner = String(data?.revealedBy ?? '').trim() || null;
    const answer = String(data?.correctAnswer ?? '').trim();
    const manche = Number(data?.manche) || 0;
    const mancheTotal = Number(data?.mancheTotal) || 0;
    this.ws.broadcastStatus(gameId, {
      action: WsAction.IMAGE_BLUR_REVEAL,
      type: mode.type,
      round: this.roundManager.getCurrentRound(),
      ...(manche > 0 ? { manche } : {}),
      ...(mancheTotal > 0 ? { mancheTotal } : {}),
      winner,
      revealedAnswer: answer,
    });
  }

  /**
   * Musica: la modalità apre da sola la manche dopo il reveal, il fade e il
   * respiro (NF-02). La TV riallinea round e regia quando arriva il nuovo
   * MUSIC_PHASE, senza chiamare un secondo `nextManche`.
   */
  private onMusicPhase(status: any): void {
    const mode = this.currentMode();
    if (!mode || mode.type !== 'MUSIC') return;
    const state = status?.state ?? {};
    const manche = Number(state.manche) || 0;
    if (!manche) return;
    const previous = this.musicAnnouncedManche;
    // Un MUSIC_PHASE vecchio, arrivato dopo la manche nuova, non riavvolge
    // lo stato né fa ripartire l'avanzamento.
    if (manche < previous) return;
    this.musicAnnouncedManche = manche;
    const phase = String(state.phase ?? '').toUpperCase();
    if (previous <= 0 || manche <= previous || phase !== 'LISTEN') return;

    const afterConfirm = this.musicConfirmedAdvance;
    this.musicConfirmedAdvance = false;
    this.cancelMancheAdvance();
    this.revealPending.set(false);
    this.showResultPopup.set(false);
    this.timer.set(mode.getTimerValue());
    const current = this.round();
    if (current) this.round.set({ ...current, status: GamePhase.PLAYING });
    if (afterConfirm) {
      this.audioService.playReveal();
      this.publishNextManche(mode);
    }
  }

  /**
   * Manche successiva dello stesso round: la TV mostra la nuova proposta e il telefono si riarma.
   * Il tipo è quello della modalità aperta, non IMAGE_BLUR: con il tipo fisso la
   * seconda manche della Ruota portava i telefoni sulla schermata di Indovina chi.
   */
  private publishNextManche(mode: IGameMode): void {
    const data = this.getSafeDisplayData();
    // PP-01: una manche nuova rinnova la sua scadenza sul server.
    void this.openMancheOnServer(mode.type);
    // Una manche nuova riapre il voto. Con il solo SHOW_QUESTION il telefono
    // restava sulla schermata d'attesa (VOTING non era mai riaperto) e la
    // regia perdeva i pulsanti di giudizio dopo la prima manche.
    this.ws.broadcastStatus(this.currentGameId()!, {
      action: WsAction.START_VOTING,
      type: mode.type,
      // La soluzione della manche aperta viaggia nel payload per la regia: il
      // backend la toglie dal messaggio che raggiunge i telefoni.
      payload: JSON.stringify({ ...data, correctAnswer: this.solutionForMode(mode) }),
      // Soluzione della manche aperta: viaggia verso la regia, il backend la
      // toglie dallo stato che raggiunge i telefoni.
      solution: this.solutionForMode(mode),
      round: this.roundManager.getCurrentRound(),
      roundTotal: this.roundManager.getTotalRounds(),
      ...(this.roundDeadlineAtMs > 0 ? { roundDeadlineAt: this.roundDeadlineAtMs } : {}),
      manche: data.manche,
      mancheTotal: data.mancheTotal,
      points: data.manchePoints,
      category: data.categoryLabel,
    });
  }

  /**
   * La canzone del reveal è finita: si può passare al round successivo. Se è
   * in corso una classifica, resta il presentatore a chiuderla.
   */
  musicPlaybackEnded(): void {
    if (this.currentMode()?.type !== 'MUSIC') return;
    if (this.isShowingLeaderboard()) return;
    this.adminNextRound();
  }

  /**
   * ❌ Conferma sbagliato
   */
  confirmWrong() {
    const mode = this.currentMode();
    if (!mode) return;

    const playerName = mode.getDisplayData().buzzedPlayer;
    if (!playerName) return;

    const elapsedMs = (mode.timerDuration * 1000) - (this.timer() * 1000);
    const realPoints = mode.pointsFor(false, elapsedMs);


    this.leaderboardService.addPoints(playerName, realPoints, false);


    this.ws.responses.update(res => res.map(r => r.playerName === playerName ? { ...r, points: realPoints } : r));

    mode.confirmWrong(playerName);


    this.audioService.playWrong();

    this.resultType.set('wrong');
    this.resultPoints.set(realPoints);
    this.resultPlayerName.set(playerName);
    this.showResultPopup.set(true);

    this.ws.broadcastStatus(this.currentGameId()!, {
      action: WsAction.BLOCKED_ERROR,
      blockedPlayer: playerName,
      points: realPoints
    });

    setTimeout(() => this.showResultPopup.set(false), 3000);
  }

  private showTimeoutPopup() {
    this.resultType.set('correct');
    this.resultPoints.set(0);
    this.resultPlayerName.set('Tempo Scaduto!');
    this.showResultPopup.set(true);

    setTimeout(() => this.showResultPopup.set(false), 5000);
  }

  /**
   * 📊 Controlla e mostra classifica
   */
  private checkLeaderboardDisplay() {
    // Un bonus già in scena ha la precedenza: un timeout del round vecchio
    // non deve aprire la classifica o avanzare sopra il bonus.
    if (this.bonusActive() || this.bonusEntrance()) return;
    // Il round è chiuso: il verdetto si calcola adesso, prima che parta il bonus.
    this.settleRoundWinner();
    this.audioService.stopAll();

    // N-11: prima di bonus, classifica e attesa il round si racconta. Il
    // riepilogo emette `onComplete` e solo allora la serata prosegue.
    if (this.openRoundRecap()) return;

    this.continueAfterRound();
  }

  /** Coda del round chiuso: bonus, classifica o attesa prima del gioco dopo. */
  private continueAfterRound(): void {
    // Test locale: dopo il gioco scelto la sala resta ferma. Niente bonus
    // programmati, classifiche d'atto o auto-avanzamento: la regia sceglie il
    // prossimo gioco dalla schermata TEST LOCALE. Il flag si azzera solo
    // quando parte un round/bonus normale: un ROUND_ENDED in ritardo del round
    // precedente non deve spegnere la soppressione di quello in prova.
    if (this.localTestMode) return;
    // Bonus sparso: se questo round è uno dei cinque slot della serata, il
    // bonus parte subito, senza aspettare la classifica di fine atto.
    if (this.startScheduledBonus()) return;

    const leaderboardType = this.roundManager.shouldShowLeaderboard();

    if (leaderboardType) {
      this.pendingLeaderboardType.set(leaderboardType);
      this.showPendingLeaderboard();
      return;
    }

    // Riepilogo mostrato: la serata riparte da sola come dopo un bonus, così
    // la regia non deve dare quaranta clic. AVANTI, pausa, classifica e demo
    // annullano il conto alla rovescia (vedi startAutoAdvance).
    if (!this.roundManager.isGameOver()) this.startAutoAdvance();
  }

  /**
   * Apre il riepilogo del round appena chiuso, se c'è qualcosa da raccontare.
   *
   * <p>Senza la fotografia dei totali il delta non è credibile: meglio saltare
   * il riepilogo (round ripreso da un refresh prima del salvataggio) che
   * mostrare il totale di serata come guadagno del round.</p>
   */
  private openRoundRecap(): boolean {
    const type = this.currentMode()?.type ?? '';
    if (!this.roundStartKnown) return false;

    const rows = recapRows(this.leaderboardService.getLeaderboard(), this.roundStartTotals);
    if (!shouldRecap(type, rows)) return false;

    this.roundRecapLabel.set(`ROUND ${this.roundManager.getCurrentRound()} · ${this.getModeName(type)}`);
    this.roundRecapRows.set(rows);
    this.roundRecapOpen.set(true);
    // Il riepilogo è anche sul telefono: ogni squadra vede i punti del round.
    const gameId = this.currentGameId();
    if (gameId != null) {
      this.ws.broadcastStatus(gameId, {
        action: WsAction.ROUND_RECAP,
        rows: rows.map((row) => ({ playerName: row.playerName, delta: row.delta })),
      });
    }
    return true;
  }

  /** Riepilogo finito: la serata riprende dalla coda del round. */
  onRoundRecapComplete(): void {
    if (!this.roundRecapOpen()) return;
    this.roundRecapOpen.set(false);
    this.roundRecapRows.set([]);
    const gameId = this.currentGameId();
    if (gameId != null) this.ws.broadcastStatus(gameId, { action: WsAction.ROUND_RECAP_END });
    this.continueAfterRound();
  }

  /** Chiude subito la classifica a schermo: la X in TV o un avanzamento admin. */
  closeLeaderboard(): void {
    // Chiusa la classifica non deve restare un conto alla rovescia che apre
    // il round dopo sotto la scena appena chiusa.
    const gameId = this.currentGameId();
    if (gameId != null) this.ws.broadcastStatus(gameId, { action: WsAction.LEADERBOARD_CLOSED });
    this.cancelAutoAdvance();
    this.showLeaderboardQuick.set(false);
    this.showLeaderboardDetailed.set(false);
    this.isShowingLeaderboard.set(false);
    this.pendingLeaderboardType.set(null);
    // Serata finita: il sottofondo torna al pub, non alla musica dell'ultimo gioco.
    this.audioService.setOwner(
      this.roundManager.isGameOver()
        ? 'lobby'
        : `round:${this.roundManager.getCurrentRound()}:${this.currentMode()?.type ?? 'IDLE'}`,
    );
    this.audioService.setGameBed(
      this.roundManager.isGameOver() ? null : this.currentMode()?.type ?? null,
    );
  }

  showPendingLeaderboard() {
    const type = this.pendingLeaderboardType();
    this.pendingLeaderboardType.set(null);
    if (!type) return;

    this.isShowingLeaderboard.set(true);
    // La classifica va anche sui telefoni: ognuno vede il proprio totale.
    const gameId = this.currentGameId();
    if (gameId != null) this.ws.broadcastStatus(gameId, { action: WsAction.LEADERBOARD_SHOWN });
    this.theme.applyFromRemote('editorial-acid');
    // Q-05: la flash suona la base dell'atto in corso; solo la finale ha il
    // loop della classifica. La dettagliata di fine atto fa lo stesso.
    this.audioService.setOwner('classifica');
    if (this.roundManager.isGameOver()) {
      this.audioService.setBedLoop('gioco-casino-finale');
    } else {
      this.audioService.setGameBed(null);
    }
    this.showLeaderboardQuick.set(type === 'QUICK');
    this.showLeaderboardDetailed.set(type === 'DETAILED');
    if (type === 'DETAILED') void this.loadLeaderboardHistory();
  }

  onLeaderboardComplete() {
    // Dopo la flash di ripresa il primo round del nuovo atto parte da solo.
    if (this.showLeaderboardQuick() && this.flashResumePending) {
      this.flashResumePending = false;
      this.showLeaderboardQuick.set(false);
      this.isShowingLeaderboard.set(false);
      this.adminNextRound();
      return;
    }
    // Fine atto: la dettagliata ha avuto i suoi 30 s, ora c'è la pausa.
    if (this.showLeaderboardDetailed()
      && this.roundManager.isActEnd()
      && !this.roundManager.isGameOver()) {
      this.startActPause();
      return;
    }
    // La classifica ha finito la sua uscita: si chiude sempre. Anche aperta a
    // mano o a serata finita non deve restare sopra il gioco dopo il film.
    if (this.showLeaderboardQuick() || this.showLeaderboardDetailed()) {
      const gameOver = this.roundManager.isGameOver();
      this.closeLeaderboard();
      if (gameOver) {
        this.gameOverNotice.set(true);
        return;
      }
    }
    if (this.phase() === 'IDLE') {
      this.audioService.startHeartbeat();
    }
  }

  /** Q-05: pausa d'atto, con timer opzionale configurato dalla regia. */
  private startActPause(): void {
    this.showLeaderboardDetailed.set(false);
    this.showLeaderboardQuick.set(false);
    this.isShowingLeaderboard.set(false);
    this.pendingLeaderboardType.set(null);
    this.actPause.set(true);
    this.isPaused.set(true);
    this.audioService.pauseBeds();
    this.actPauseLeft.set(this.actPauseSeconds());
    this.runActPauseTimer();
    this.ws.broadcastStatus(this.currentGameId()!, {
      action: WsAction.GAME_PAUSED,
      secondsLeft: this.actPauseLeft(),
    });
  }

  /** Imposta il timer della pausa prima che cominci (0 = nessun timer). */
  setActPauseSeconds(seconds: number): void {
    const safe = Math.max(0, Math.min(1800, Math.round(Number(seconds) || 0)));
    this.actPauseSeconds.set(safe);
    // In pausa il nuovo valore si vede subito, senza aspettare la prossima.
    if (this.actPause()) {
      this.actPauseLeft.set(safe);
      this.runActPauseTimer();
    }
  }

  private runActPauseTimer(): void {
    this.clearActPauseTimer();
    const seconds = this.actPauseSeconds();
    if (seconds <= 0) return;
    // PP-08: il conto legge la scadenza reale; se un tick tarda, al successivo
    // recupera i secondi passati invece di sottrarre uno solo.
    this.actPauseDeadlineAt = Date.now() + this.actPauseLeft() * 1000;
    this.actPauseTimer = setInterval(() => {
      const left = Math.max(0, Math.ceil((this.actPauseDeadlineAt - Date.now()) / 1000));
      this.actPauseLeft.set(left);
      if (left === 0) this.clearActPauseTimer();
    }, 1000);
  }

  /** Ripresa della regia: chiude la pausa, mostra la flash e poi riparte. */
  resumeAct(): void {
    if (!this.actPause()) return;
    this.clearActPauseTimer();
    this.actPause.set(false);
    this.isPaused.set(false);
    this.audioService.resumeBeds();
    this.ws.broadcastStatus(this.currentGameId()!, { action: WsAction.GAME_RESUMED });
    this.flashResumePending = true;
    this.showLeaderboardQuick.set(true);
    this.isShowingLeaderboard.set(true);
    this.audioService.setOwner('classifica');
    // La flash suona la base dell'atto appena aperto, non la fanfara.
    this.audioService.setGameBed(null);
  }

  private clearActPauseTimer(): void {
    if (this.actPauseTimer) clearInterval(this.actPauseTimer);
    this.actPauseTimer = undefined;
  }

  /**
   * Bonus del round appena chiuso: parte una volta sola per atto, anche dopo un
   * refresh. Il server sa se quel bonus è già stato chiuso e pagato.
   */
  private startScheduledBonus(): boolean {
    const bonus = this.roundManager.bonusAfterRound();
    if (!bonus || !this.canStartBonus()) return false;

    const act = this.roundManager.bonusActIndex();
    if (act < 0) return false;
    // Karaoke senza testi completi: si salta in automatico, senza fermare la
    // serata e senza arrivare in TV con «TESTO NON DISPONIBILE». Se lo stato non
    // è ancora arrivato (rete lenta) si lascia partire: meglio un bonus che un
    // round perso per un conteggio in ritardo.
    const karaoke = this.karaokeStatus();
    if (bonus === 'KARAOKE' && karaoke && !karaoke.ok) {
      this.markBonusAct('KARAOKE', 'CLOSED');
      this.rememberClosedBonus(this.currentGameId(), act, 'KARAOKE');
      this.lastBonusAction.set(`KARAOKE saltato: ${karaoke.pronte}/${karaoke.minimo} testi pronti`);
      console.warn('[BONUS] Karaoke saltato: testi incompleti', karaoke);
      return false;
    }
    // Anche la Caccia senza tavoli si salta in automatico, senza round perso.
    if (bonus === 'CACCIA' && !this.bonusPlayers().length) {
      this.markBonusAct('CACCIA', 'CLOSED');
      this.rememberClosedBonus(this.currentGameId(), act, 'CACCIA');
      this.lastBonusAction.set('CACCIA saltata: nessun tavolo collegato');
      console.warn('[BONUS] Caccia saltata: nessun tavolo collegato');
      return false;
    }
    if (this.isBonusClosed(this.currentGameId(), act, bonus)) return false;
    // Un bonus già segnato sul server (avviato in questa schermata o prima di
    // un refresh) non riparte da capo: la ripresa la gestisce `offerBonusRecovery`.
    if (this.serverBonus?.act === act && this.serverBonus?.type === bonus) return false;

    this.cacciaRecoveryPending = false;
    void this.startBonus(bonus);
    return true;
  }

  private canRewindRound(): boolean {
    if (this.openingRound || this.closingRound || this.isSpinning()) return false;
    if (this.bonusActive() || this.bonusEntrance()) return false;
    return this.roundManager.getCurrentRound() > 0;
  }

  /**
   * RIGIOCA ROUND: riapre lo stesso round della scaletta dall'inizio e
   * riporta la classifica a prima del round.
   */
  async replayCurrentRound(): Promise<void> {
    if (!this.canRewindRound()) return;
    const gameId = this.currentGameId();
    const roundIndex = this.openRoundIndex();
    if (!gameId || roundIndex == null) return;
    if (!this.roundManager.reopenCurrentRound()) return;
    this.cancelAutoAdvance();
    this.rollbackRoundPoints(roundIndex);
    this.replayingRound = true;
    try {
      await this.startNewRound();
    } finally {
      this.replayingRound = false;
    }
  }

  /**
   * ROUND INDIETRO: torna al round precedente e lo rigioca, azzerando i punti
   * dal round bersaglio in poi.
   */
  async goBackOneRound(): Promise<void> {
    if (!this.canRewindRound()) return;
    if (this.roundManager.getCurrentRound() < 2) return;
    const gameId = this.currentGameId();
    if (!gameId) return;
    const targetIndex = this.roundManager.getCurrentRound() - 2;
    if (!this.roundManager.stepBackRound()) return;
    this.cancelAutoAdvance();
    this.rollbackRoundPoints(targetIndex);
    this.replayingRound = true;
    try {
      await this.startNewRound();
    } finally {
      this.replayingRound = false;
    }
  }

  /**
   * Riporta la classifica a prima del round indicato: usa la fotografia
   * salvata all'apertura, oppure sottrae i punti registrati nello storico.
   */
  private rollbackRoundPoints(roundIndex: number): void {
    const gameId = this.currentGameId();
    const snapshot = this.roundStartSnapshotFor(gameId, roundIndex);
    if (snapshot) {
      this.leaderboardService.replaceAll(snapshot);
    } else {
      const subtract = new Map<string, number>();
      for (const [name, points] of this.roundPoints) {
        subtract.set(name, (subtract.get(name) ?? 0) + points);
      }
      for (const [index, round] of this.roundHistoryCache) {
        if (index < roundIndex) continue;
        for (const row of round.entries ?? []) {
          const name = String(row?.playerName ?? '').trim();
          if (!name) continue;
          subtract.set(name, (subtract.get(name) ?? 0) + (Number(row?.points) || 0));
        }
      }
      for (const [name, points] of subtract) {
        if (points) this.leaderboardService.addPoints(name, -points, false, false);
      }
    }
    this.leaderboardService.persist();
    this.roundPoints.clear();
    this.roundScoring = false;
    this.roundStartKnown = false;
    this.roundStartEntries = null;
    this.clearPersistedRoundPoints();
    this.reopenClosedBonusesFromRound(gameId, roundIndex);
    this.removeRoundStartSnapshotsFrom(gameId, roundIndex);
    for (const index of [...this.roundHistoryCache.keys()]) {
      if (index >= roundIndex) this.roundHistoryCache.delete(index);
    }
    this.leaderboardHistory.update((history) => history
      ? { ...history, rounds: (history.rounds ?? []).filter((round) => Number(round.roundIndex) < roundIndex) }
      : history);
  }

  /**
   * Riavvolge un round: i bonus degli atti riavvolti tornano disponibili, così
   * punti e chiusure si possono rigiocare. Il segno del server viene azzerato
   * dal backend quando rigioca il round; qui si allinea la memoria locale.
   */
  private reopenClosedBonusesFromRound(gameId: number | null, roundIndex: number): void {
    if (!gameId) return;
    const acts = new Set(this.roundManager.bonusActsToReopen(roundIndex));
    if (!acts.size) return;
    const keys = this.closedBonusKeysOf(gameId);
    let changed = false;
    for (const key of [...keys]) {
      const act = Number(key.split(':')[0]);
      if (acts.has(act)) {
        keys.delete(key);
        changed = true;
      }
    }
    if (changed) {
      try {
        if (keys.size > 0) {
          localStorage.setItem(`bonusClosed:${gameId}`, JSON.stringify([...keys]));
        } else {
          localStorage.removeItem(`bonusClosed:${gameId}`);
        }
      } catch {
        // Storage negato: la riapertura vale comunque per questa schermata.
      }
    }
    if (this.serverBonus && acts.has(this.serverBonus.act)) {
      this.serverBonus = null;
      this.pendingBonusScores = null;
    }
  }

  private closingRound = false;
  /** La TV sta già uscendo per aprire il round dopo: non è un reset. */
  private openingRound = false;
  /**
   * Attesa massima per la chiusura del round sul server. Oltre questo tempo la
   * regia torna libera: il pulsante AVANTI non può restare morto se la risposta
   * non arriva (visto in prova: sala ferma senza nessun avviso).
   */
  private static readonly CLOSE_ROUND_TIMEOUT_MS = 8000;
  private closingRoundTimer?: ReturnType<typeof setTimeout>;
  /** Tentativo in corso: una risposta in ritardo non ne apre un altro. */
  private closingRoundAttempt = 0;
  private activeClosingRoundAttempt = 0;

  adminNextRound(forcedType?: GameModeType): void {
    // Una demo della prima apparizione sta aspettando di aprire il round:
    // AVANTI la chiude e lascia partire quel round, senza saltarlo.
    if (this.pendingRoundOpen) {
      this.closeDemo();
      return;
    }
    // Mentre il round sta aprendo il rullo non è ancora arrivato al via:
    // chiudere qui lascerebbe la TV con `isSpinning` acceso e timer zero.
    // Lo stesso vale per l'apertura in corso: un tocco in più non apre un
    // secondo round (vinceva l'ultimo caricamento arrivato).
    if (this.closingRound || this.isSpinning() || (this.openingRound && !forcedType)) return;
    this.cancelAutoAdvance();

    if (forcedType) {
      // Test locale: il tipo scelto è già la destinazione, quindi il riepilogo
      // non deve fermare la sala e il bonus in scena va chiuso subito.
      this.localTestMode = true;
      if (this.roundRecapOpen()) {
        this.roundRecapOpen.set(false);
        this.roundRecapRows.set([]);
      }
      if (this.bonusActive() || this.bonusEntrance()) this.finishBonus();
    } else if (this.roundRecapOpen()) {
      // Riepilogo in scena: AVANTI lo chiude e passa dalla coda del round
      // (bonus, classifica d'atto, attesa), non direttamente al gioco dopo.
      // Saltare a startNewRound perderebbe il bonus programmato per questo giro.
      this.onRoundRecapComplete();
      return;
    }

    const gameId = this.currentGameId();
    const mode = this.currentMode();
    const advance = () => {
      // Anche quando il round si salta senza classifica il verdetto si chiude
      // qui: altrimenti i punti del bonus successivo entrerebbero nel conteggio.
      this.settleRoundWinner();
      this.showLeaderboardQuick.set(false);
      this.showLeaderboardDetailed.set(false);
      this.isShowingLeaderboard.set(false);
      this.pendingLeaderboardType.set(null);
      this.stopDemo();
      // AVANTI su un round ancora aperto: il round va chiuso in scaletta e il
      // bonus programmato per il suo atto deve partire, non essere saltato.
      if (!forcedType && !this.localTestMode && mode) {
        if (!this.roundManager.isCurrentRoundCompleted()) {
          this.roundManager.completeRound(mode.type);
          this.traceRound('round chiuso', { type: mode.type });
        }
        if (this.startScheduledBonus()) return;
      }
      void this.startNewRound(forcedType);
    };
    // AVANTI durante un round ancora aperto: prima si chiude il round sul
    // server, poi si apre il successivo. Senza questa chiusura il backend
    // restava sul gioco saltato e il round dopo partiva con un indice sfasato.
    const roundStillOpen = !!gameId && !!mode && !mode.isRevealed() && !this.closingRound;
    if (!roundStillOpen) {
      advance();
      return;
    }

    const attempt = ++this.closingRoundAttempt;
    this.activeClosingRoundAttempt = attempt;
    this.closingRound = true;
    this.closingRoundTimer = setTimeout(() => {
      if (this.activeClosingRoundAttempt !== attempt) return;
      this.releaseClosingRound();
      // Niente alert: un dialogo modale blocca la TV proprio quando la regia
      // deve poter riprovare.
      console.warn('❌ Chiusura del round non confermata: il server non ha risposto. AVANTI è di nuovo attivo.');
    }, GameComponent.CLOSE_ROUND_TIMEOUT_MS);

    this.gameService.closeRound(gameId, 'skipped').subscribe({
      next: () => {
        // Risposta dopo il tempo massimo: la regia ha già ripreso in mano il
        // pulsante, questo tentativo non deve aprire un secondo round.
        if (this.activeClosingRoundAttempt !== attempt) return;
        this.releaseClosingRound();
        advance();
      },
      error: () => {
        if (this.activeClosingRoundAttempt !== attempt) return;
        this.releaseClosingRound();
        console.warn('❌ Chiusura del round non confermata: verifica lo stato del server prima di riprovare AVANTI.');
      },
    });
  }

  private releaseClosingRound(): void {
    this.activeClosingRoundAttempt = 0;
    this.closingRound = false;
    if (this.closingRoundTimer) {
      clearTimeout(this.closingRoundTimer);
      this.closingRoundTimer = undefined;
    }
  }

  /**
   * L'admin può perdere la socket mentre il round è già aperto. Quando torna
   * online chiede lo stato alla TV: questo evento è per lui solo, così i
   * telefoni non vengono rimessi in attesa e non perdono la prenotazione.
   */
  private sendAdminState(): void {
    const mode = this.currentMode();
    const gameId = this.currentGameId();
    if (!mode || !gameId || !this.showQuestion()) return;

    const payload = JSON.stringify(this.getSafeDisplayData());
    const raw = this.currentRoundPayload();
    const rawPayload = typeof raw === 'string' ? raw : JSON.stringify(raw ?? this.getSafeDisplayData());
    const display = mode.getDisplayData();
    const player = display?.buzzedPlayer ?? null;
    const elapsedMs = (mode.timerDuration * 1000) - (this.timer() * 1000);

    this.ws.broadcastStatus(gameId, {
      action: WsAction.ADMIN_STATE,
      type: mode.type,
      payload,
      rawPayload,
      buzzedPlayer: player,
      correctPoints: player ? mode.pointsFor(true, elapsedMs) : null,
      wrongPoints: player ? mode.pointsFor(false, elapsedMs) : null,
      solution: this.solutionForMode(mode),
      scoring: scoringRuleFor(mode.type),
      paused: this.isPaused(),
    });
  }

  adminShowLeaderboard(): void {
    this.cancelAutoAdvance();
    this.stopDemo();
    this.audioService.stopSuspense();
    if (this.isSpinning()) return;

    const type = this.pendingLeaderboardType()
      ?? this.roundManager.shouldShowLeaderboard()
      ?? 'QUICK';

    this.pendingLeaderboardType.set(null);
    this.isShowingLeaderboard.set(true);
    // Anche la classifica forzata dalla regia ha il suo loop; a serata finita
    // è quello del finale.
    this.audioService.setOwner('classifica');
    this.audioService.setBedLoop(this.roundManager.isGameOver() ? 'gioco-casino-finale' : 'classifica');

    if (type === 'DETAILED') {
      this.showLeaderboardQuick.set(false);
      this.theme.applyFromRemote('editorial-acid');
      this.showLeaderboardDetailed.set(true);
    } else {
      this.showLeaderboardDetailed.set(false);
      this.theme.applyFromRemote('editorial-acid');
      this.showLeaderboardQuick.set(true);
    }
    if (type === 'DETAILED') void this.loadLeaderboardHistory();
  }

  /**
   * ESC in regia. Sul riepilogo del round ferma la sala e la fa riprendere
   * dallo stesso punto; fuori dal riepilogo resta il «salta attesa» di F-12.
   */
  onEscapeKey(): void {
    if (this.roundRecapOpen()) {
      this.togglePause();
      return;
    }
    this.skipAutoAdvance();
  }

  /**
   * Ripresa esplicita da regia o TEST LOCALE: scioglie anche una pausa rimasta
   * sul server da un round vecchio, quando la TV non ha più una modalità da
   * riprendere. Il toggle normale resta com'è: fuori da un round non tocca il
   * server.
   */
  private forceResumeGame(republish = true): void {
    const gameId = this.currentGameId();
    const wasPaused = this.isPaused();
    const mode = this.roundRecapOpen() ? null : this.currentMode();
    this.stage.setPaused(false);
    if (wasPaused && mode) {
      mode.resume();
      this.resumeMancheAdvance();
      if (this.roundClockApplies(mode)) this.audioService.startClock(this.timer());
      this.resumeRoundSuspense();
    }
    if (wasPaused) this.audioService.resumeBeds();
    this.isPaused.set(false);
    if (!gameId) return;
    // Anche senza modalità: la pausa vive sul server e i telefoni restano
    // fermi finché non arriva GAME_RESUMED.
    this.syncPauseToServer(false);
    this.ws.broadcastStatus(gameId, { action: WsAction.GAME_RESUMED });
    if (republish) this.republishLiveState();
  }

  togglePause() {
    // F-12: la pausa ferma il conto alla rovescia, non lo cancella; alla
    // ripresa riparte da dove era (l'intervallo salta i tick in pausa).
    // Sul riepilogo il round è già chiuso: modalità e server non si toccano,
    // altrimenti la ripresa farebbe ripartire il timer di un round finito.
    // Si fermano la scena e il suo clock, che riprende dai tempi rimasti.
    const recapOnly = this.roundRecapOpen();
    const mode = recapOnly ? null : this.currentMode();

    if (this.isPaused()) {
      // La ripresa vale anche senza round né bonus: se il bonus si chiude
      // mentre la sala è ferma, l'overlay non deve restare appeso.
      this.stage.setPaused(false);
      if (mode) {
        this.syncPauseToServer(false);
        mode.resume();
        this.resumeMancheAdvance();
      }
      this.isPaused.set(false);
      if (!mode && this.bonusActive() && this.bonusType() === 'CACCIA') this.saveBonusPaused(false);
      // Il clock era stato fermato alla pausa: si riapre solo se il round ha
      // ancora un conto alla rovescia da suonare, e il sottofondo riparte.
      if (mode) {
        // Solo se il round ha ancora un conto alla rovescia: dopo la scadenza
        // nessun `onTimerEnd` arriverebbe più a fermare questo tic.
        if (this.roundClockApplies(mode)) this.audioService.startClock(this.timer());
        this.resumeRoundSuspense();
      }
      this.audioService.resumeBeds();
      this.ws.broadcastStatus(this.currentGameId()!, { action: WsAction.GAME_RESUMED });
      // A sala ferma i telefoni non ricevono tick: lo stato va ripetuto subito
      // dopo il via, così chi si era ricollegato ritrova il gioco.
      this.republishLiveState();
    } else {
      // Anche un bonus è un momento della serata: la pausa vale pure lì, dove
      // non esiste una modalità di round da fermare sul server. E vale sul
      // riepilogo, dove il round è chiuso ma la scena sta ancora andando.
      if (!mode && !this.bonusActive() && !recapOnly) return;
      // Pausa vera anche per l'audio: niente tick, battito né sottofondo
      // mentre la sala aspetta, altrimenti la musica va avanti a gioco fermo.
      this.audioService.stopClock();
      this.audioService.stopSuspense();
      this.audioService.pauseBeds();
      // Il nastro della regia si ferma: la fase raggiunta non si perde.
      this.stage.setPaused(true);
      if (mode) {
        this.syncPauseToServer(true);
        mode.pause();
        this.freezeMancheAdvance();
      }
      this.isPaused.set(true);
      // La Caccia non ha un checkpoint proprio: la pausa resta nella sessione
      // bonus sul server, così un refresh non fa ripartire il tempo.
      if (!mode && this.bonusActive() && this.bonusType() === 'CACCIA') this.saveBonusPaused(true);
      // La fotografia si salva qui, non a ogni tick: se la TV si riavvia in
      // pausa, il telefono che rientra deve ritrovare il gioco da questo stato.
      this.ws.persistLastStates();
      this.ws.broadcastStatus(this.currentGameId()!, {
        action: WsAction.GAME_PAUSED,
        secondsLeft: this.timer(),
      });
    }
  }

  /** Aggiorna solo la pausa della sessione bonus sul server (per la Caccia). */
  private saveBonusPaused(paused: boolean): void {
    const type = this.bonusType();
    if (!type) return;
    const roundAct = this.roundManager.bonusActIndex();
    const act = roundAct >= 0 ? roundAct : (this.serverBonus?.act ?? -1);
    if (act < 0) return;
    this.reliability.saveBonusSession({ act, type, status: 'STARTED', paused });
  }

  /** Bonus: parte dalla TV dopo il round dello slot (o su comando admin) e non consuma un round. */
  /** Un bonus può partire solo se non ce n'è già uno in scena. */
  private canStartBonus(): boolean {
    return !this.bonusEntrance() && !this.bonusActive() && !this.isSpinning();
  }

  async startBonus(type: BonusType, resume: any = null, test = false): Promise<void> {
    if (!BONUS_TYPES.includes(type) || !this.canStartBonus()) {
      // R-01: se il pulsante di regia sembra non fare nulla, il log dice subito
      // quale guardia ha fermato il bonus.
      const reason = !BONUS_TYPES.includes(type)
        ? `tipo non valido: ${type}`
        : this.bonusEntrance()
          ? `ingresso già aperto: ${this.bonusEntrance()}`
          : this.bonusActive()
            ? `bonus già attivo: ${this.bonusType()}`
            : 'rullo categorie in corso';
      this.bonusGuardReason.set(reason);
      this.lastBonusAction.set(`START ${type} bloccato: ${reason}`);
      console.warn('[BONUS] startBonus bloccato', {
        type,
        motivo: reason,
        tipoValido: BONUS_TYPES.includes(type),
        ingressoAperto: !!this.bonusEntrance(),
        bonusAttivo: this.bonusActive(),
        rulloInCorso: this.isSpinning(),
      });
      return;
    }
    this.bonusGuardReason.set('libero');
    this.localTestMode = test;
    this.lastBonusAction.set(`START ${type}`);
    console.info('[BONUS] startBonus', { type, gameId: this.currentGameId() });
    // Il dorso si scarica durante l'ingresso; le facce arrivano con la mano
    // vera, così il bonus non trascina 41 SVG prima della prima carta.
    if (type === 'SETTE_E_MEZZO') preloadSetteCards();
    this.bonusResume.set(resume);
    // Il bonus dell'atto resta sul server: un refresh non lo salta.
    this.markBonusAct(type, 'STARTED');

    // Il bonus è il nuovo proprietario dei loop: il round uscente tace subito.
    this.audioService.setOwner(`bonus:${type}`);

    // Un bonus è fuori dal round: chiude il conteggio se era ancora aperto.
    this.settleRoundWinner();

    // Ingresso a sorpresa: lo sceglie il seme della partita, una volta sola.
    // Dopo un refresh la scena non si rigioca: il bonus continua da dove era.
    const entrance = this.entranceFor(type);
    if (this.wasEntrancePlayed(type)) {
      void this.beginBonus(type);
      return;
    }
    this.markEntrancePlayed(type, entrance.id);

    this.bonusEntrance.set(type);
    this.bonusEntranceEntry.set(entrance);
    this.audioService.setGameBed(type);
    this.audioService.play(entrance.sound as AudioEventId, entrance.variant ?? 0);
    this.ws.broadcastStatus(this.currentGameId(), {
      action: WsAction.BONUS_STARTED,
      type,
      entrance: entrance.id,
    });
    this.bonusEntranceTimer = setTimeout(() => {
      this.bonusEntrance.set(null);
      this.bonusEntranceTimer = undefined;
      void this.beginBonus(type);
    }, resume ? 600 : 2600);
  }

  /**
   * L'ingresso della partita per questo bonus. Il seme arriva dal server ed è
   * stabile: stesso bonus, stessa sorpresa, anche dopo un refresh. Se il server
   * non risponde si ripiega sull'id della partita, mai su un sorteggio locale.
   */
  private entranceFor(type: BonusType): BonusEntranceEntry {
    const gameId = this.currentGameId() ?? 0;
    const cached = this.bonusSeedByGame.get(gameId);
    if (cached !== undefined) return bonusEntranceFor(type, cached);

    // Seme non ancora arrivato: si usa l'id della partita, stabile e uguale
    // per ogni TV, e lo si chiede adesso. Il valore del server, quando arriva,
    // prende il posto del ripiego per i bonus successivi.
    const fallback = gameId || 1;
    this.bonusSeedByGame.set(gameId, fallback);
    void this.prefetchBonusSeed(gameId);
    return bonusEntranceFor(type, fallback);
  }

  private async prefetchBonusSeed(gameId: number): Promise<void> {
    const fromServer = await this.reliability.bonusEntranceSeed(gameId);
    if (fromServer) this.bonusSeedByGame.set(gameId, fromServer);
  }

  private entranceMarkKey(type: BonusType): string {
    return `bonusEntrance:${this.currentGameId() ?? 0}:${type}`;
  }

  /** Visto in questa scheda: al refresh l'ingresso non si ripete. */
  private wasEntrancePlayed(type: BonusType): boolean {
    try {
      return !!sessionStorage.getItem(this.entranceMarkKey(type));
    } catch {
      return false;
    }
  }

  private markEntrancePlayed(type: BonusType, entranceId: string): void {
    try {
      sessionStorage.setItem(this.entranceMarkKey(type), entranceId);
    } catch {
      // Storage negato: si accetta il rischio di rivedere la scena.
    }
  }

  private async beginBonus(type: BonusType): Promise<void> {
    if (this.isSpinning() || this.bonusActive()) return;
    // Un bonus può partire subito dopo un reset, quando la classifica è
    // vuota: allinea i tavoli ai telefoni presenti prima di disegnare il bonus.
    const bonusGameId = this.currentGameId();
    if (bonusGameId) {
      try {
        const diagnostics = await this.reliability.diagnostics(bonusGameId);
        const rows = Array.isArray(diagnostics?.presence) ? diagnostics.presence : [];
        this.presencePlayers.set(rows
          .filter((device: any) => device?.playerName
            && (device.role === 'REMOTE' || device.role === 'TV'))
          .map((device: any) => String(device.playerName).trim())
          .filter((playerName: string) => playerName.length > 0));
        this.assignTeamThemes(this.presencePlayers());
      } catch {
        // Senza diagnostica restano i nomi della classifica.
      }
    }

    this.cancelAutoAdvance();
    this.showLeaderboardQuick.set(false);
    this.showLeaderboardDetailed.set(false);
    this.isShowingLeaderboard.set(false);
    this.pendingLeaderboardType.set(null);
    // La pausa letta dal checkpoint deve sopravvivere al reset del bonus.
    const paused = this.isPaused();
    this.reset();
    if (paused) {
      this.isPaused.set(true);
      this.audioService.pauseBeds();
    }

    this.bonusActive.set(true);
    this.bonusType.set(type);
    this.bonusAwarded = false;
    this.bonusScoresMap.clear();
    const seeded = this.pendingBonusScores;
    this.pendingBonusScores = null;
    if (seeded) {
      for (const row of seeded) this.bonusScoresMap.set(row.playerName, row.score);
    }
    this.bonusResult.set([]);
    this.bonusShowResult.set(false);

    if (!this.currentGameId()) {
      const game = await firstValueFrom(this.gameService.createGame());
      this.currentGameId.set(game.id);
      this.ws.subscribeToGame(game.id);
    }

    // Il Karaoke ha una schermata TV dedicata che parla ai telefoni tramite
    // KARAOKE_STATE. Il microfono lo prenota il primo tavolo che tocca.
    if (type === 'KARAOKE') {
      const publicPayload = JSON.stringify({ type: 'BONUS_KARAOKE', question: BONUS_LABELS[type] });
      this.ws.broadcastStatus(this.currentGameId(), {
        action: WsAction.SHOW_QUESTION,
        type: 'BONUS_KARAOKE',
        payload: publicPayload,
        rawPayload: publicPayload,
      });
      return;
    }

    // Il Cavallo ha una schermata TV dedicata che parla direttamente con i
    // telefoni tramite CAVALLO_STATE, come il Casino.
    if (type === 'CAVALLO') {
      console.info('[BONUS] schermata Cavallo in onda', { gameId: this.currentGameId() });
      const publicPayload = JSON.stringify({ type: 'BONUS_CAVALLO', question: BONUS_LABELS[type] });
      this.ws.broadcastStatus(this.currentGameId(), {
        action: WsAction.SHOW_QUESTION,
        type: 'BONUS_CAVALLO',
        payload: publicPayload,
        rawPayload: publicPayload,
      });
      return;
    }

    // Il bonus Sette e Mezzo riusa il tavolo della TV e lo stato SETTE_MEZZO_STATE:
    // un solo turno per tavolo, dal fondo della classifica.
    if (type === 'SETTE_E_MEZZO') {
      const publicPayload = JSON.stringify({ type: 'SETTE_E_MEZZO', question: BONUS_LABELS[type] });
      this.ws.broadcastStatus(this.currentGameId(), {
        action: WsAction.SHOW_QUESTION,
        type: 'SETTE_E_MEZZO',
        payload: publicPayload,
        rawPayload: publicPayload,
      });
      return;
    }

    // La Caccia è la sua mappa, dentro lo stage: il server tiene fase, tempo e
    // punti, la TV ospita il canvas e chiude il bonus alla FINE.
    if (type === 'CACCIA') {
      await this.startCacciaBonus();
      return;
    }

    // Casino 7 manche: una sola ruota, il telefono riceve sempre BONUS_CASINO
    // e sceglie dalla griglia della manche.
    if (CASINO_BONUS_TYPES.includes(type)) {
      const publicPayload = JSON.stringify({ type: 'BONUS_CASINO', question: BONUS_LABELS[type] });
      this.ws.broadcastStatus(this.currentGameId(), {
        action: WsAction.SHOW_QUESTION,
        type: 'BONUS_CASINO',
        payload: publicPayload,
        rawPayload: publicPayload,
      });
    }
  }

  /**
   * Caccia all'atto 3: si avvia sul server con i tavoli della serata e la
   * mappa predefinita. Dopo un refresh la caccia è già in scena: si riattacca
   * allo stato esistente invece di ripartire da zero. Vale anche quando il
   * server è già in FINE: la scena mostra la classifica finale e paga i punti
   * una sola volta, senza rigiocare la caccia.
   */
  private async startCacciaBonus(): Promise<void> {
    this.cacciaStopped = false;
    const resuming = this.cacciaRecoveryPending;
    this.cacciaRecoveryPending = false;
    const gameId = this.currentGameId();
    if (!gameId) return;
    const teams = this.bonusPlayers();
    const teamKeys = new Set(teams.map((name) => this.normalizeTeamName(name)));
    // Prima lo stato del server: una caccia già in corso o già finita si
    // riattacca alla sua scena, anche se i tavoli locali non sono ancora
    // arrivati dopo il refresh. Uno stato di una serata o di altre squadre
    // non vale: quello è un residuo da ignorare, non una caccia da riaprire.
    try {
      const state: any = await firstValueFrom(this.cacciaApi.state(gameId));
      const players = Array.isArray(state?.players) ? state.players : [];
      const found = Array.isArray(state?.found) ? state.found : [];
      const belongsToTeams = teamKeys.size === 0 || players.length === 0
        || players.some((row: any) => teamKeys.has(this.normalizeTeamName(row?.name ?? row?.playerName)));
      if (state?.phase && (players.length > 0 || found.length > 0) && belongsToTeams) {
        const finished = state.phase === 'FINE';
        if (finished && !resuming) {
          // Nuovo avvio dopo una caccia conclusa: lo stato FINE sul server
          // riattaccherebbe solo la classifica vecchia. Si azzera e si riparte.
          try {
            await firstValueFrom(this.cacciaApi.reset(gameId));
          } catch {
            // Reset non confermato: il flusso normale prova comunque a partire.
          }
        } else {
          this.cacciaRunning = !finished;
          this.cacciaStopped = finished;
          return;
        }
      }
    } catch {
      // Nessuna caccia avviata per questa partita: si parte adesso.
    }
    // Senza tavoli la mappa non ha squadre: il bonus si salta come il Karaoke
    // senza testi, invece di andare in scena con zero omini.
    if (!teams.length) {
      this.skipCacciaBonus('CACCIA saltata: nessun tavolo collegato');
      return;
    }
    // La mappa è quella scelta in regia, non uno slug fisso nel codice.
    const mapSlug = await this.cacciaMapSlug();
    if (!mapSlug) {
      this.skipCacciaBonus('CACCIA saltata: nessuna mappa generata');
      return;
    }
    this.cacciaRunning = true;
    this.cacciaApi.start(gameId, {
      mapSlug,
      theme: CACCIA_TEMA_DEFAULT,
      durationSeconds: CACCIA_GAME_SECONDS,
      assignPoints: true,
      capPoints: 0,
      players: teams,
    }).subscribe({
      next: () => {
        // I tavoli sono già registrati: l'intro è breve e la mappa parte.
        this.cacciaApi.begin(gameId).subscribe({ next: () => undefined, error: () => undefined });
      },
      error: (error: unknown) => {
        this.cacciaRunning = false;
        console.warn('[BONUS] Caccia non avviata', error);
        this.finishBonus();
      },
    });
  }

  /**
   * La mappa della regia; se non ne ha scelta una si usa la prima generata,
   * mai uno slug fissato nel codice. Senza mappe disponibili il bonus si salta.
   */
  private async cacciaMapSlug(): Promise<string> {
    // La mappa è quella salvata sul server dalla regia: vale anche se la TV
    // è un altro dispositivo. La copia locale serve solo se il server tace.
    const chosen = await firstValueFrom(this.cacciaRegia.load());
    if (chosen) return chosen;
    try {
      const index = await loadCacciaIndex(CACCIA_BASE);
      return index.maps[0]?.id ?? '';
    } catch {
      return '';
    }
  }

  /** Come il Karaoke senza testi: la serata riparte senza mettere il bonus. */
  private skipCacciaBonus(reason: string): void {
    const act = this.roundManager.bonusActIndex();
    this.markBonusAct('CACCIA', 'CLOSED');
    if (act >= 0) this.rememberClosedBonus(this.currentGameId(), act, 'CACCIA');
    this.lastBonusAction.set(reason);
    this.cacciaStopped = true;
    this.cacciaRunning = false;
    console.warn('[BONUS]', reason);
    this.finishBonus();
  }

  /** Punti della mappa: entrano in classifica una volta sola, alla chiusura. */
  onCacciaPoints(rows: Array<{ playerName: string; score: number }>): void {
    for (const row of rows) {
      const name = String(row?.playerName ?? '').trim();
      if (!name) continue;
      this.bonusScoresMap.set(name, Number(row.score) || 0);
    }
  }

  /** FINE della caccia: il bonus si chiude come un qualsiasi altro bonus. */
  onCacciaFinished(): void {
    this.cacciaStopped = true;
    this.cacciaRunning = false;
    this.finishBonus();
  }

  /** STOP della regia: ferma anche la caccia, se non è già finita. */
  private stopCacciaBonus(): void {
    if (!this.cacciaRunning || this.cacciaStopped) return;
    this.cacciaStopped = true;
    this.cacciaRunning = false;
    const gameId = this.currentGameId();
    if (!gameId) return;
    this.cacciaApi.stop(gameId).subscribe({ next: () => undefined, error: () => undefined });
  }

  /**
   * Q-01: via di scampo della regia. Azzera solo la memoria del bonus (ingresso,
   * stato attivo, chiusura locale e checkpoint), non la classifica, e lo riapre.
   */
  async restartBonus(type: BonusType): Promise<void> {
    if (!BONUS_TYPES.includes(type)) return;
    console.info('[BONUS] RIAVVIA richiesto', {
      type,
      gameId: this.currentGameId(),
      atto: this.roundManager.bonusActIndex(),
      attivo: this.bonusType(),
      guardia: this.bonusGuardReason(),
    });
    this.lastBonusAction.set(`RIAVVIA ${type}`);
    this.clearBonusTimer();
    if (this.bonusEntranceTimer) {
      clearTimeout(this.bonusEntranceTimer);
      this.bonusEntranceTimer = undefined;
    }
    this.bonusEntrance.set(null);
    this.bonusEntranceEntry.set(null);
    this.bonusActive.set(false);
    this.bonusType.set(null);
    this.bonusShowResult.set(false);
    this.bonusResult.set([]);
    this.bonusAwarded = false;
    this.bonusScoresMap.clear();
    this.bonusResume.set(null);
    this.serverBonus = null;
    this.pendingBonusScores = null;
    this.bonusGuardReason.set('azzerato da RIAVVIA BONUS');

    // Il bonus non era chiuso e pagato: il segno locale non deve bloccare la ripresa.
    const act = this.roundManager.bonusActIndex();
    const gameId = this.currentGameId();
    this.cacciaRecoveryPending = false;
    if (gameId && act >= 0) {
      // Anche la sessione completa sul server riparte da zero.
      this.reliability.saveBonusSession({ act, type, status: 'STARTED', reset: true });
    }
    if (gameId && act >= 0) {
      // Solo il bonus indicato torna disponibile: gli altri dello stesso atto restano chiusi.
      this.forgetClosedBonus(gameId, act, type);
    }
    // Il checkpoint del bonus non deve ripresentarsi al prossimo refresh.
    this.reliability.saveTvCheckpoint({
      mode: `BONUS_${type}`,
      roundIndex: -1,
      revision: Date.now(),
      state: null,
    });
    // RIAVVIA BONUS è una partita nuova del bonus: per la Caccia va azzerato
    // anche lo stato sul server, altrimenti la FINE appena salvata verrebbe
    // ripresa e i punti pagati di nuovo.
    if (type === 'CACCIA' && gameId) {
      try {
        await firstValueFrom(this.cacciaApi.reset(gameId));
      } catch {
        // Server non raggiungibile: si riparte comunque dal flusso normale.
      }
    }
    // L'ingresso è già stato visto in questa scheda: si riparte dalla schermata vera.
    await this.startBonus(type);
  }

  /** Dati mostrati dal pannello `?debug=1`: nessun effetto sulla partita. */
  bonusDebugState(): Record<string, string | number | boolean> {
    return {
      partita: this.currentGameId() ?? '—',
      atto: this.roundManager.bonusActIndex() + 1,
      fase: this.bonusEntrance()
        ? `ingresso ${this.bonusEntrance()}`
        : this.bonusActive()
          ? `attivo ${this.bonusType()}`
          : this.isShowingLeaderboard()
            ? 'classifica'
            : this.currentMode()?.type ?? 'nessuno',
      server: this.serverBonus
        ? `${this.serverBonus.type} ${this.serverBonus.status} (atto ${this.serverBonus.act + 1})`
        : 'nessuno',
      guardia: this.bonusGuardReason(),
      ultimaAzione: this.lastBonusAction(),
      rullo: this.isSpinning(),
      pausa: this.isPaused(),
    };
  }

  /** I bonus a punti (Casino) sommano le manche: la classifica li incassa alla chiusura. */
  private recordBonusResult(playerName: string, score: number): void {
    const name = String(playerName || '').trim();
    if (!name) return;

    const value = Number.isFinite(score) ? score : 0;
    const previous = this.bonusScoresMap.get(name) ?? 0;
    this.bonusScoresMap.set(name, previous + value);
  }

  private finishBonus(): void {
    this.lastBonusAction.set(`STOP ${this.bonusType() ?? ''}`.trim());
    if (this.bonusEntrance()) {
      if (this.bonusEntranceTimer) clearTimeout(this.bonusEntranceTimer);
      this.bonusEntranceTimer = undefined;
      this.bonusEntrance.set(null);
      return;
    }
    if (!this.bonusActive() || this.bonusAwarded) return;
    this.bonusAwarded = true;
    this.clearBonusTimer();
    this.stopCacciaBonus();
    // Il bonus è chiuso: il checkpoint non deve riaprirlo al prossimo refresh.
    const closed = this.bonusType();
    if (closed) {
      this.reliability.saveTvCheckpoint({
        mode: `BONUS_${closed}`,
        roundIndex: -1,
        revision: Date.now(),
        state: null,
      });
      this.markBonusAct(closed, 'CLOSED');
      // Pagato: nemmeno uno snapshot vecchio deve riaprirlo.
      const closedAct = this.roundManager.bonusActIndex() >= 0
        ? this.roundManager.bonusActIndex()
        : (this.serverBonus?.act ?? -1);
      this.rememberClosedBonus(this.currentGameId(), closedAct, closed);
      // Chiuso il bonus dell'atto, anche quello programmato per lo stesso giro
      // è considerato concluso (in serata i due tipi coincidono).
      const scheduledForAct = this.roundManager.bonusAfterRound();
      if (scheduledForAct && scheduledForAct !== closed) {
        this.rememberClosedBonus(this.currentGameId(), closedAct, scheduledForAct);
      }
      // La mano del Sette e Mezzo non deve tornare sul tavolo chiuso.
      if (closed === 'SETTE_E_MEZZO') this.reliability.saveSetteMezzoState(null);
    }
    this.bonusResume.set(null);
    this.pendingBonusScores = null;

    const ranking = [...this.bonusScoresMap.entries()]
      .map(([playerName, score]) => ({ playerName, score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
    // Sette e Mezzo e Cavallo non assegnano punti: la loro schermata finale è già
    // stata mostrata, quindi non serve una classifica vuota dopo la chiusura.
    const hasRanking = ranking.length > 0;

    // I punti del bonus entrano in classifica una sola volta, alla chiusura:
    // così un risultato arrivato in ritardo non può pagare due volte.
    for (const [playerName, score] of this.bonusScoresMap) {
      if (score > 0) this.leaderboardService.addPoints(playerName, score, true);
    }

    this.bonusResult.set(ranking);
    this.bonusShowResult.set(hasRanking);

    this.ws.broadcastStatus(this.currentGameId(), {
      action: WsAction.BONUS_ENDED,
      ranking,
    });

    this.bonusActive.set(false);
    this.currentMode.set(null);
    this.audioService.setGameBed(null);
    this.showQuestion.set(false);
    this.phase.set('QUESTION');

    // Il tipo resta per il riepilogo; non azzerarlo se nel frattempo parte un altro bonus.
    const closedAtRound = this.roundManager.getCurrentRound();
    const summaryMs = hasRanking ? 8000 : 0;
    setTimeout(() => {
      if (this.bonusActive()) return;
      this.bonusShowResult.set(false);
      this.bonusType.set(null);
      // La regia ha già avanzato: il round è cambiato, niente secondo salto.
      if (this.roundManager.getCurrentRound() !== closedAtRound) return;
      // Il bonus vive dentro l'atto: chiuso il riepilogo si torna alla coda
      // del round, non direttamente al successivo. Il bonus appena pagato è
      // già in `bonusClosed`, quindi la coda non lo riapre e valuta la
      // classifica (rapida al 4, dettagliata all'8) prima dell'attesa.
      if (!this.currentMode() && !this.isShowingLeaderboard() && !this.roundManager.isGameOver()) {
        this.continueAfterRound();
      }
    }, summaryMs);
  }

  /**
   * La sessione completa del bonus vive sul server: stato della scena, punti
   * già maturati e pausa. Un refresh o un altro schermo di regia riprende da qui.
   */
  private saveBonusSessionCheckpoint(type: BonusType, state: any): void {
    if (!state) return;
    const roundAct = this.roundManager.bonusActIndex();
    const act = roundAct >= 0 ? roundAct : (this.serverBonus?.act ?? -1);
    if (act < 0) {
      // Bonus avviato fuori scaletta (pulsanti di prova della regia, `sim=1`):
      // senza atto resta il vecchio checkpoint TV, che non lo richiede.
      if (type === 'SETTE_E_MEZZO') this.reliability.saveSetteMezzoState(state);
      else {
        this.reliability.saveTvCheckpoint({
          mode: `BONUS_${type}`,
          roundIndex: -1,
          revision: Date.now(),
          state,
        });
      }
      return;
    }
    const scores = [...this.bonusScoresMap.entries()]
      .map(([playerName, score]) => ({ playerName, score }))
      .sort((a, b) => a.playerName.localeCompare(b.playerName));
    this.reliability.saveBonusSession({
      act,
      type,
      status: 'STARTED',
      state,
      scores,
      paused: this.isPaused(),
    });
  }

  /** La mano del Sette e Mezzo vive nella sessione del bonus sul server. */
  onSetteEMezzoBonusCheckpoint(state: any): void {
    this.saveBonusSessionCheckpoint('SETTE_E_MEZZO', state);
  }

  /** Karaoke, Cavallo e Casino salvano lo stato completo nel server a ogni fase. */
  onBonusCheckpoint(type: BonusType, state: any): void {
    this.saveBonusSessionCheckpoint(type, state);
  }

  /**
   * Bonus interrotto da un refresh: si riapre dalla sessione completa che il
   * server conserva (stato, punti, pausa), con ripiego sul solo segno d'avvio
   * e sui vecchi checkpoint per partite salvate prima di questa modifica.
   */
  private offerBonusRecovery(snapshot: any): void {
    if (this.currentMode() || this.bonusActive() || this.bonusEntrance() || this.isSpinning()) return;
    // Un round ancora aperto ha la precedenza: il bonus viene dopo.
    if (this.recoveredRound()) return;
    // Il bonus vive fuori dal round: il suo atto è quello del server, mentre la
    // scaletta locale è già tornata a zero quando il bonus è in scena.
    const act = this.serverBonus?.act ?? this.roundManager.bonusActIndex();

    const session = snapshot?.bonusSession;
    const sessionType = String(session?.type ?? '');
    const sessionStarted = session?.status === 'STARTED'
      && (BONUS_TYPES as readonly string[]).includes(sessionType);
    const checkpoint = snapshot?.tvCheckpoint;
    const mode = String(checkpoint?.mode ?? '');
    const legacyResume = checkpoint?.state && mode.startsWith('BONUS_') ? checkpoint.state : null;
    // Il Sette e Mezzo può avere anche la vecchia mano nel blob dedicato.
    const savedHand = snapshot?.setteMezzoState ?? null;

    let type: BonusType | null = null;
    let state: any = null;
    let paused = snapshot?.paused === true;
    if (sessionStarted) {
      type = sessionType as BonusType;
      state = session?.state ?? null;
      if (!state) {
        if (type === 'SETTE_E_MEZZO') state = savedHand;
        else if (legacyResume && mode === `BONUS_${type}`) state = legacyResume;
      }
      paused = paused || session?.paused === true;
      // I punti già maturati nel bonus non si perdono con il refresh.
      this.pendingBonusScores = this.readBonusScores(session?.scores);
    } else if (this.serverBonus?.status === 'STARTED'
      && (BONUS_TYPES as readonly string[]).includes(this.serverBonus.type)) {
      type = this.serverBonus.type as BonusType;
      const resume = legacyResume && mode === `BONUS_${type}` ? legacyResume : null;
      state = resume ?? (type === 'SETTE_E_MEZZO' ? savedHand : null);
    } else if (legacyResume) {
      // Vecchio checkpoint senza sessione: vale solo per i bonus che sanno
      // riprendere da lì (Casino e Karaoke).
      const fromCheckpoint = mode.slice('BONUS_'.length) as BonusType;
      if (fromCheckpoint === 'KARAOKE' || CASINO_BONUS_TYPES.includes(fromCheckpoint)) {
        type = fromCheckpoint;
        state = legacyResume;
      }
    }
    if (!type) return;
    // Un bonus già chiuso e pagato non torna, ma il controllo vale per il suo
    // tipo: lo stesso atto con un altro bonus non deve restare bloccato.
    const closedForType = this.serverBonus?.status === 'CLOSED'
      && this.serverBonus.act === act
      && this.serverBonus.type === type;
    if (closedForType) return;
    if (this.isBonusClosed(this.currentGameId(), act, type)) return;
    // La pausa era nella sala al momento del refresh: si torna con la sala ferma.
    if (paused || state?.paused === true) this.isPaused.set(true);
    this.cacciaRecoveryPending = type === 'CACCIA';
    void this.startBonus(type, state);
  }

  /** Punti del bonus letti dal server: nome valido e punteggio finito. */
  private readBonusScores(raw: unknown): Array<{ playerName: string; score: number }> {
    if (!Array.isArray(raw)) return [];
    const out: Array<{ playerName: string; score: number }> = [];
    for (const row of raw) {
      const playerName = String((row as any)?.playerName ?? '').trim();
      const score = Number((row as any)?.score);
      if (!playerName || !Number.isFinite(score)) continue;
      out.push({ playerName, score });
    }
    return out;
  }

  /**
   * Bonus dell'atto già chiusi e pagati in questa partita. Sta in storage perché
   * la scrittura sul server può arrivare dopo uno snapshot stantio: il denaro
   * dei bonus non si rigioca per una risposta fuori ordine.
   */
  private closedBonusKeysOf(gameId: number | null): Set<string> {
    const keys = new Set<string>();
    if (!gameId) return keys;
    try {
      const raw = JSON.parse(localStorage.getItem(`bonusClosed:${gameId}`) ?? '[]');
      if (Array.isArray(raw)) {
        for (const value of raw) {
          if (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))) {
            const act = Number(value);
            if (Number.isInteger(act) && act >= 0) keys.add(`${act}:*`);
            continue;
          }
          if (typeof value === 'string') {
            const match = /^(\d+):(\*|[A-Z_]+)$/.exec(value);
            if (match) keys.add(`${Number(match[1])}:${match[2]}`);
          }
        }
      }
    } catch {
      // Storage illeggibile: si riparte senza memoria, come prima.
    }
    return keys;
  }

  /** Chiusura registrata per quel tipo di bonus (i vecchi segni senza tipo valgono come wildcard). */
  private isBonusClosed(gameId: number | null, act: number, type: string): boolean {
    if (!gameId || act < 0 || !type) return false;
    const keys = this.closedBonusKeysOf(gameId);
    return keys.has(`${act}:${type}`) || keys.has(`${act}:*`);
  }

  private rememberClosedBonus(gameId: number | null, act: number, type: string): void {
    if (!gameId || act < 0 || !type) return;
    const keys = this.closedBonusKeysOf(gameId);
    keys.add(`${act}:${type}`);
    try {
      localStorage.setItem(`bonusClosed:${gameId}`, JSON.stringify([...keys]));
    } catch {
      // Quota piena: resta la memoria della sessione, che copre il caso comune.
    }
  }

  private forgetClosedBonus(gameId: number | null, act: number, type: string): void {
    if (!gameId || act < 0 || !type) return;
    const keys = this.closedBonusKeysOf(gameId);
    keys.delete(`${act}:${type}`);
    // RIAVVIA BONUS riapre anche i bonus chiusi con il vecchio segno senza tipo.
    keys.delete(`${act}:*`);
    try {
      if (keys.size > 0) {
        localStorage.setItem(`bonusClosed:${gameId}`, JSON.stringify([...keys]));
      } else {
        localStorage.removeItem(`bonusClosed:${gameId}`);
      }
    } catch {
      // Storage negato: la riapertura esplicita resta valida per questa schermata.
    }
  }

  /** Segna sul server il bonus dell'atto del round appena chiuso. */
  private markBonusAct(type: BonusType, status: 'STARTED' | 'CLOSED'): void {
    const act = this.roundManager.bonusActIndex();
    if (act < 0) return;
    this.serverBonus = { act, type, status };
    this.reliability.saveBonusAct({ act, type, status });
  }

  /** Giocatori in classifica + telefoni presenti, usati dai bonus. */
  bonusPlayers(): string[] {
    const ranked = this.leaderboardService.getLeaderboard().map((player) => player.playerName);
    return Array.from(new Set([...ranked, ...this.presencePlayers()]))
      .filter((name) => !this.isExpelled(name));
  }

  bonusLabel(): string {
    const type = this.bonusType();
    return type ? BONUS_LABELS[type] : 'BONUS';
  }

  onBonusResult(event: { playerName: string; score: number }): void {
    this.recordBonusResult(event?.playerName, Number(event?.score) || 0);
  }

  /** Chiuso il riepilogo di un bonus, la scaletta riparte da sola dal round dopo. */
  private startAutoAdvance(): void {
    // Un altro bonus può essere entrato in scena durante il riepilogo.
    if (this.bonusActive()) return;

    this.cancelAutoAdvance();
    // F-12: almeno 30 secondi di riepilogo prima del gioco successivo; la
    // pausa ferma il conto e la ripresa lo fa ripartire da dove era.
    const totalMs = 30_000;
    this.autoAdvanceSeconds.set(30);
    this.autoAdvanceRemainingMs = totalMs;
    this.autoAdvancePaused = false;
    this.autoAdvanceDeadlineAt = Date.now() + totalMs;
    this.autoAdvanceTimer = setInterval(() => {
      if (this.isShowingLeaderboard() || this.demoType()) {
        this.cancelAutoAdvance();
        return;
      }
      if (this.isPaused()) {
        if (!this.autoAdvancePaused) {
          this.autoAdvancePaused = true;
          this.autoAdvanceRemainingMs = Math.max(0, this.autoAdvanceDeadlineAt - Date.now());
        }
        return;
      }
      if (this.autoAdvancePaused) {
        this.autoAdvancePaused = false;
        this.autoAdvanceDeadlineAt = Date.now() + this.autoAdvanceRemainingMs;
      }

      // PP-08: scadenza reale, non un decremento per tick. Se il timer rallenta
      // in background, al tick successivo il conto salta al valore giusto.
      const remaining = Math.max(0, this.autoAdvanceDeadlineAt - Date.now());
      this.autoAdvanceRemainingMs = remaining;
      const next = Math.ceil(remaining / 1000);
      this.autoAdvanceSeconds.set(next);
      if (remaining <= 0) {
        this.audioService.playCountdownBong();
        this.cancelAutoAdvance();
        this.adminNextRound();
      }
    }, 1000);
  }

  /**
   * Annulla la ripartenza automatica: il presentatore vuole commentare il
   * round senza che la scena gli cambi sotto, e lo fa con un click sulla
   * striscia, sul suo ANNULLA o con ESC.
   */
  stopAutoAdvance(): void {
    if (this.autoAdvanceSeconds() <= 0) return;
    this.cancelAutoAdvance();
  }

  /** «Salta attesa»: l'uscita esplicita per le emergenze, porta subito al round dopo. */
  skipAutoAdvance(): void {
    this.cancelAutoAdvance();
    this.adminNextRound();
  }

  private cancelAutoAdvance(): void {
    if (this.autoAdvanceTimer) {
      clearInterval(this.autoAdvanceTimer);
      this.autoAdvanceTimer = undefined;
    }
    this.autoAdvancePaused = false;
    this.autoAdvanceRemainingMs = 0;
    this.autoAdvanceDeadlineAt = 0;
    this.autoAdvanceSeconds.set(0);
  }

  private clearBonusTimer(): void {
    if (this.bonusTimer) {
      clearInterval(this.bonusTimer);
      this.bonusTimer = undefined;
    }
  }

  private reset() {
    // Round o bonus nuovo: lo stato del precedente non si ripete più.
    this.roundDeadlineAtMs = 0;
    void this.releaseRoundDeadline();
    this.stage.cancel();
    this.clearStageOverlays();
    this.ws.clearLastStates();
    this.arenaFinished = false;
    this.speedRushFinished = false;
    if (this.bonusEntranceTimer) clearTimeout(this.bonusEntranceTimer);
    this.bonusEntranceTimer = undefined;
    this.bonusEntrance.set(null);
    this.bonusEntranceEntry.set(null);
    this.cacciaStopped = false;
    // Reset della scena: loop, sottofondo e memoria di ripresa si azzerano.
    this.audioService.resetAudio();
    this.audioService.stopSuspense();
    this.cancelAutoAdvance();
    this.cancelMancheAdvance();
    this.clearBonusTimer();
    this.musicAnnouncedManche = 0;
    this.musicConfirmedAdvance = false;
    this.bonusActive.set(false);
    this.bonusType.set(null);
    this.bonusResult.set([]);
    this.bonusShowResult.set(false);
    this.bonusScoresMap.clear();
    this.bonusAwarded = false;
    this.ws.responses.set([]);
    this.showQuestion.set(false);
    this.round.set(null);
    this.selectedCategoryId.set(null);
    this.musicTheme.set(null);
    this.roundRecapOpen.set(false);
    this.roundRecapRows.set([]);
    this.roundRecapLabel.set('');
    this.roundStartTotals.clear();
    this.roundStartKnown = false;
    this.roundStartEntries = null;
    this.timer.set(0);
    // Se si parte con un bonus mentre la TV è in pausa, l'audio non deve
    // restare muto: la pausa finisce insieme al round che l'aveva aperta.
    if (this.isPaused()) this.audioService.resumeBeds();
    this.isPaused.set(false);
    this.showResultPopup.set(false);
    this.currentMode.set(null);
    this.activeModeToken = null;
    this.stopDemo();
  }

  openResetModal() {
    this.showResetModal.set(true);
  }

  /** Chiude il pannello di fine serata e torna al palco senza toccare nulla. */
  dismissGameOver(): void {
    this.gameOverNotice.set(false);
  }

  /** Dal pannello di fine serata alla conferma di reset già esistente. */
  resetAfterGameOver(): void {
    this.gameOverNotice.set(false);
    this.openResetModal();
  }

  /** Unico punto che ricarica la TV: nelle prove si sostituisce senza navigare. */
  private reloadPage(): void {
    // Il reset è già stato confermato: il beforeunload della partita non deve
    // annullare il reload e lasciare la TV sul round vecchio.
    this.resetReloadInFlight = true;
    setTimeout(() => { this.resetReloadInFlight = false; }, 2000);
    location.reload();
  }

  confirmReset() {
    this.showResetModal.set(false);

    // Il reset locale deve seguire quello del server: se la rete cade, la
    // classifica e la scaletta restano disponibili per un nuovo tentativo.
    const gameId = this.currentGameId();
    if (!gameId) {
      this.applyServerReset();
      return;
    }
    this.gameService.resetGame(gameId).subscribe({
      next: () => this.applyServerReset(),
      error: () => alert('Reset non confermato: la classifica locale è conservata, ma il server potrebbe aver già eseguito il reset. Verifica lo stato prima di continuare.'),
    });
  }

  /** Il server ha già resettato: pulizia locale e ricarica della TV. */
  private applyServerReset(): void {
    const gameId = this.currentGameId();
    this.theme.resetTeamThemes();
    this.roundManager.resetGame();
    this.leaderboardService.reset();
    // Una partita nuova non eredita memoria della precedente: demo già viste,
    // bonus chiusi, espulse, punti del round e ingressi dei bonus tornano via.
    if (gameId) {
      try {
        localStorage.removeItem(`demoSeen:${gameId}`);
        localStorage.removeItem(`bonusClosed:${gameId}`);
        localStorage.removeItem(`quizzone.expelled.${gameId}`);
        localStorage.removeItem(ROUND_POINTS_KEY);
        localStorage.removeItem(ROUND_START_SNAPSHOTS_KEY);
        localStorage.removeItem(PENDING_LEADERBOARD_KEY);
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
          const key = sessionStorage.key(i);
          if (key?.startsWith(`bonusEntrance:${gameId}:`)) sessionStorage.removeItem(key);
        }
      } catch {
        // Storage non disponibile: la memoria della scheda si azzera comunque.
      }
    }
    this.demoSeen = undefined;
    this.expelledPlayers.clear();
    this.expelledLoadedFor = 0;
    this.serverBonus = null;
    this.pendingBonusScores = null;
    this.bonusScoresMap.clear();
    this.presencePlayers.set([]);
    this.deviceNames.clear();
    this.seenInPresence.clear();
    this.presenceMisses.clear();
    this.roundPoints.clear();
    this.leaderboardPendingSeq++;
    this.cacciaRunning = false;
    this.ws.clearLastStates();
    this.reloadPage();
  }

  // ── Demo animate (TV, regia) ────────────────────────────────────────
  startDemo(type: string): void {
    const script = demoScriptFor(type);
    if (!script) return;
    this.stopDemoTimer();
    this.demoType.set(type);
    this.markDemoSeen(type);
    // Demo che apre un round: se il presentatore non salta, si chiude da sola
    // quando tutte le battute hanno finito la loro animazione.
    if (this.pendingRoundOpen) {
      const total = script.beats.reduce((sum, beat) => sum + beat.ms, 0);
      this.demoCloseTimer = setTimeout(() => this.skipDemo(), total);
    }
  }

  stopDemo(): void {
    this.stopDemoTimer();
    this.demoType.set(null);
  }

  /**
   * Chiusura voluta della demo (SALTA in TV o CHIUDI DEMO in regia): la demo
   * esce e il round che aspettava di partire parte subito. Senza questo, la
   * chiusura dalla regia lasciava il round in attesa in memoria e la TV ferma.
   */
  closeDemo(): void {
    const pending = this.pendingRoundOpen;
    this.pendingRoundOpen = undefined;
    this.stopDemo();
    pending?.();
  }

  /** Salta: chiude la demo e, se aspettava un round, lo apre subito. */
  skipDemo(): void {
    this.closeDemo();
  }

  /**
   * Introduzione in corso: il round è già aperto sul server, ma il suo tempo
   * non deve consumarsi mentre il presentatore legge. Si tiene in pausa e si
   * riprende alla fine della sequenza, così la scadenza parte col via.
   */
  /**
   * PP-01: comunica al server l'apertura di una manche e prende la scadenza
   * rinnovata (durata manche + tolleranza). Senza rete la TV non inventa
   * valori: il relay del server rimetterà comunque la scadenza autorevole.
   */
  private openMancheOnServer(type: string): void {
    const gameId = this.currentGameId();
    if (!gameId) return;
    this.gameService.openManche(gameId, type || undefined).subscribe({
      next: (res) => {
        const deadline = Number(res?.deadlineAt);
        if (Number.isFinite(deadline) && deadline > 0) this.roundDeadlineAtMs = deadline;
      },
      error: () => {},
    });
  }

  private holdRoundDeadline(): void {
    const gameId = this.currentGameId();
    if (!gameId) return;
    this.introHold = true;
    this.gameService.pauseRound(gameId).subscribe({
      error: () => { this.introHold = false; },
    });
  }

  private async releaseRoundDeadline(): Promise<void> {
    if (!this.introHold) return;
    this.introHold = false;
    // Una pausa vera del presentatore resta: si riprende da lì, non da qui.
    if (this.isPaused()) return;
    const gameId = this.currentGameId();
    if (!gameId) return;
    try {
      const resumed = await firstValueFrom(this.gameService.resumeRound(gameId));
      const deadline = Number(resumed?.deadlineAt);
      if (Number.isFinite(deadline) && deadline > 0) this.roundDeadlineAtMs = deadline;
    } catch {
      // Senza rete la scadenza resta quella già nota (o assente): il watcher
      // dei telefoni non deve ricevere un valore inventato.
    }
  }

  /**
   * Uscita del gioco precedente: dissolvenza e scorrimento breve, non un taglio.
   * La pausa d'emergenza è l'unica eccezione.
   */
  private async playExit(): Promise<void> {
    if (!this.showQuestion() && !this.currentMode()) return;
    this.stage.cancel();
    this.stagePhase.set('exit');
    await new Promise((resolve) => setTimeout(resolve, TV_TIMING.exitMs));
  }

  /**
   * Regia scenica del round: la sequenza di `tv-timing.ts` fino al via.
   * Torna `false` se un'altra scena o un reset l'hanno cancellata.
   */
  private async runStage(
    type: string,
    question: string,
    optionCount: number,
  ): Promise<boolean> {
    this.stage.cancel();
    const text = question.trim();
    this.stageReading.set(text ? text : null);
    this.stage.setPaused(this.isPaused());
    const arrived = await this.stage.play(stageFor(type, text, optionCount));
    this.clearStageOverlays();
    return arrived;
  }

  private onStagePhase(phase: StagePhase): void {
    const previous = this.stagePhase();
    this.stagePhase.set(phase);
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = undefined;
    }
    this.stageCountdown.set(null);
    // Il via è l'ultimo gradino del 3-2-1: il bong arriva qui, non
    // dall'intervallo, così non dipende dall'ordine fra i due timer.
    if (phase === 'live' && previous === 'countdown') {
      this.audioService.playCountdownBong();
    }
    if (phase !== 'countdown') return;

    const numbers = countdownNumbers();
    const step = Math.max(1, TV_TIMING.countdownStepMs);
    this.countdownStartedAt = Date.now();
    this.stageCountdown.set(numbers[0]);
    this.audioService.playCountdownTick();
    let index = 0;
    this.countdownTimer = setInterval(() => {
      // PP-08: il numero dipende dal tempo reale trascorso. Se il timer è
      // rallentato, al tick successivo si allinea subito al secondo giusto.
      const elapsed = Math.max(0, Date.now() - this.countdownStartedAt);
      const next = Math.min(numbers.length - 1, Math.floor(elapsed / step));
      if (next > index) {
        index = next;
        this.stageCountdown.set(numbers[index]);
        this.audioService.playCountdownTick();
      }
      // Ultimo secondo: il via lo suona il passaggio a `live`.
      if (elapsed >= numbers.length * step) {
        if (this.countdownTimer) clearInterval(this.countdownTimer);
        this.countdownTimer = undefined;
      }
    }, step);
  }

  /** Fuori dalla sequenza la TV torna alla scena normale, senza cartelli. */
  private clearStageOverlays(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = undefined;
    }
    this.stageCountdown.set(null);
    this.stageReading.set(null);
    this.stagePhase.set('live');
  }

  /** Countdown interno di una modalità (pausa tra le manche di Music). */
  private onCountdownTick(seconds: number): void {
    if (seconds > 5) {
      this.lastMusicTick = -1;
    } else if (seconds > 0) {
      this.lastMusicTick = seconds;
      this.audioService.playCountdownTick();
    } else if (seconds === 0 && this.lastMusicTick > 0) {
      this.lastMusicTick = 0;
      this.audioService.playCountdownBong();
    }
  }

  /** Avvia il heartbeat di suspense solo nei countdown e dal round 20. */
  /**
   * Il ticchettio del timer appartiene al round solo se c'è un conto alla
   * rovescia davvero vivo.
   *
   * <p>Causa di N-07 (tic infinito): il tick partiva con qualsiasi modalità con
   * `timerDuration > 0` — quindi anche nella Musica, che deve stare nel
   * silenzio — e la ripresa dalla pausa lo riaccendeva anche su un round già
   * chiuso (timer a zero, soluzione a schermo), dove nessun `onTimerEnd` sarebbe
   * più arrivato a fermarlo. Il loop restava acceso fino al cambio di scena
   * successivo, cioè per tutta la classifica, il bonus o la pausa d'atto.</p>
   *
   * <p>La Timeline resta fuori dal tick: è un gioco di ragionamento lungo e il
   * suo sottofondo «Orologeria» ha già il suo battito. Due ticchettii sovrapposti
   * per tutto il round erano fastidiosi e non aiutavano a leggere le carte.</p>
   */
  private roundClockApplies(mode: IGameMode | null): boolean {
    if (!mode || this.isPaused()) return false;
    // La Musica ha il suo tempo nelle fasi di ascolto: il tick la coprirebbe.
    if (mode.type === 'MUSIC') return false;
    // La Timeline ha il battito del suo sottofondo: niente secondo ticchettio.
    if (mode.type === 'TIMELINE') return false;
    // FF-09: il Time Buzzer non deve far capire che il tempo sta finendo.
    // Nessun tic, nessun battito: solo prenotazione ed esito.
    if (mode.type === 'TIME_BUZZER') return false;
    if (mode.timerDuration <= 0) return false;
    if (typeof mode.isRevealed === 'function' && mode.isRevealed()) return false;
    return this.timer() > 0;
  }

  private startRoundSuspense(type: GameModeType): void {
    if (!this.countdownModes.has(type)) return;
    const round = this.roundManager.getCurrentRound();
    if (round < 20) return;
    this.audioService.startSuspense(round);
  }

  private resumeRoundSuspense(): void {
    const mode = this.currentMode();
    if (!mode || this.bonusActive() || this.isShowingLeaderboard()) return;
    this.startRoundSuspense(mode.type);
  }

  /**
   * Demo della prima apparizione: un gioco si spiega quando compare la prima
   * volta nella serata, non a ogni round. La memoria vive con la partita, così
   * un refresh della TV non ripete la spiegazione al pubblico.
   */
  private firstAppearance(type: string): boolean {
    if (!demoScriptFor(type)) return false;
    // Prova e simulazione non devono fermarsi sulla demo: la regia vuole
    // vedere subito il gioco.
    const params = new URLSearchParams(window.location.search);
    if (params.get('prova') === '1' || params.get('sim') === '1') return false;
    return !this.demoSeenForGame().has(type);
  }

  private demoSeenForGame(): Set<string> {
    if (this.demoSeen) return this.demoSeen;
    const seen = new Set<string>();
    const gameId = this.currentGameId();
    if (gameId) {
      try {
        const raw = JSON.parse(localStorage.getItem(`demoSeen:${gameId}`) ?? '[]');
        if (Array.isArray(raw)) {
          for (const value of raw) {
            if (typeof value === 'string') seen.add(value);
          }
        }
      } catch {
        // Storage illeggibile: si riparte dalla memoria della sessione.
      }
    }
    this.demoSeen = seen;
    return seen;
  }

  private markDemoSeen(type: string): void {
    const seen = this.demoSeenForGame();
    seen.add(type);
    const gameId = this.currentGameId();
    if (!gameId) return;
    try {
      localStorage.setItem(`demoSeen:${gameId}`, JSON.stringify([...seen]));
    } catch {
      // Quota piena: resta la memoria della sessione.
    }
  }

  private stopDemoTimer(): void {
    if (this.demoCloseTimer) {
      clearTimeout(this.demoCloseTimer);
      this.demoCloseTimer = undefined;
    }
  }

  private currentRoundPayload(): any {
    const payload = this.round()?.payload;
    if (typeof payload === 'string') {
      try {
        return JSON.parse(payload);
      } catch {
        return {};
      }
    }
    return payload ?? {};
  }

  /**
   * Soluzione della manche aperta. Indovina chi cambia risposta a ogni manche,
   * mentre il payload del round resta quello della prima: senza questo, la
   * regia giudicava la manche 2 e 3 con la soluzione sbagliata.
   */
  private solutionForMode(mode: IGameMode): string {
    return mode.currentSolution?.() || this.solutionFor(mode.type, this.currentRoundPayload());
  }

  /** Soluzione leggibile per il presentatore, senza svelarla ai telefoni. */
  private solutionFor(type: GameModeType, payload: any): string {
    switch (type) {
      case 'QUIZ':
      case 'IMAGE_BLUR':
        return String(payload?.correctAnswer ?? 'Soluzione in TV');
      case 'WHEEL_OF_FORTUNE':
        return String(payload?.proverb ?? 'Soluzione in TV');
      case 'MUSIC': {
        // La risposta cambia col tema: l'opera nelle colonne sonore, la marca
        // nella pubblicità, altrimenti titolo e artista del brano.
        const song = Array.isArray(payload?.songs) ? (payload.songs[0] ?? {}) : {};
        const campaign = String(song.campaign ?? '').trim();
        if (campaign) return campaign;
        const work = String(song.work ?? '').trim();
        if (work) return work;
        const title = payload?.songTitle ?? song.title;
        const artist = payload?.artist ?? song.artist;
        return [title, artist].filter(Boolean).join(' — ') || 'Soluzione in TV';
      }
      case 'TIMELINE':
        return 'Ordine corretto mostrato in TV al reveal';
      case 'TIME_BUZZER':
        return 'Tempo bersaglio mostrato in TV';
      case 'ULTIMA_SPIAGGIA':
        return 'La TV mostra solo livello scelto ed esito, non le risposte';
      case 'AZZARDO':
        return "La TV svela il valore e l'opzione che paga";
      case 'BOMBA':
        return 'Tabellone e bombe in TV; ogni telefono sceglie una casella';
      case 'TENNIS_BATTLE':
        return 'Domande e set in TV; risposte sul telefono';
      case 'SPEED_RUSH':
        return 'Classifica finale in TV';
      case 'ARENA':
        return 'Podio finale in TV';
      default:
        return 'Soluzione in TV';
    }
  }

  private generateNonOverlappingPositions(categories: any[]) {
    const placed: Array<{ top: number, left: number }> = [];
    const results = categories.map(cat => ({ ...cat }));

    const attemptsLimit = 300;
    const minDistance = 18;

    for (let i = 0; i < results.length; i++) {
      let attempts = 0;
      let top = 0;
      let left = 0;
      do {
        top = Math.random() * 70 + 10;
        left = Math.random() * 80 + 5;
        attempts++;
        let ok = true;
        for (const p of placed) {
          const dy = Math.abs(p.top - top);
          const dx = Math.abs(p.left - left);
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < minDistance) {
            ok = false;
            break;
          }
        }
        if (ok) break;
      } while (attempts < attemptsLimit);

      placed.push({ top, left });
      results[i].top = top + '%';
      results[i].left = left + '%';
    }

    return results;
  }

  /**
   * Stato destinato ai telefoni: via la soluzione della Musica.
   *
   * <p>Titolo, artista, anno, copertina e `previewUrl` (anche in `songs[]`)
   * permettono di riconoscere il brano senza ascoltare: il payload WebSocket dei
   * telefoni non li contiene mai, in nessuna fase. La TV li legge dallo stato
   * del proprio componente, non da questo payload.</p>
   */
  private phoneSafeState<T>(state: T): T {
    if (!state || typeof state !== 'object') return state;
    const copy: any = { ...(state as any) };
    // T-5: `work`/`workKind` sono la soluzione del tema Colonne sonore: nessun
    // telefono li riceve prima della fine, come titolo e artista.
    for (const field of ['previewUrl', 'nextPreviewUrl', 'albumCover', 'songTitle', 'artist', 'year', 'work', 'workKind', 'campaign']) {
      delete copy[field];
    }
    if (Array.isArray(copy.songs)) {
      copy.songs = copy.songs.map((song: any) => {
        if (!song || typeof song !== 'object') return song;
        const { title, artist, previewUrl, albumCover, year, work, workKind, campaign, ...rest } = song;
        return rest;
      });
    }
    return copy as T;
  }

  getSafeDisplayData(): any {
    const mode = this.currentMode();
    const data = mode ? (mode.getDisplayData() || {}) : {};
    const isReading = mode ? (mode.getIsReading?.() ?? false) : false;
    const safe = { ...data, isReading } as any;

    if (!mode || !mode.isRevealed()) {
      safe.correctAnswer = null;
    }

    // La banca della UltimaSpiaggia viaggia con le risposte: ai telefoni non servono.
    if (Array.isArray(safe.questions)) {
      safe.questions = safe.questions.map((question: any) => ({ ...question, correctAnswer: null }));
    }

    safe.question = safe.question ?? '';
    safe.options = Array.isArray(safe.options) ? safe.options : [];
    return safe;
  }

  /**
   * Nel riepilogo Quiz la carta occupa tutto lo schermo: il pannello RISPOSTE
   * incollato in basso a sinistra coprirebbe la risposta della terza manche.
   */
  quizSummaryVisible(): boolean {
    const mode = this.currentMode();
    return mode?.type === 'QUIZ' && !!this.getSafeDisplayData().revealed;
  }

  getRecentResponses(): any[] {
    const all = this.ws.responses();
    if (!Array.isArray(all)) return [];
    return all.slice(-6).reverse();
  }

  getRecentResponsesWithScores(): any[] {
    const all = this.ws.responses();
    if (!Array.isArray(all)) return [];

    // Una riga per giocatore: le revisioni (per esempio l'ordine Timeline
    // cambiato) aggiornano la stessa riga invece di aggiungerne una seconda.
    // Nessun taglio a sei: con otto telefoni la TV deve mostrarli tutti.
    const byPlayer = new Map<string, any>();
    for (const row of all) {
      const playerName = String(row?.playerName ?? '').trim();
      if (!playerName) continue;
      byPlayer.set(playerName, row);
    }

    // N-16: in TV restano solo le risposte esatte. Con più di cinque squadre
    // l'elenco delle errate non regge e alla sala non serve: il riepilogo
    // comune porta già i punti del round per squadra.
    return [...byPlayer.values()]
      .filter((row) => Number(row?.points) > 0)
      .reverse()
      .map(r => {
      const playerScore = this.leaderboardService.getLeaderboard()
        .find(p => p.playerName === r.playerName);

      return {
        ...r,
        lastPoints: r.points || 0,
        totalPoints: playerScore?.totalPoints || 0
      };
    });
  }

  /** Partita in corso sul server, senza far fallire l'avvio della TV. */
  private async fetchActiveGameId(current?: number): Promise<number> {
    try {
      const active = await firstValueFrom(this.gameService.getActiveGame(current));
      return Number(active?.gameId) || 0;
    } catch {
      return 0;
    }
  }

  /**
   * La TV è l'unico motore dei punti: dopo ogni variazione salva il tabellone.
   * Solo una TV di regia può scrivere sul server: la lobby senza segreto
   * mostrerebbe i punti in locale e riempirebbe la console di 403.
   */
  private bindLeaderboardPersistence(): void {
    if (!this.reliability.regia()) return;
    this.leaderboardService.setPersistence((entries) => this.queueLeaderboardSave(entries));
  }

  private queueLeaderboardSave(entries: PlayerScore[]): void {
    this.leaderboardPendingSeq++;
    const seq = this.leaderboardPendingSeq;
    // La coda sta in storage: un refresh prima dei 250 ms non perde i punti.
    this.persistPendingLeaderboard(entries, seq);
    if (this.leaderboardFlush) clearTimeout(this.leaderboardFlush);
    this.leaderboardFlush = setTimeout(() => {
      this.leaderboardFlush = undefined;
      void this.flushLeaderboard(entries, seq);
    }, 250);
  }

  private async flushLeaderboard(entries: PlayerScore[], seq: number, attempt = 0): Promise<void> {
    const gameId = this.currentGameId();
    if (!gameId || !this.reliability.regia()) return;
    try {
      await firstValueFrom(this.gameService.saveLeaderboard(gameId, entries.map(e => ({ playerName: e.playerName, totalPoints: e.totalPoints }))));
      this.leaderboardSavedSeq = Math.max(this.leaderboardSavedSeq, seq);
      this.clearPendingLeaderboard(seq);
    } catch {
      if (attempt < 2) {
        this.leaderboardFlush = setTimeout(() => {
          this.leaderboardFlush = undefined;
          void this.flushLeaderboard(this.leaderboardService.entries(), this.leaderboardPendingSeq, attempt + 1);
        }, 1500);
      }
    }
  }

  private persistPendingLeaderboard(entries: PlayerScore[], seq: number): void {
    try {
      localStorage.setItem(PENDING_LEADERBOARD_KEY, JSON.stringify({
        gameId: this.currentGameId(),
        seq,
        entries: entries.map((entry) => ({
          playerName: entry.playerName,
          totalPoints: entry.totalPoints,
          correctAnswers: entry.correctAnswers,
          wrongAnswers: entry.wrongAnswers,
          position: entry.position,
        })),
      }));
    } catch {
      // Storage pieno: resta il percorso normale con il timer.
    }
  }

  /** La coda è partita: si cancella solo la scrittura che ha appena salvato. */
  private clearPendingLeaderboard(seq: number): void {
    try {
      const raw = JSON.parse(localStorage.getItem(PENDING_LEADERBOARD_KEY) ?? 'null');
      if (raw && Number(raw.seq) > seq) return;
      localStorage.removeItem(PENDING_LEADERBOARD_KEY);
    } catch {
      // Storage illeggibile: si toglie comunque la coda.
      try { localStorage.removeItem(PENDING_LEADERBOARD_KEY); } catch { /* niente */ }
    }
  }

  /**
   * Scrittura di classifica rimasta in coda da prima del refresh: si rimanda
   * subito al server, invece di lasciare il tabellone indietro di un round.
   */
  private restorePendingLeaderboard(): void {
    let pending: any = null;
    try {
      pending = JSON.parse(localStorage.getItem(PENDING_LEADERBOARD_KEY) ?? 'null');
    } catch {
      return;
    }
    if (!pending || !Array.isArray(pending.entries) || !pending.entries.length) return;
    const currentGameId = this.currentGameId();
    const storedGameId = pending.gameId == null ? null : Number(pending.gameId);
    // La coda può essere nata prima di sapere la partita (gameId assente): in
    // quel caso vale per la partita corrente. Se invece è di un'altra partita
    // resta lì: non si spostano punti da un tavolo all'altro.
    if (storedGameId != null
      && Number.isFinite(storedGameId) && storedGameId > 0
      && currentGameId && storedGameId !== currentGameId) {
      return;
    }
    // Senza partita non c'è dove salvarla: la coda resta per il prossimo stato.
    if (!currentGameId) return;

    const seq = Number(pending.seq) || 1;
    const entries = pending.entries as PlayerScore[];
    // Questi punti sono più recenti dello snapshot che sta per arrivare.
    this.leaderboardPendingSeq = Math.max(this.leaderboardPendingSeq, seq);
    this.leaderboardService.replaceAll(entries);
    void this.flushLeaderboard(entries, seq);
  }

  /**
   * Stato autorevole del server: classifica, avanzamento e round ancora
   * aperto. Arriva al primo collegamento e a ogni riconnessione.
   */
  private applyAuthoritativeState(snapshot: any): void {
    if (!snapshot) return;

    // Prima di applicare lo snapshot si recupera la coda rimasta dal refresh.
    this.restorePendingLeaderboard();

    // Una scrittura locale non ancora confermata è più recente dello snapshot:
    // applicarlo cancellerebbe i punti appena assegnati.
    if (this.leaderboardSavedSeq >= this.leaderboardPendingSeq && Array.isArray(snapshot.leaderboard)) {
      this.leaderboardService.replaceAll(snapshot.leaderboard);
    }

    // Mentre la TV chiude un round o sta già uscendo per aprire il successivo,
    // il server può rispondere "nessun round" (closeRound appena arrivato,
    // generate-ai-round non ancora chiamato). Non è un reset: riavvolgere la
    // scaletta qui faceva ripartire il round dopo dal primo gioco (Quiz al
    // posto di Musica).
    const advancing = this.openingRound || this.closingRound;
    if (snapshot.hasState !== false) {
      const status = String(snapshot.status ?? 'CREATED');
      const roundIndex = Number(snapshot.roundIndex);
      if (Number.isFinite(roundIndex) && roundIndex >= 0) {
        // Un round saltato con AVANTI non crea una riga sul server: il suo
        // conteggio può essere più basso della scaletta già giocata. Ripartire
        // da lì rigiocherebbe un gioco (per esempio una sesta Ultima spiaggia).
        // Partita nuova o resettata, invece, deve tornare davvero a zero.
        const current = this.roundManager.getCurrentRound();
        const running = status === 'RUNNING' && !!snapshot.roundType;
        const safeRounds = running
          ? (roundIndex === 0 ? 1 : Math.max(current, roundIndex + 1))
          : roundIndex === 0
            ? 0
            : Math.max(current, roundIndex);
        if (!advancing) {
          this.roundManager.restoreRound(safeRounds);
          this.roundInfo.set(this.roundManager.getProgress().text);
        }
      }
    } else if (!advancing) {
      // La partita non ha ancora uno stato (appena creata): la scaletta locale
      // della serata precedente non vale più.
      this.roundManager.restoreRound(0);
      this.roundInfo.set(this.roundManager.getProgress().text);
    }

    const bonusAct = snapshot?.bonusAct;
    const bonusSession = snapshot?.bonusSession;
    // Il contatore del bonus vale anche per il segno d'avvio/chiusura: dopo
    // una chiusura senza sessione la revisione resta nel segno `bonusAct`.
    this.reliability.observeBonusRevision(bonusSession?.revision);
    this.reliability.observeBonusRevision(bonusAct?.revision);
    const savedAct = Number(bonusAct?.act ?? bonusSession?.act);
    const savedType = String(bonusAct?.type ?? bonusSession?.type ?? '');
    const savedStatus = String(bonusAct?.status ?? bonusSession?.status ?? '');
    this.serverBonus = Number.isInteger(savedAct) && savedAct >= 0 && savedType
      ? { act: savedAct, type: savedType, status: savedStatus }
      : null;

    this.offerRoundRecovery(snapshot);
    this.offerBonusRecovery(snapshot);
  }

  /**
   * Indice del round corrente per i checkpoint TV (0-based).
   *
   * La fonte è la scaletta, come per il conteggio del vincitore: `round()` può
   * essere la fotografia di prima del refresh e spostare il checkpoint su un
   * altro round. L'unica eccezione è quando la scaletta è avanti rispetto al
   * server (round saltati senza riga sul server): lì il server scarta un
   * checkpoint con un indice diverso dal suo, quindi si usa il suo.
   */
  private tvRoundIndex(): number | null {
    const scheduleIndex = this.openRoundIndex();
    const serverIndex = this.serverRoundIndex;
    if (scheduleIndex == null) return serverIndex;
    if (serverIndex != null && serverIndex !== scheduleIndex) return serverIndex;
    return scheduleIndex;
  }

  private rememberServerRoundIndex(value: unknown): void {
    const index = Number(value);
    this.serverRoundIndex = Number.isInteger(index) && index >= 0 ? index : null;
  }

  /** Un round è ancora aperto sul server: la TV non lo dà per perso. */
  private offerRoundRecovery(snapshot: any): void {
    const status = String(snapshot?.status ?? '');
    const type = String(snapshot?.roundType ?? '');
    const deadline = Number(snapshot?.roundDeadlineAt ?? 0);
    const paused = snapshot?.paused === true;
    const pausedAt = Number(snapshot?.pausedAt ?? 0);
    // In pausa la deadline resta ferma e può essere già passata: il round è
    // comunque aperto finché la TV non lo riprende o lo chiude.
    const open = status === 'RUNNING' && !!type
      && (paused || (Number.isFinite(deadline) && deadline > this.reliability.serverNow()));

    this.rememberServerRoundIndex(Number(snapshot?.roundIndex));

    if (!open) {
      this.recoveredRound.set(null);
      this.recoveredPayload = null;
      this.recoveredQuizRoundStartId = '';
      this.recoveredTvCheckpoint = null;
      this.biglieResume.set(null);
      return;
    }
    if (this.currentMode() || this.bonusActive() || this.isSpinning() || this.showTypeReveal()) return;

    // Lo snapshot del server porta il payload come testo JSON: il mode deve
    // ricevere l'oggetto, altrimenti Musica riparte senza songs[] (round muto)
    // e Timeline senza le carte.
    const rawRecoveredPayload = snapshot.currentRound?.payload ?? snapshot.payload ?? null;
    this.recoveredPayload = this.parseRecoveredPayload(rawRecoveredPayload);
    this.recoveredQuizRoundStartId = type === 'QUIZ' ? String(snapshot.roundStartId ?? '') : '';
    this.recoveredSetteMezzoState = snapshot.setteMezzoState ?? null;
    // Solo un checkpoint del round corrente e della sua modalità: il server
    // scarta gli altri, ma uno stato estraneo non deve essere interpretato.
    const checkpoint = snapshot.tvCheckpoint?.state ? snapshot.tvCheckpoint : null;
    this.recoveredTvCheckpoint = checkpoint && String(checkpoint.mode ?? '') === type
      ? { type: type as GameModeType, value: checkpoint }
      : null;
    // Le Biglie non usano `mode.restore`: il componente legge lo stato da qui.
    this.biglieResume.set(type === 'BIGLIE' && this.recoveredTvCheckpoint
      ? this.recoveredTvCheckpoint.value.state ?? null
      : null);
    this.recoveredRound.set({
      type: type as GameModeType,
      label: this.getModeName(type),
      // Il tempo residuo è quello che c'era al momento della pausa, non quello
      // che scorre da allora.
      secondsLeft: paused && pausedAt > 0
        ? Math.max(0, Math.ceil((deadline - pausedAt) / 1000))
        : Math.max(0, Math.ceil((deadline - this.reliability.serverNow()) / 1000)),
      // Timeline ha le carte nel payload, Sette e Mezzo la mano sul server e gli
      // altri giochi un checkpoint TV della stessa modalità del round.
      resumable: (type === 'TIMELINE' && !!this.recoveredPayload)
        // Speed Rush tiene le corsie sul server: non serve un checkpoint in TV.
        || type === 'SPEED_RUSH'
        || this.recoveredTvCheckpoint?.type === type,
      paused,
    });
  }

  /**
   * Payload del round da riprendere. Il server lo consegna come testo JSON e,
   * dopo il giro nella colonna `json`, come testo JSON di un testo JSON: si
   * scarta l'involucro finché non resta l'oggetto. Con un solo parse Musica
   * ripartiva con songs[] vuoto (audio e titolo muti) e Timeline senza carte.
   */
  private parseRecoveredPayload(raw: unknown): any {
    let value: any = raw;
    for (let depth = 0; depth < 3 && typeof value === 'string'; depth++) {
      const text = value.trim();
      // Un involucro in più è a sua volta un testo JSON: comincia con `"`.
      if (!text.startsWith('{') && !text.startsWith('[') && !text.startsWith('"')) return null;
      try {
        value = JSON.parse(text);
      } catch {
        return null;
      }
    }
    return typeof value === 'string' ? null : value;
  }

  /**
   * La pausa TV vale anche per il server: senza questa chiamata la deadline
   * continuava a scorrere e il round poteva scadere durante la pausa.
   */
  private syncPauseToServer(paused: boolean): void {
    const gameId = this.currentGameId();
    if (!gameId) return;
    const call = paused
      ? this.gameService.pauseRound(gameId)
      : this.gameService.resumeRound(gameId);
    call.subscribe({ error: () => { /* Senza rete la pausa locale resta. */ } });
  }

  /**
   * Ripete l'ultimo stato del round o del bonus in scena. Lo usano la ripresa e
   * il rientro di un telefono: chi non ha visto gli annunci ritrova subito
   * gioco e fase, senza aspettare il prossimo tick.
   */
  private republishLiveState(): void {
    const gameId = this.currentGameId();
    if (!gameId) return;

    if (this.bonusActive()) {
      const bonus = this.bonusType();
      const action = bonus ? BONUS_STATE_ACTIONS[bonus] : null;
      const state = action ? this.ws.lastStateFor(gameId, action) : null;
      if (state) this.ws.broadcastStatus(gameId, state);
      return;
    }

    // Dopo un refresh in pausa il round non è ancora a schermo, ma lo stato
    // salvato basta a far ritrovare il gioco a chi rientra.
    const pending = this.recoveredRound();
    const mode = this.currentMode();
    // Durante il reveal di Indovina chi si ripete l'esito con la soluzione:
    // un telefono rientrato deve ritrovare foto, nome e squadra.
    if (mode?.type === 'IMAGE_BLUR' && mode.isRevealed?.() && this.showQuestion()) {
      this.broadcastImageBlurReveal(mode);
      return;
    }
    const type = mode
      ? (this.showQuestion() ? mode.type : null)
      : (this.isPaused() && pending?.paused ? pending.type : null);
    if (!type) return;
    const action = ROUND_STATE_ACTIONS[type];
    const state = action ? this.ws.lastStateFor(gameId, action) : null;
    if (state) this.ws.broadcastStatus(gameId, state);
  }

  async resumeRecoveredRound(): Promise<void> {
    const pending = this.recoveredRound();
    const payload = this.recoveredPayload;
    const stored = this.recoveredTvCheckpoint;
    const tvCheckpoint = stored && stored.type === pending?.type ? stored.value : null;
    if (!pending?.resumable) return;

    if (pending.type === 'QUIZ') {
      try {
        const summary = await firstValueFrom(this.gameService.quizAnswers(this.currentGameId()));
        if (summary?.recoveryBlocked === 'legacy-quiz-state') {
          alert('Quiz precedente non verificabile: i voti salvati sono conservati, ma non è sicuro riprendere. Chiudi il round dalla regia.');
          return;
        }
        if (this.recoveredRound() !== pending) return;
        if (!summary || !this.recoveredQuizRoundStartId
            || (summary.roundStartId && summary.roundStartId !== this.recoveredQuizRoundStartId)) {
          throw new Error('Identità del round Quiz non verificabile');
        }
      } catch {
        alert('Ripresa Quiz non verificata: controlla il server e riprova dalla regia.');
        return;
      }
    }

    if (pending.paused) {
      try {
        // Prima si toglie la pausa sul server, poi la TV riparte: così il
        // timer locale non corre contro una deadline ancora ferma.
        await firstValueFrom(this.gameService.resumeRound(this.currentGameId()));
      } catch {
        alert('Ripresa del round non confermata: verifica lo stato del server.');
        return;
      }
    }

    this.recoveredRound.set(null);
    this.showQuestion.set(true);
    this.phase.set('QUESTION');
    // Un round ripreso dopo un refresh non rifà l'introduzione: si rientra
    // direttamente nella fase di gioco, con il tempo che era rimasto.
    this.stage.cancel();
    this.clearStageOverlays();
    // Il verdetto del round riparte da dove era: i punti giocati prima del
    // refresh contano ancora per il tema della TV.
    this.roundScoring = true;
    // Stessa fonte del salvataggio: la scaletta. L'indice dello snapshot può
    // essere indietro (round saltati con AVANTI), e cercherebbe i punti sotto
    // un altro round.
    this.restoreRoundPoints(this.openRoundIndex());
    // Il round riprende: Arena torna capace di chiudersi e di contare i punti.
    this.arenaFinished = false;
    this.speedRushFinished = false;
    if (pending.type === 'ARENA') this.beginRoundScoring();

    const category = String(payload?.category ?? '').trim();
    const found = this.allCategories().find(
      (row) => String(row.name).trim().toLowerCase() === category.toLowerCase(),
    );
    if (found) this.selectedCategoryId.set(found.id);

    const mode = this.gameModeService.createMode({
      ...this.buildModeConfig(pending.type, payload, this.bonusPlayers(), this.recoveredQuizRoundStartId),
    });
    this.currentMode.set(mode);
    this.audioService.setActBed(this.currentActNumber());
    this.audioService.setGameBed(mode.type);
    this.timer.set(pending.secondsLeft);
    if (this.roundClockApplies(mode)) this.audioService.startClock(pending.secondsLeft);
    this.startRoundSuspense(mode.type);
    if (mode.restore) {
      try {
        // Una mano del bonus Sette e Mezzo non è un tavolo di sette-e-mezzo.
        const restoreHand = String(this.recoveredSetteMezzoState?.type ?? '') === 'SETTE_E_MEZZO'
          ? null
          : this.recoveredSetteMezzoState;
        await mode.restore(pending.secondsLeft, tvCheckpoint ?? restoreHand);
      } catch {
        // Checkpoint non valido: si torna al pannello, senza lasciare la TV
        // su un round vuoto che nessuno potrebbe più chiudere.
        this.gameModeService.cleanup();
        this.currentMode.set(null);
        this.phase.set('IDLE');
        this.showQuestion.set(false);
        this.audioService.stopClock();
        this.audioService.stopSuspense();
        this.recoveredRound.set(pending);
        alert('Round non ripristinabile: chiudi il round o riprova dalla regia.');
        return;
      }
    } else await mode.start();
    if (mode.type === 'IMAGE_BLUR' && mode.isRevealed?.()) {
      // NF-06: ricarica TV nel reveal, si riprende con foto nitida e nome e il
      // tempo del reveal riparte da capo.
      this.startImageBlurReveal(mode);
    }
    if (pending.paused) {
      this.ws.broadcastStatus(this.currentGameId(), { action: WsAction.GAME_RESUMED });
    }
    // Il round è appena stato ricostruito: lo stato torna ai telefoni.
    this.republishLiveState();
    this.cdr.detectChanges();
  }

  /**
   * Chiude sul server il round che questa TV non ha ripreso, così il
   * successivo non parte con un indice sfasato.
   */
  closeRecoveredRound(advance = false): void {
    if (!this.recoveredRound()) return;
    // Il round non ripreso si chiude qui: il conteggio del vincitore muore con lui.
    this.settleRoundWinner();
    this.recoveredRound.set(null);
    this.recoveredPayload = null;
    this.recoveredSetteMezzoState = null;
    this.recoveredTvCheckpoint = null;
    this.biglieResume.set(null);
    this.reliability.saveSetteMezzoState(null);
    this.gameService.closeRound(this.currentGameId(), 'recovered').subscribe({
      next: () => {
        if (advance) void this.startNewRound();
      },
      error: () => alert('Chiusura del round non confermata: verifica lo stato del server prima di continuare.'),
    });
  }
}
