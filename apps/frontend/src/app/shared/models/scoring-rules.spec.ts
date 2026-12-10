import { describe, expect, it } from 'vitest';
import { WHEEL_MANCHE_POINTS } from './wheel-scoring';
import {
  BIGLIE_FIRST,
  BIGLIE_LAST,
  BONUS_CASINO_COLOR_POINTS,
  BONUS_CASINO_DOZEN_POINTS,
  BONUS_CASINO_NUMBER_POINTS,
  BONUS_SCORING,
  BOMBA_PEAK,
  CASINO_SPINS,
  IMAGE_BLUR_MANCHE_POINTS,
  MUSIC_FIRST_LISTEN_POINTS,
  MUSIC_GAME_MAX,
  MUSIC_GAME_MIN,
  MUSIC_ROUND_MAX,
  MUSIC_ROUND_MIN,
  MUSIC_WRONG_PENALTY,
  musicPointsFor,
  SCORING_RULES,
  SPEED_RUSH_FIRST,
  SPEED_RUSH_LAST,
  TENNIS_LOSS,
  TENNIS_WIN,
  TIMELINE_POSITION_POINTS,
  TIMELINE_POSITION_POINTS_BY_SIZE,
  timelinePointsFor,
  timelinePointsText,
  TIME_BUZZER_FIRST,
  TIME_BUZZER_LAST,
  TIME_BUZZER_PERFECT,
  scoringRuleFor,
} from './scoring-rules';

describe('regole dei punteggi', () => {
  it('Musica: 4 round da 5 manche, 200 per brano e malus −50', () => {
    expect(MUSIC_FIRST_LISTEN_POINTS).toBe(200);
    expect(MUSIC_WRONG_PENALTY).toBe(-50);
    expect(MUSIC_ROUND_MAX).toBe(1000);
    expect(MUSIC_ROUND_MIN).toBe(-250);
    expect(MUSIC_GAME_MAX).toBe(4000);
    expect(MUSIC_GAME_MIN).toBe(-1000);
    expect(musicPointsFor(1, true)).toBe(200);
    expect(musicPointsFor(2, true)).toBe(200);
    expect(musicPointsFor(1, false)).toBe(-50);
    expect(musicPointsFor(2, false)).toBe(-50);
    expect(SCORING_RULES.MUSIC.note).toContain('30 secondi');
    expect(SCORING_RULES.MUSIC.note).toContain('−50');
    expect(SCORING_RULES.MUSIC.note).toContain('−250');
    expect(SCORING_RULES.MUSIC.note).toContain('4000');
    expect(SCORING_RULES.MUSIC.note).not.toContain('750');
  });

  it('Indovina chi: quattro manche da 500, round da −2000 a +2000', () => {
    expect([...IMAGE_BLUR_MANCHE_POINTS]).toEqual([500, 500, 500, 500]);
    expect(IMAGE_BLUR_MANCHE_POINTS.reduce((a, b) => a + b, 0)).toBe(2000);
    expect(SCORING_RULES.IMAGE_BLUR.note).toContain('da −2000 a +2000');
  });

  it('Quiz: 1000 per round, penalità scalata dal tempo', () => {
    expect(SCORING_RULES.QUIZ.wrong).toContain('−1000');
    expect(SCORING_RULES.QUIZ.wrong).toContain('tempo');
    expect(SCORING_RULES.QUIZ.note).toContain('1000 punti in tutto');
    expect(SCORING_RULES.QUIZ.note).toContain('QuizService');
    expect(SCORING_RULES.QUIZ.note).not.toContain('−3000');
  });

  it('Ruota: due manche da 35 s, ±500 per manche, round ±1000', () => {
    expect(WHEEL_MANCHE_POINTS).toBe(500);
    expect(SCORING_RULES.WHEEL_OF_FORTUNE.correct).toContain('500');
    expect(SCORING_RULES.WHEEL_OF_FORTUNE.note).toContain('Due manche');
    expect(SCORING_RULES.WHEEL_OF_FORTUNE.note).toContain('1000');
  });

  it('Ultima spiaggia: la sbagliata costa il livello intero', () => {
    expect(SCORING_RULES.ULTIMA_SPIAGGIA.wrong).toContain('−100');
    expect(SCORING_RULES.ULTIMA_SPIAGGIA.note).not.toContain('resta a 0');
    expect(SCORING_RULES.ULTIMA_SPIAGGIA.note).toContain('più basso rimasto');
  });

  it('Timeline: 4, 6 e 8 posti hanno ognuno la sua tabella', () => {
    expect([...TIMELINE_POSITION_POINTS_BY_SIZE[4]]).toEqual([-200, -100, 0, 100, 200]);
    expect([...TIMELINE_POSITION_POINTS_BY_SIZE[6]]).toEqual([-200, -100, -50, 0, 100, 200, 300]);
    expect([...TIMELINE_POSITION_POINTS_BY_SIZE[8]]).toEqual([-200, -200, -100, -50, 0, 100, 200, 300, 400]);
    expect([...TIMELINE_POSITION_POINTS]).toEqual([-200, -200, -100, -50, 0, 100, 200, 300, 400]);
    expect(timelinePointsFor(4, 4)).toBe(200);
    expect(timelinePointsFor(6, 6)).toBe(300);
    expect(timelinePointsFor(8, 8)).toBe(400);
    expect(timelinePointsFor(0, 4)).toBe(-200);
    expect(timelinePointsText(4)).toContain('4 → +200');
    expect(SCORING_RULES.TIMELINE.note).toContain('atto 2');
    expect(SCORING_RULES.TIMELINE.note).toContain('atto 4');
    expect(SCORING_RULES.TIMELINE.note).toContain('atto 5');
    expect(SCORING_RULES.TIMELINE.note).toContain('+400');
    expect(SCORING_RULES.TIMELINE.note).toContain('−200');
  });

  it('Time Buzzer: 300 al primo, −200 all’ultimo, 600 col tempo perfetto', () => {
    expect(TIME_BUZZER_FIRST).toBe(300);
    expect(TIME_BUZZER_LAST).toBe(-200);
    expect(TIME_BUZZER_PERFECT).toBe(600);
    expect(SCORING_RULES.TIME_BUZZER.note).not.toContain('elimin');
  });

  it('Bomba: solo malus, picco −500 e malus proporzionale alle bombe rimaste', () => {
    expect(BOMBA_PEAK).toBe(-500);
    expect(SCORING_RULES.BOMBA.correct).toContain('0');
    expect(SCORING_RULES.BOMBA.note).toContain('−500');
    expect(SCORING_RULES.BOMBA.note).toContain('bombe rimaste');
  });

  it('Speed Rush, Biglie e Tennis usano le nuove costanti', () => {
    expect([SPEED_RUSH_FIRST, SPEED_RUSH_LAST]).toEqual([800, -400]);
    expect([BIGLIE_FIRST, BIGLIE_LAST]).toEqual([500, -400]);
    expect([TENNIS_WIN, TENNIS_LOSS]).toEqual([300, -200]);
    expect(SCORING_RULES.TENNIS_BATTLE.note).not.toContain('consolazione');
  });

  it('i cinque bonus hanno i valori nuovi e nessun malus', () => {
    expect(BONUS_CASINO_COLOR_POINTS * CASINO_SPINS).toBe(300);
    expect(BONUS_CASINO_DOZEN_POINTS * CASINO_SPINS).toBe(600);
    expect(BONUS_CASINO_NUMBER_POINTS).toBe(1000);
    expect(BONUS_SCORING['BONUS_CASINO_NUMBER'].note).toContain('una volta sola');
    expect(BONUS_SCORING['BONUS_CASINO_NUMBER'].note).toContain('tre le girate');
    expect(BONUS_SCORING['BONUS_SETTE_E_MEZZO'].correct).toContain('+500');
    expect(BONUS_SCORING['BONUS_CAVALLO'].correct).toContain('premio del bar');
    for (const rule of Object.values(BONUS_SCORING)) {
      expect(rule.wrong.startsWith('0')).toBe(true);
    }
  });
});
