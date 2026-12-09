

import {Component, OnInit, OnDestroy, signal, computed, inject, Input, Output, EventEmitter, ChangeDetectionStrategy} from '@angular/core';
import {CommonModule} from '@angular/common';
import {trigger, transition, style, animate, keyframes} from '@angular/animations';
import {LeaderboardService, PlayerScore} from '../../../../core/services/leaderboard.service';
import {AudioService} from '../../../../core/services/audio.service';
import {PlayerAvatarService} from '../../../../core/services/player-avatar.service';
import {ThemeService} from '../../../../core/services/theme.service';
import {
  buildFilmStories,
  gameMomentLabel,
  roundMomentLabel,
  type FilmGameMoment,
  type FilmRoundMoment,
  type FilmStory,
  type RoundScoreHistory,
} from './leaderboard-film';
import {buildPaperConfetti} from './paper-confetti';

@Component({
  selector: 'app-leaderboard-detailed',
  standalone: true,
  imports: [CommonModule],
  animations: [
    trigger('spotlightEnter', [
      transition(':enter', [
        style({opacity: 0, transform: 'scale(0.3) rotateY(90deg)'}),
        animate('1200ms cubic-bezier(0.68, -0.55, 0.265, 1.55)',
          style({opacity: 1, transform: 'scale(1) rotateY(0)'}))
      ])
    ]),
    trigger('explosionEnter', [
      transition(':enter', [
        animate('2000ms cubic-bezier(0.68, -0.55, 0.265, 1.55)', keyframes([
          style({opacity: 0, transform: 'scale(0) rotate(-180deg)', offset: 0}),
          style({transform: 'scale(1.3) rotate(15deg)', offset: 0.6}),
          style({opacity: 1, transform: 'scale(1) rotate(0deg)', offset: 1})
        ]))
      ])
    ]),
    trigger('fadeIn', [
      transition(':enter', [
        style({opacity: 0}),
        animate('600ms', style({opacity: 1}))
      ])
    ])
  ],
  templateUrl: './leaderboard-detailed.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./leaderboard-detailed.component.css', 'restyle.css']
})
export class LeaderboardDetailed implements OnInit, OnDestroy {
  private destroyed = false;
  private leaderboard = inject(LeaderboardService);
  private audio = inject(AudioService);
  readonly avatars = inject(PlayerAvatarService);
  readonly theme = inject(ThemeService);

  @Output() onComplete = new EventEmitter<void>();

  /** Storico server della partita: la TV lo passa quando apre la dettagliata. */
  @Input() set roundScores(history: RoundScoreHistory | null | undefined) {
    this.stories.set(buildFilmStories(history?.rounds));
  }

  allPlayers = signal<PlayerScore[]>([]);
  currentPlayer = signal<PlayerScore | null>(null);
  revealedCount = signal(0);
  totalPlayers = signal(0);
  readonly stories = signal<Map<string, FilmStory>>(new Map());
  readonly currentStory = computed(() => {
    const player = this.currentPlayer();
    return player ? this.stories().get(player.playerName) ?? null : null;
  });
  /** Posizione che sta per entrare in scena: il preavviso è parte del film. */
  readonly podiumSoon = signal<number | null>(null);
  /** Ritagli di carta della scena: fissi, così il test li conta uno per uno. */
  readonly paperConfetti = buildPaperConfetti();
  /** Posto che ha appena fatto cadere i coriandoli, null quando cambia la scena. */
  readonly confettiAt = signal<number | null>(null);

  ngOnInit() {
    
    const players = this.leaderboard.getLeaderboard();

    if (players.length === 0) {
      console.warn('⚠️ Nessun giocatore');
      setTimeout(() => { if (!this.destroyed) this.onComplete.emit(); }, 1000);
      return;
    }

    this.allPlayers.set([...players].reverse());
    this.totalPlayers.set(players.length);
    this.animateReveal();
  }

  ngOnDestroy(): void {
    // Chiusa la scena, il film non deve più suonare né annunciare la fine.
    this.destroyed = true;
  }

  private async animateReveal() {
    const startedAt = Date.now();
    const players = this.allPlayers();

    for (let i = 0; i < players.length; i++) {
      if (this.destroyed) return;
      const player = players[i];

      // Dopo le Arene il podio non si svela di colpo: un cartello annuncia chi
      // sta per entrare, poi la storia della squadra prende il suo tempo.
      // N-15: dopo il quarantesimo round il film parte dal quinto posto: anche
      // il 5° e il 4° hanno il loro timbro, non solo il podio.
      if (i > 0 && players.length > 5 && player.position <= 5) {
        this.podiumSoon.set(player.position);
        await new Promise(resolve => setTimeout(resolve, 1600));
        if (this.destroyed) return;
        this.podiumSoon.set(null);
      }

      this.currentPlayer.set(player);
      this.revealedCount.set(i + 1);

      // Rullo e festeggiamento solo quando il gradino del podio è scoperto:
      // lieve al terzo, medio con botticelle al secondo, pieno al primo.
      if (player.position <= 3) {
        this.audio.playPodiumReveal(player.position);
      } else if (player.position <= 5) {
        this.audio.playRankReveal(player.position);
      } else {
        this.audio.playTick();
      }

      // N-15: i coriandoli di carta cadono quando entra il quinto e il quarto
      // posto, cioè quando la sala capisce che il podio è questione di poco.
      const confetti = this.paperConfettiFor(player.position);

      const delay = this.getDelay(player.position);
      await new Promise(resolve => setTimeout(resolve, delay));
      if (this.destroyed) return;
      if (confetti) this.confettiAt.set(null);
    }

    // F-12/Q-05: almeno 30 secondi di permanenza, anche con poche squadre.
    if (this.destroyed) return;
    const remaining = Math.max(1000, 30_000 - (Date.now() - startedAt));
    await new Promise(resolve => setTimeout(resolve, remaining));
    if (this.destroyed) return;
    this.leaderboard.rememberRanks();
    this.onComplete.emit();
  }

  roundLabel(moment: FilmRoundMoment): string {
    return roundMomentLabel(moment);
  }

  gameLabel(moment: FilmGameMoment): string {
    return gameMomentLabel(moment);
  }

  comebackLabel(comeback: number): string {
    return comeback > 0 ? `+${comeback}` : '—';
  }

  /**
   * Coriandoli solo dal quinto e dal quarto posto, e solo quando c'è davvero un
   * quinto posto: con quattro squadre il podio è già tutto e non c'è sorpresa.
   */
  paperConfettiFor(position: number): boolean {
    const fires = this.totalPlayers() > 5 && (position === 4 || position === 5);
    if (fires) this.confettiAt.set(position);
    return fires;
  }

  private getDelay(position: number): number {
    if (position > 5) return 1100;
    if (position === 5) return 2400;
    if (position === 4) return 2800;
    if (position === 3) return 2600;
    if (position === 2) return 3000;
    if (position === 1) return 3600;

    return 1500;
  }

}
