import { GameModeType } from '../../shared/models/game-mode-type';
import { RoundManagerService } from './round-manager.service';

const PLAYABLE_TYPES: GameModeType[] = [
  'QUIZ',
  'WHEEL_OF_FORTUNE',
  'MUSIC',
  'IMAGE_BLUR',
  'ARENA',
  'TIMELINE',
  'BOMBA',
  'SPEED_RUSH',
  'TENNIS_BATTLE',
  'TIME_BUZZER',
  'ULTIMA_SPIAGGIA',
  'AZZARDO',
  'BIGLIE',
];

const REALTIME_TYPES: GameModeType[] = ['BOMBA', 'ARENA', 'SPEED_RUSH', 'TENNIS_BATTLE', 'BIGLIE'];

describe('RoundManagerService', () => {
  let service: RoundManagerService;

  beforeEach(() => {
    localStorage.clear();
    service = new RoundManagerService();
  });

  it('RIGIOCA ROUND riapre l’ultimo round senza spostare il cursore', () => {
    const types: GameModeType[] = [];
    for (let i = 0; i < 3; i++) {
      const type = service.startNewRound();
      types.push(type);
      service.completeRound(type);
    }
    expect(service.getCurrentRound()).toBe(3);
    expect(service.currentRoundType()).toBe(types[2]);
    expect(service.isCurrentRoundCompleted()).toBe(true);

    expect(service.reopenCurrentRound()).toBe(types[2]);

    expect(service.getCurrentRound()).toBe(3);
    expect(service.currentRoundType()).toBe(types[2]);
    expect(service.isCurrentRoundCompleted()).toBe(false);
  });

  it('ROUND INDIETRO torna al round precedente e lo riapre', () => {
    const types: GameModeType[] = [];
    for (let i = 0; i < 3; i++) {
      const type = service.startNewRound();
      types.push(type);
      service.completeRound(type);
    }

    expect(service.stepBackRound()).toBe(types[1]);
    expect(service.getCurrentRound()).toBe(2);
    expect(service.currentRoundType()).toBe(types[1]);
    expect(service.isCurrentRoundCompleted()).toBe(false);

    // Al primo round non si torna indietro.
    service.restoreRound(1);
    expect(service.stepBackRound()).toBeNull();
    expect(service.getCurrentRound()).toBe(1);
  });

  it('should start from round zero', () => {
    expect(service.getCurrentRound()).toBe(0);
    expect(service.getTotalRounds()).toBe(40);
    // Il cursore è a 0, ma la serata è già «round 1»: TV e telefono devono
    // mostrare lo stesso numero fin dalla lobby.
    expect(service.getProgress()).toEqual({ percentage: 2.5, text: '1/40' });
    expect(service.shouldShowLeaderboard()).toBeNull();
    expect(service.isGameOver()).toBe(false);
  });

  it('il test locale apre il gioco scelto anche fuori scaletta', () => {
    expect(service.startNewRound('BIGLIE')).toBe('BIGLIE');
    expect(service.getCurrentRound()).toBe(1);
    expect(service.startNewRound('QUIZ')).toBe('QUIZ');
    expect(service.getProgress().text).toBe('2/40');
  });

  it('la scaletta ridotta della simulazione gioca ogni gioco una volta, Biglie comprese', () => {
    // F-02: la partita a un round per gioco saltava le Biglie, che restavano
    // fuori da ogni modalità di prova.
    service.enableSimulation();
    const types: GameModeType[] = [];
    for (let i = 0; i < service.getTotalRounds(); i++) types.push(service.startNewRound());

    expect(types).toContain('BIGLIE');
    expect(types).toHaveLength(PLAYABLE_TYPES.length);
    expect(new Set(types).size).toBe(PLAYABLE_TYPES.length);
    for (const type of PLAYABLE_TYPES) expect(types).toContain(type);
  });

  it('la serata di prova fa un giro di 13 giochi con cinque bonus dentro', () => {
    service.enableProva();
    expect(service.getTotalRounds()).toBe(13);

    const types: GameModeType[] = [];
    const bonuses: Array<[number, string]> = [];
    for (let i = 0; i < service.getTotalRounds(); i++) {
      const type = service.startNewRound();
      types.push(type);
      service.completeRound(type);
      const bonus = service.bonusAfterRound();
      if (bonus) bonuses.push([service.getCurrentRound(), bonus]);
    }

    expect(types).toHaveLength(PLAYABLE_TYPES.length);
    expect(new Set(types).size).toBe(PLAYABLE_TYPES.length);
    for (const type of PLAYABLE_TYPES) expect(types).toContain(type);
    expect(bonuses).toEqual([
      [3, 'KARAOKE'],
      [5, 'SETTE_E_MEZZO'],
      [8, 'CACCIA'],
      [10, 'CAVALLO'],
      [12, 'CASINO'],
    ]);
    expect(service.isGameOver()).toBe(true);
  });

  it('la serata di prova mette i cinque bonus in ordine e ognuno in un atto suo', () => {
    service.enableProva();

    const attesi = [
      { round: 3, type: 'KARAOKE' },
      { round: 5, type: 'SETTE_E_MEZZO' },
      { round: 8, type: 'CACCIA' },
      { round: 10, type: 'CAVALLO' },
      { round: 12, type: 'CASINO' },
    ] as const;
    const trovati: Array<{ round: number; type: string; atto: number }> = [];
    const giochi: GameModeType[] = [];

    for (let i = 0; i < service.getTotalRounds(); i++) {
      const type = service.startNewRound();
      giochi.push(type);
      service.completeRound(type);
      const bonus = service.bonusAfterRound();
      if (bonus) {
        trovati.push({
          round: service.getCurrentRound(),
          type: bonus,
          atto: service.bonusActIndex(),
        });
      }
    }

    expect(trovati.map(({ round, type }) => ({ round, type }))).toEqual(attesi);
    // Ogni bonus ha un atto diverso: il segno di «già chiuso» non si confonde.
    expect(new Set(trovati.map(({ atto }) => atto)).size).toBe(5);
    expect(trovati.map(({ atto }) => atto)).toEqual([0, 1, 2, 3, 4]);
    // Dopo la Caccia (round 8) arriva un gioco tranquillo, non uno in tempo reale.
    expect(giochi[8]).toBe('TIMELINE');
  });

  it('la serata di prova mostra la rapida al 4 e al 10, la dettagliata al 7 e al 13', () => {
    service.enableProva();
    const seen: Array<[number, string | null]> = [];
    for (let i = 0; i < 13; i++) {
      service.startNewRound();
      seen.push([service.getCurrentRound(), service.shouldShowLeaderboard()]);
    }

    expect(seen.filter(([, type]) => type)).toEqual([
      [4, 'QUICK'],
      [7, 'DETAILED'],
      [10, 'QUICK'],
      [13, 'DETAILED'],
    ]);
    expect(service.isActEnd()).toBe(false);
  });

  it('should always draw a playable game type', () => {
    for (let i = 0; i < 40; i++) {
      expect(PLAYABLE_TYPES).toContain(service.extractGameType());
      service.startNewRound();
    }
  });

  it('should never replay a whole act and should vary the act openers', () => {
    const types: GameModeType[] = [];
    for (let i = 0; i < 40; i++) types.push(service.startNewRound());

    const acts = [0, 1, 2, 3, 4].map((act) => types.slice(act * 8, act * 8 + 8));

    // Q-04: nuove aperture concordate. L'atto 1 apre con Musica per non
    // affiancare due giochi a prenotazione (Musica e Ruota).
    expect(acts.map((act) => act[0])).toEqual([
      'MUSIC', 'AZZARDO', 'QUIZ', 'AZZARDO', 'TIMELINE',
    ]);
    for (let i = 1; i < acts.length; i++) {
      expect(acts[i]).not.toEqual(acts[i - 1]);
    }
  });

  it('should never schedule two realtime games back to back', () => {
    const types: GameModeType[] = [];
    for (let i = 0; i < 40; i++) {
      types.push(service.startNewRound());
    }

    for (let i = 1; i < types.length; i++) {
      const bothRealtime = REALTIME_TYPES.includes(types[i]) && REALTIME_TYPES.includes(types[i - 1]);
      expect(bothRealtime).toBe(false);
    }
  });

  it('should never schedule two booking games back to back', () => {
    const booking: GameModeType[] = ['MUSIC', 'IMAGE_BLUR', 'WHEEL_OF_FORTUNE'];
    const types: GameModeType[] = [];
    for (let i = 0; i < 40; i++) types.push(service.startNewRound());

    for (let i = 1; i < types.length; i++) {
      expect(booking.includes(types[i]) && booking.includes(types[i - 1])).toBe(false);
    }
  });

  it('gioca Timeline negli atti 2, 4 e 5 e lascia il Quiz all atto 1', () => {
    const types: GameModeType[] = [];
    for (let i = 0; i < 40; i++) types.push(service.startNewRound());

    const timelineRounds = types
      .map((type, index) => (type === 'TIMELINE' ? index + 1 : null))
      .filter((round): round is number => round !== null);

    expect(timelineRounds).toEqual([14, 30, 33]);
    expect(types.slice(0, 8).filter((type) => type === 'TIMELINE')).toHaveLength(0);
    expect(types[5]).toBe('QUIZ');
  });

  it('should play the wheel twice and close with the arena', () => {
    const types: GameModeType[] = [];
    for (let i = 0; i < 40; i++) types.push(service.startNewRound());

    expect(types.filter((type) => type === 'WHEEL_OF_FORTUNE')).toHaveLength(2);
    expect(types[39]).toBe('ARENA');
  });

  it('should close acts 1, 2 and 4 with Ultima spiaggia and acts 3 and 5 with Arena', () => {
    const types: GameModeType[] = [];
    for (let i = 0; i < 40; i++) types.push(service.startNewRound());

    expect(types[7]).toBe('ULTIMA_SPIAGGIA');
    expect(types[15]).toBe('ULTIMA_SPIAGGIA');
    expect(types[22]).toBe('ULTIMA_SPIAGGIA');
    expect(types[23]).toBe('ARENA');
    expect(types[31]).toBe('ULTIMA_SPIAGGIA');
    expect(types[38]).toBe('ULTIMA_SPIAGGIA');
    expect(types[39]).toBe('ARENA');
    expect(types.filter((type) => type === 'ULTIMA_SPIAGGIA')).toHaveLength(5);
  });

  it('should show a quick leaderboard mid-act and a detailed one at the end of the act', () => {
    for (let i = 0; i < 4; i++) service.startNewRound();
    expect(service.shouldShowLeaderboard()).toBe('QUICK');

    for (let i = 0; i < 4; i++) service.startNewRound();
    expect(service.shouldShowLeaderboard()).toBe('DETAILED');
    expect(service.isActEnd()).toBe(true);
  });

  it('plays each bonus inside its act, at the round drawn for that act', () => {
    const expected: string[] = [
      'KARAOKE',
      'SETTE_E_MEZZO',
      'CACCIA',
      'CAVALLO',
      'CASINO',
    ];
    // Tre round dentro l'atto: né l'apertura, né la classifica di fine atto.
    const slots = expected.map((type, act) => ({ act, type, round: act * 8 + 3 }));

    expected.forEach((bonus, act) => {
      localStorage.setItem(
        'roundProgress',
        JSON.stringify({
          totalRounds: 40,
          currentRound: act * 8 + 3,
          completedRounds: [],
          nextRoundType: null,
          bonusSlots: slots,
          bonusSeed: 1,
        })
      );
      const restarted = new RoundManagerService();
      expect(restarted.bonusAfterRound()).toBe(bonus);
      expect(restarted.bonusActIndex()).toBe(act);
    });

    localStorage.setItem(
      'roundProgress',
      JSON.stringify({
        totalRounds: 40,
        currentRound: 4,
        completedRounds: [],
        nextRoundType: null,
        bonusSlots: slots,
        bonusSeed: 1,
      })
    );
    expect(new RoundManagerService().bonusAfterRound()).toBeNull();
  });

  it('should keep the horse out of the round deck and play it as a bonus', () => {
    const types: GameModeType[] = [];
    for (let i = 0; i < 40; i++) types.push(service.startNewRound());

    expect(types.filter((type) => (type as string) === 'CAVALLO')).toHaveLength(0);
    expect(types.filter((type) => type === 'QUIZ')).toHaveLength(5);
    expect(types.filter((type) => type === 'TIME_BUZZER')).toHaveLength(2);
    expect(types.filter((type) => type === 'ULTIMA_SPIAGGIA')).toHaveLength(5);
    expect(types.filter((type) => type === 'AZZARDO')).toHaveLength(2);
    expect(types.filter((type) => type === 'BOMBA')).toHaveLength(2);
  });

  it('should respect the agreed mix of games across the 40 rounds', () => {
    const types: GameModeType[] = [];
    for (let i = 0; i < 40; i++) types.push(service.startNewRound());

    expect(types.filter((type) => type === 'QUIZ')).toHaveLength(5);
    expect(types.filter((type) => type === 'MUSIC')).toHaveLength(4);
    expect(types.filter((type) => type === 'AZZARDO')).toHaveLength(2);
    expect(types.filter((type) => type === 'ARENA')).toHaveLength(2);
    expect(types.filter((type) => type === 'BOMBA')).toHaveLength(2);
    expect(types.filter((type) => type === 'IMAGE_BLUR')).toHaveLength(3);
    expect(types.filter((type) => type === 'BIGLIE')).toHaveLength(4);
    expect(types.filter((type) => type === 'TIMELINE')).toHaveLength(3);
    expect(types.filter((type) => type === 'WHEEL_OF_FORTUNE')).toHaveLength(2);
    expect(types.filter((type) => type === 'SPEED_RUSH')).toHaveLength(3);
    expect(types.filter((type) => type === 'TIME_BUZZER')).toHaveLength(2);
    expect(types.filter((type) => type === 'TENNIS_BATTLE')).toHaveLength(3);
    expect(types.filter((type) => type === 'ULTIMA_SPIAGGIA')).toHaveLength(5);
  });

  it('should play the four Biglie races as separate rounds', () => {
    const types: GameModeType[] = [];
    for (let i = 0; i < 40; i++) types.push(service.startNewRound());

    const races = types
      .map((type, index) => (type === 'BIGLIE' ? index + 1 : null))
      .filter((round): round is number => round !== null);

    expect(races).toEqual([11, 22, 28, 38]);
    for (let i = 1; i < races.length; i++) {
      expect(races[i] - races[i - 1]).toBeGreaterThan(1);
    }
  });

  it('should track how many times each mode has been played', () => {
    service.completeRound('QUIZ');
    service.completeRound('QUIZ');
    service.completeRound('ARENA');

    expect(service.getRoundStats().distribution).toEqual({ QUIZ: 2, ARENA: 1 });
  });

  it('should refuse to start a round once the game is over', () => {
    for (let i = 0; i < 40; i++) service.startNewRound();

    expect(service.isGameOver()).toBe(true);
    expect(() => service.startNewRound()).toThrowError('Tutti i round completati!');
  });

  it('should reset the progress', () => {
    service.startNewRound();

    service.resetGame();

    expect(service.getCurrentRound()).toBe(0);
    expect(localStorage.getItem('roundProgress')).toBeNull();
  });
});
