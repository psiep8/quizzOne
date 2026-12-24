import { Injectable, signal } from '@angular/core';
import { GameModeType } from '../../shared/models/game-mode-type';
import { BonusType } from '../../shared/models/bonus-type';
import {
  ACT_DECKS,
  bonusForRound,
  DETAILED_LEADERBOARD_ROUNDS,
  planBonusSlots,
  PROVA_BONUS_SLOTS,
  PROVA_DECK,
  PROVA_DETAILED_LEADERBOARD_ROUNDS,
  PROVA_QUICK_LEADERBOARD_ROUNDS,
  QUICK_LEADERBOARD_ROUNDS,
  ROUNDS_PER_ACT,
  TOTAL_ROUNDS,
  type BonusSlot,
} from '../../shared/schedule';

export interface RoundConfig {
  totalRounds: number;
  currentRound: number;
  completedRounds: GameModeType[];
  nextRoundType: GameModeType | null;
  /** Dove cadono i cinque bonus in questa serata: round e tipo, atto per atto. */
  bonusSlots: BonusSlot[];
  /** Seme che ha scelto gli slot: un refresh non li sposta. */
  bonusSeed: number;
}

const STORAGE_KEY = 'roundProgress';

/**
 * Scaletta della simulazione: un round per ogni gioco, senza i doppioni
 * della serata vera e senza classifiche automatiche. È attiva solo con
 * `?sim=1` e serve a provare il flusso completo in pochi minuti.
 */
const SIMULATION_DECK: GameModeType[] = [
  'QUIZ',
  'MUSIC',
  'IMAGE_BLUR',
  'WHEEL_OF_FORTUNE',
  'TIMELINE',
  'TIME_BUZZER',
  'BOMBA',
  'TENNIS_BATTLE',
  'ULTIMA_SPIAGGIA',
  'AZZARDO',
  'ARENA',
  'SPEED_RUSH',
  'BIGLIE',
];

/**
 * Gestisce l'avanzamento della partita: quanti round mancano, quale modalità
 * estrarre e quando interrompere il gioco per mostrare la classifica.
 * Lo stato viene salvato in `localStorage` per sopravvivere a un refresh della TV.
 */
@Injectable({ providedIn: 'root' })
export class RoundManagerService {
  private simulation = false;
  private prova = false;
  private roundConfig = signal<RoundConfig>({
    totalRounds: TOTAL_ROUNDS,
    currentRound: 0,
    completedRounds: [],
    nextRoundType: null,
    bonusSlots: [],
    bonusSeed: 0,
  });

  constructor() {
    this.loadProgress();
    if (!this.roundConfig().bonusSlots.length && !this.simulation) this.rollBonusSlots();
  }

  /**
   * Nuova disposizione dei bonus: un seme nuovo per ogni serata. Il reset non
   * scrive subito: il progresso torna al primo salvataggio del round.
   */
  private rollBonusSlots(persist = true): void {
    const bonusSeed = Math.floor(Math.random() * 0xffffffff) >>> 0;
    this.roundConfig.update((config) => ({
      ...config,
      bonusSeed,
      bonusSlots: planBonusSlots(bonusSeed),
    }));
    if (persist) this.saveProgress();
  }

  /** La scaletta ridotta (`?sim=1`) non aspetta le presenze reali. */
  isSimulation(): boolean {
    return this.simulation;
  }

  /** Attiva la scaletta ridotta della simulazione (`?sim=1`). */
  enableSimulation(): void {
    this.simulation = true;
    this.prova = false;
    this.roundConfig.set({
      totalRounds: SIMULATION_DECK.length,
      currentRound: 0,
      completedRounds: [],
      nextRoundType: null,
      bonusSlots: [],
      bonusSeed: 0,
    });
    this.saveProgress();
  }

  /**
   * Attiva la serata di prova: giri completi di tutti i giochi, con i cinque
   * bonus dopo i round 3, 5, 8, 10 e 12. Le classifiche restano attive.
   */
  enableProva(): void {
    this.prova = true;
    this.simulation = false;
    this.roundConfig.set({
      totalRounds: PROVA_DECK.length,
      currentRound: 0,
      completedRounds: [],
      nextRoundType: null,
      bonusSlots: [...PROVA_BONUS_SLOTS],
      bonusSeed: 0,
    });
    this.saveProgress();
  }

  /** Tipo previsto dalla scaletta per l'indice 0-based indicato. */
  private typeAt(index: number): GameModeType {
    const round = Math.max(0, index);
    if (this.simulation) {
      return SIMULATION_DECK[Math.min(round, SIMULATION_DECK.length - 1)];
    }
    if (this.prova) {
      return PROVA_DECK[Math.min(round, PROVA_DECK.length - 1)];
    }
    const act = Math.min(ACT_DECKS.length - 1, Math.floor(round / ROUNDS_PER_ACT));
    const deck = ACT_DECKS[act];
    return deck[round % deck.length];
  }

  /** Tipo previsto dalla scaletta per il round corrente (indice 0-based). */
  extractGameType(): GameModeType {
    return this.typeAt(this.roundConfig().currentRound);
  }

  /** Tipo del round attualmente aperto (l'ultimo della scaletta), senza avanzare. */
  currentRoundType(): GameModeType | null {
    const config = this.roundConfig();
    if (config.currentRound <= 0) return null;
    return this.typeAt(config.currentRound - 1);
  }

  /** True se il round corrente risulta già chiuso nella scaletta. */
  isCurrentRoundCompleted(): boolean {
    const config = this.roundConfig();
    return config.currentRound > 0 && config.completedRounds.length >= config.currentRound;
  }

  /**
   * Riapre il round corrente per rigiocarlo: toglie la sua chiusura dalla
   * scaletta senza spostare il cursore. Restituisce il tipo da rigiocare.
   */
  reopenCurrentRound(): GameModeType | null {
    const config = this.roundConfig();
    if (config.currentRound <= 0) return null;
    this.roundConfig.set({
      ...config,
      completedRounds: config.completedRounds.slice(0, Math.max(0, config.currentRound - 1)),
      nextRoundType: null,
    });
    this.saveProgress();
    return this.typeAt(config.currentRound - 1);
  }

  /**
   * Sposta la scaletta al round precedente e lo riapre. Restituisce il tipo
   * del round da rigiocare, o null se si è già al primo round.
   */
  stepBackRound(): GameModeType | null {
    const config = this.roundConfig();
    if (config.currentRound <= 1) return null;
    const target = config.currentRound - 1;
    this.roundConfig.set({
      ...config,
      currentRound: target,
      completedRounds: config.completedRounds.slice(0, Math.max(0, target - 1)),
      nextRoundType: null,
    });
    this.saveProgress();
    return this.typeAt(target - 1);
  }

  /**
   * Apre il round successivo. `forcedType` è usato solo dal test locale della
   * regia: apre il gioco scelto anche se la scaletta è esaurita. In serata il
   * parametro non arriva mai e la scaletta resta l'unica fonte.
   */
  startNewRound(forcedType?: GameModeType): GameModeType {
    if (!forcedType && this.isGameOver()) throw new Error('Tutti i round completati!');

    const gameType = forcedType ?? this.extractGameType();

    this.roundConfig.update((config) => ({
      ...config,
      currentRound: config.currentRound + 1,
      nextRoundType: gameType,
    }));
    this.saveProgress();

    return gameType;
  }

  /**
   * Bonus previsto dopo il round appena concluso, se quel round è uno slot.
   *
   * I cinque bonus (Karaoke, Sette e Mezzo, Casino 5 manche, Cavallo di
   * Battaglia e Casino numero secco) sono sparsi dentro gli atti, uno per atto:
   * il seme sceglie in quale round interno cade, e la scelta resta per tutta la
   * serata. I punti entrano in classifica alla chiusura del bonus stesso.
   */
  /** Tipo del bonus chiuso o da chiudere per l'atto appena concluso. */
  bonusAfterRound(): BonusType | null {
    if (this.simulation) return null;
    const config = this.roundConfig();
    return bonusForRound(config.bonusSlots, config.currentRound)?.type ?? null;
  }

  /**
   * Atti i cui bonus tornano disponibili quando si riavvolge al round indicato
   * (0-based): l'atto del round bersaglio e tutti i successivi. Nella serata di
   * prova ogni bonus vive in un atto a sé, quindi si riaprono solo gli slot
   * che cadono dal round bersaglio in poi.
   */
  bonusActsToReopen(roundIndex: number): number[] {
    const firstRound = Math.max(1, Math.trunc(roundIndex) + 1 || 1);
    if (this.simulation) return [];
    if (this.prova) {
      return this.roundConfig().bonusSlots
        .filter((slot) => slot.round >= firstRound)
        .map((slot) => slot.act);
    }
    const firstAct = Math.min(
      ACT_DECKS.length - 1,
      Math.floor((firstRound - 1) / ROUNDS_PER_ACT),
    );
    return Array.from({ length: ACT_DECKS.length - firstAct }, (_, offset) => firstAct + offset);
  }

  /**
   * Atto del round appena concluso (0-based): il bonus vive dentro quell'atto,
   * quindi vale anche quando il round non è l'ultimo dei suoi otto.
   */
  bonusActIndex(): number {
    const round = this.roundConfig().currentRound;
    if (round <= 0) return -1;
    // Nella serata di prova ogni bonus è un atto a sé: l'indice identifica il
    // bonus già chiuso e non si scontra con quello del bonus dopo.
    if (this.prova) return PROVA_BONUS_SLOTS.findIndex((slot) => slot.round === round);
    return Math.min(ACT_DECKS.length - 1, Math.floor((round - 1) / ROUNDS_PER_ACT));
  }

  completeRound(gameType: GameModeType): void {
    this.roundConfig.update((config) => ({
      ...config,
      completedRounds: [...config.completedRounds, gameType],
      nextRoundType: null,
    }));
    this.saveProgress();
  }

  shouldShowLeaderboard(): 'QUICK' | 'DETAILED' | null {
    // La simulazione mostra i giochi senza classifiche automatiche: niente
    // classifiche automatiche che interromperebbero il flusso.
    if (this.simulation) return null;
    const round = this.roundConfig().currentRound;
    if (round === 0) return null;
    if (this.prova) {
      if (PROVA_DETAILED_LEADERBOARD_ROUNDS.includes(round as never)) return 'DETAILED';
      if (PROVA_QUICK_LEADERBOARD_ROUNDS.includes(round as never)) return 'QUICK';
      return null;
    }

    if (DETAILED_LEADERBOARD_ROUNDS.includes(round as never)) return 'DETAILED';
    if (QUICK_LEADERBOARD_ROUNDS.includes(round as never)) return 'QUICK';

    return null;
  }

  isGameOver(): boolean {
    const config = this.roundConfig();
    return config.currentRound >= config.totalRounds;
  }

  isActEnd(): boolean {
    // La prova non ha atti né pausa d'atto: ogni gioco è a sé.
    if (this.prova) return false;
    const round = this.roundConfig().currentRound;
    return round > 0 && round % ROUNDS_PER_ACT === 0;
  }

  /**
   * Ricostruisce l'avanzamento dallo stato autorevole del server.
   *
   * <p>Il server conosce l'indice dell'ultimo round aperto; la scaletta è
   * deterministica, quindi le modalità già giocate si ricavano dai mazzi. Una
   * TV nuova o un browser ripulito ripartono dallo stesso punto della serata.</p>
   */
  restoreRound(roundNumber: number): void {
    if (this.prova) {
      const target = Math.max(0, Math.min(PROVA_DECK.length, Math.trunc(roundNumber) || 0));
      this.roundConfig.set({
        totalRounds: PROVA_DECK.length,
        currentRound: target,
        completedRounds: PROVA_DECK.slice(0, target),
        nextRoundType: null,
        bonusSlots: [...PROVA_BONUS_SLOTS],
        bonusSeed: 0,
      });
      this.saveProgress();
      return;
    }

    if (this.simulation) {
      const target = Math.max(0, Math.min(SIMULATION_DECK.length, Math.trunc(roundNumber) || 0));
      this.roundConfig.set({
        totalRounds: SIMULATION_DECK.length,
        currentRound: target,
        completedRounds: SIMULATION_DECK.slice(0, target),
        nextRoundType: null,
        bonusSlots: [],
        bonusSeed: 0,
      });
      this.saveProgress();
      return;
    }

    const target = Math.max(0, Math.min(TOTAL_ROUNDS, Math.trunc(roundNumber) || 0));
    const completedRounds: GameModeType[] = [];
    for (let index = 0; index < target; index++) {
      const act = Math.min(ACT_DECKS.length - 1, Math.floor(index / ROUNDS_PER_ACT));
      const deck = ACT_DECKS[act];
      completedRounds.push(deck[index % deck.length]);
    }

    this.roundConfig.set({
      totalRounds: TOTAL_ROUNDS,
      currentRound: target,
      completedRounds,
      nextRoundType: null,
      // Un refresh o una TV nuova non spostano i bonus già sorteggiati.
      bonusSlots: this.roundConfig().bonusSlots,
      bonusSeed: this.roundConfig().bonusSeed,
    });
    this.saveProgress();
  }

  resetGame(): void {
    const testMode = this.simulation || this.prova;
    this.roundConfig.set({
      totalRounds: this.simulation
        ? SIMULATION_DECK.length
        : this.prova
          ? PROVA_DECK.length
          : TOTAL_ROUNDS,
      currentRound: 0,
      completedRounds: [],
      nextRoundType: null,
      bonusSlots: this.prova ? [...PROVA_BONUS_SLOTS] : [],
      bonusSeed: 0,
    });
    if (!testMode) localStorage.removeItem(STORAGE_KEY);
    else this.saveProgress();
    if (!testMode) this.rollBonusSlots(false);
  }

  getRoundStats() {
    const config = this.roundConfig();
    const distribution: Record<string, number> = {};

    for (const type of config.completedRounds) {
      distribution[type] = (distribution[type] ?? 0) + 1;
    }

    return {
      current: config.currentRound,
      total: config.totalRounds,
      completed: config.completedRounds.length,
      remaining: config.totalRounds - config.currentRound,
      distribution,
    };
  }

  getCurrentRound(): number {
    return this.roundConfig().currentRound;
  }

  getTotalRounds(): number {
    return this.roundConfig().totalRounds;
  }

  getProgress() {
    const config = this.roundConfig();
    // Prima del primo round il cursore è a 0, ma la serata è già «round 1»: TV
    // e telefono mostrano lo stesso numero (il telefono usava già questo minimo).
    const round = Math.max(1, config.currentRound);

    return {
      percentage: (round / config.totalRounds) * 100,
      text: `${round}/${config.totalRounds}`,
    };
  }

  private saveProgress(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.roundConfig()));
  }

  private loadProgress(): void {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved) as RoundConfig;
      // Una scaletta vecchia (es. 24 round) non deve trascinarsi dietro indici
      // fuori range: in quel caso si riparte puliti.
      if (parsed?.totalRounds !== TOTAL_ROUNDS) return;
      this.roundConfig.set({
        ...parsed,
        bonusSlots: Array.isArray(parsed.bonusSlots) ? parsed.bonusSlots : [],
        bonusSeed: Number(parsed.bonusSeed) || 0,
      });
    } catch {
      console.error('❌ Errore caricamento progresso');
    }
  }
}
