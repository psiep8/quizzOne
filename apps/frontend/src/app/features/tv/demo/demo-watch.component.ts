import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  computed,
  signal,
} from '@angular/core';
import { Bomba } from '../../games/bomba/bomba.component';
import { Quiz } from '../../games/quiz/quiz.component';
import { Song } from '../../games/song/song.component';
import { CacciaTvComponent } from '../../caccia/tv/caccia-tv.component';
import { DEMO_CACCIA_STATE, DEMO_FIXTURES } from './demo-fixtures';

/**
 * La battuta GUARDA: la scena del gioco in TV.
 *
 * Dove il componente del gioco è già guidato da un payload (Quiz, Bomba) si
 * usa quello vero, con un fixture di demo al posto dei dati del server. Gli
 * altri giochi non hanno un componente che si possa accendere senza il canale
 * live: qui c'è una versione minima ma fedele — stessi token, stessi colori,
 * stesso ruolo dei dati — non un rettangolo generico. La scelta è scritta voce
 * per voce nel registro.
 *
 * La scena si dirige da sola con `phase` (0 → 4) e chiude la battuta quando
 * finisce l'animazione sentinella `.dw-end`: la durata è quella della scena.
 */
@Component({
  selector: 'app-demo-watch',
  standalone: true,
  imports: [Quiz, Bomba, Song, CacciaTvComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dw" [class.dw-reduced]="reduced"
      [class.dw-dark]="key === 'BONUS_KARAOKE' || key === 'QUIZ' || key === 'BOMBA' || key === 'MUSIC'">
      @switch (key) {
        @case ('QUIZ') {
          <div class="dw-real dw-quiz">
            <app-quiz [displayData]="quizData()" [timer]="quizTimer()"></app-quiz>
          </div>
        }
        @case ('BOMBA') {
          <div class="dw-real dw-bomba">
            <app-bomba [displayData]="bombaData()" [timer]="bombaTimer()"></app-bomba>
          </div>
        }
        @case ('IMAGE_BLUR') {
          <div class="dw-row">
            <div class="dw-photo" [class.on]="phase() >= 2">
              <span class="dw-photo-mark">?</span>
              <span class="dw-photo-name">{{ f.IMAGE_BLUR.answer }}</span>
            </div>
            <div class="dw-clues">
              <span class="dw-kicker">{{ f.IMAGE_BLUR.category }} · MANCHE 2/4</span>
              @for (clue of f.IMAGE_BLUR.clues; track clue; let i = $index) {
                <span class="dw-clue" [class.on]="phase() > i">{{ clue }}</span>
              }
            </div>
          </div>
        }
        @case ('MUSIC') {
          <!-- Il componente vero della Musica: vinile, onde radiali (T-7),
               etichetta mono e reveal. Nessuna copia disegnata a mano. -->
          <div class="dw-real dw-song">
            <app-song [displayData]="songData()" [timer]="4" [demoPlaying]="true"></app-song>
          </div>
        }
        @case ('WHEEL_OF_FORTUNE') {
          <div class="dw-center">
            <span class="dw-kicker">PROVERBIO · MANCHE {{ f.WHEEL_OF_FORTUNE.manche }}/2</span>
            <div class="dw-phrase">
              @for (letter of f.WHEEL_OF_FORTUNE.letters; track $index) {
                <span class="dw-letter" [class.space]="letter.ch === ' '"
                  [class.on]="letter.ch === ' ' || phase() >= letter.at">{{ letter.ch }}</span>
              }
            </div>
          </div>
        }
        @case ('TIMELINE') {
          <div class="dw-center">
            <span class="dw-kicker">TRASCINA LE CARTE · DAL PASSATO AL PRESENTE</span>
            <div class="dw-cards">
              @for (index of ordered(); track index; let slot = $index) {
                <div class="dw-card" [class.on]="phase() >= 2">
                  <b>{{ f.TIMELINE.events[index].year }}</b>
                  <span>{{ f.TIMELINE.events[index].label }}</span>
                </div>
              }
            </div>
          </div>
        }
        @case ('TIME_BUZZER') {
          <div class="dw-center">
            <div class="dw-dial">
              <span class="dw-dial-hand" [class.stop]="phase() >= 2"></span>
              <span class="dw-dial-value" [class.on]="phase() >= 2">{{ f.TIME_BUZZER.stopped }}s</span>
            </div>
            <span class="dw-kicker">BERSAGLIO {{ f.TIME_BUZZER.target }}s · MANCHE 2/3</span>
          </div>
        }
        @case ('SPEED_RUSH') {
          <div class="dw-lanes">
            @for (lane of f.SPEED_RUSH.lanes; track lane.name; let i = $index) {
              <div class="dw-lane">
                <span class="dw-lane-name">{{ lane.name }}</span>
                <div class="dw-track">
                  <span class="dw-token" [style.left.%]="phase() >= 1 ? lane.at : lane.at - 18 - i * 3"></span>
                </div>
              </div>
            }
          </div>
        }
        @case ('TENNIS_BATTLE') {
          <div class="dw-center">
            <div class="dw-score">
              <div class="dw-score-team"><span>{{ f.TENNIS_BATTLE.left.name }}</span><b>{{ f.TENNIS_BATTLE.left.points }}</b></div>
              <span class="dw-score-vs">{{ f.TENNIS_BATTLE.game }}</span>
              <div class="dw-score-team right"><span>{{ f.TENNIS_BATTLE.right.name }}</span><b>{{ f.TENNIS_BATTLE.right.points }}</b></div>
            </div>
            <div class="dw-court">
              <span class="dw-net"></span>
              <span class="dw-ball" [class.serve]="phase() >= 1"></span>
            </div>
          </div>
        }
        @case ('ARENA') {
          <div class="dw-center">
            <div class="dw-arena" [class.closing]="phase() >= 2">
              @for (name of f.ARENA.players; track name; let i = $index) {
                <span class="dw-arena-token" [style.transform]="'rotate(' + (i * 60) + 'deg) translateY(-104px) rotate(-' + (i * 60) + 'deg)'">{{ i + 1 }}</span>
              }
            </div>
            <span class="dw-kicker">NEL CERCHIO {{ f.ARENA.left }} · RISPOSTE +10 / −10</span>
          </div>
        }
        @case ('ULTIMA_SPIAGGIA') {
          <div class="dw-center">
            <span class="dw-kicker">{{ f.ULTIMA_SPIAGGIA.category }} · OGNI LIVELLO UNA VOLTA</span>
            <div class="dw-levels">
              @for (level of f.ULTIMA_SPIAGGIA.levels; track level) {
                <div class="dw-level" [class.used]="used(level)" [style.height.px]="34 + level / 8">
                  <b>{{ level }}</b>
                </div>
              }
            </div>
          </div>
        }
        @case ('AZZARDO') {
          <div class="dw-center">
            <span class="dw-kicker">{{ f.AZZARDO.category }} · MANCHE {{ f.AZZARDO.round }}/8</span>
            <div class="dw-azzardo">
              @for (number of f.AZZARDO.numbers; track number; let i = $index) {
                <div class="dw-bet" [class.hit]="phase() >= 2 && i === 1">
                  <span class="dw-bet-number">{{ number }}</span>
                  <span class="dw-bet-chips">
                    @for (chip of chips(f.AZZARDO.chips[i]); track $index) { <i></i> }
                  </span>
                  <span class="dw-bet-cover">{{ f.AZZARDO.coverage[i] }}</span>
                </div>
              }
            </div>
          </div>
        }
        @case ('BIGLIE') {
          <div class="dw-lanes">
            @for (lane of f.BIGLIE.lanes; track lane; let l = $index) {
              <div class="dw-lane">
                <span class="dw-lane-name">{{ lane }}</span>
                <div class="dw-track">
                  @for (marble of f.BIGLIE.marbles; track marble.name; let i = $index) {
                    <span class="dw-token marble"
                      [style.left.%]="phase() >= 1 ? marble.at - l * 8 - i * 5 : 4 + i * 6"></span>
                  }
                </div>
              </div>
            }
          </div>
        }
        @case ('BONUS_KARAOKE') {
          <div class="dw-center">
            <span class="dw-kicker">MANCHE {{ f.KARAOKE.manche }}/5 · LA MUSICA SI FERMA A FINE RIGA</span>
            @for (line of f.KARAOKE.lines; track line; let l = $index) {
              <div class="dw-lyric" [class.past]="l === 0">
                @for (word of words(line); track $index; let w = $index) {
                  <span [class.on]="wordOn(l, w)">{{ word }}</span>
                }
              </div>
            }
            <span class="dw-mic" [class.free]="phase() >= 2">🎤 MICROFONO LIBERO</span>
          </div>
        }
        @case ('BONUS_SETTE_E_MEZZO') {
          <div class="dw-center">
            <span class="dw-kicker">TURNO DI {{ f.SETTE_E_MEZZO.turn }} · CONTRO IL BANCO</span>
            <div class="dw-cards">
              @for (card of f.SETTE_E_MEZZO.cards; track card) {
                <div class="dw-card playing"><b>{{ card }}</b></div>
              }
            </div>
            <div class="dw-bank">
              <span>LA TUA MANO</span><b>{{ f.SETTE_E_MEZZO.total }}</b>
              <span>{{ f.SETTE_E_MEZZO.bank }}</span>
            </div>
          </div>
        }
        @case ('BONUS_CACCIA') {
          <!-- La regia della Caccia vera: mappa, avatar, X con i punti,
               classifica e cronaca. Stesso rendering della TV della serata. -->
          <div class="dw-real dw-caccia">
            <app-caccia-tv [demo]="cacciaState" [embedded]="true"></app-caccia-tv>
          </div>
        }
        @case ('BONUS_CAVALLO') {
          <div class="dw-center">
            <span class="dw-kicker">{{ f.CAVALLO.category }} · {{ f.CAVALLO.questions }} DOMANDE FLASH</span>
            <div class="dw-horse">
              @for (slot of slots(); track $index; let i = $index) {
                <span class="dw-horse-slot" [class.on]="phase() >= 1 && i < 6">{{ i + 1 }}</span>
              }
            </div>
            <div class="dw-horse-teams">
              @for (team of f.CAVALLO.teams; track team.name) {
                <span class="dw-horse-team"><b>{{ team.correct }}</b> {{ team.name }}</span>
              }
            </div>
          </div>
        }
        @case ('BONUS_CASINO') {
          <div class="dw-center">
            <span class="dw-kicker">7 MANCHE · 4 PUNTATE + NUMERO SECCO ×3</span>
            <div class="dw-casino">
              <div class="dw-wheel">
                <span class="dw-wheel-ball" [class.spin]="phase() >= 1"></span>
                <b>{{ f.CASINO.spins[spin()] }}</b>
              </div>
              <div class="dw-manches">
                @for (manche of manches(); track $index; let i = $index) {
                  <span class="dw-manche" [class.done]="phase() >= 1 && i < 4" [class.number]="i >= 4">{{ manche }}</span>
                }
              </div>
            </div>
            <span class="dw-number">NUMERO SECCO: {{ f.CASINO.number }}</span>
          </div>
        }
        @case ('INTRO') {
          <div class="dw-center">
            @switch (beat) {
              @case (0) {
                <div class="dw-intro-row">
                  <div class="dw-intro-box">TV</div>
                  <div class="dw-intro-box mid">REGIA</div>
                  <div class="dw-intro-box phone">TELEFONO</div>
                </div>
                <span class="dw-kicker">UNA TV · UNA REGIA · UN TELEFONO PER TAVOLO</span>
              }
              @case (1) {
                <div class="dw-intro-row">
                  @for (team of f.CAVALLO.teams; track team.name) {
                    <div class="dw-intro-team"><span>{{ team.name }}</span><b>★★★★</b></div>
                  }
                </div>
                <span class="dw-kicker">OGNI SQUADRA ENTRA CON UN NICKNAME</span>
              }
              @case (2) {
                <div class="dw-intro-numbers"><b>40</b><span>ROUND</span><b>5</b><span>ATTI</span></div>
                <span class="dw-kicker">OTTO ROUND PER ATTO</span>
              }
              @case (3) {
                <div class="dw-intro-row">
                  <div class="dw-intro-bonus">KARAOKE</div>
                  <div class="dw-intro-bonus">SETTE E MEZZO</div>
                  <div class="dw-intro-bonus">CACCIA</div>
                  <div class="dw-intro-bonus">CAVALLO</div>
                  <div class="dw-intro-bonus">CASINO</div>
                </div>
                <span class="dw-kicker">UN BONUS PER ATTO</span>
              }
              @default {
                <div class="dw-intro-board">
                  @for (team of f.CAVALLO.teams; track team.name; let i = $index) {
                    <div class="dw-intro-rank"><span>{{ i + 1 }}</span><b>{{ team.name }}</b><em>{{ 900 - i * 150 }}</em></div>
                  }
                </div>
                <span class="dw-kicker">VINCE CHI HA PIÙ PUNTI</span>
              }
            }
          </div>
        }
      }
      <span class="dw-end" aria-hidden="true"></span>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; min-height: 0; }
    .dw { position: relative; height: 100%; min-height: 0; display: grid; place-items: center; overflow: hidden; }
    .dw-dark { background: var(--bg-0); }
    .dw-dark .dw-kicker { color: var(--acid); }
    .dw-center { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; height: 100%; min-height: 0; padding: 6px 10px; }
    .dw-kicker { font-family: var(--font-mono); font-size: 22px; font-weight: 700; letter-spacing: .14em; color: var(--tomato); text-align: center; text-transform: uppercase; }

    .dw-real { display: grid; place-items: center; width: 100%; height: 100%; overflow: hidden; }

    /* I giochi veri usano vw/vh: nel riquadro della demo si tengono alla
       misura della TV e si riducono in blocco, senza tagliare la scena. */
    .dw-quiz app-quiz { display: block; width: 100vw; height: auto; zoom: .6; }
    .dw-bomba app-bomba { display: block; width: 100vw; zoom: .6; }
    .dw-song, .dw-caccia { position: relative; }
    .dw-song app-song, .dw-caccia app-caccia-tv { position: static; display: block; width: 100vw; height: 100vh; z-index: 0; zoom: .6; }
    @media (max-width: 1100px) {
      .dw-quiz app-quiz, .dw-bomba app-bomba, .dw-song app-song, .dw-caccia app-caccia-tv { zoom: .39; }
    }
    @media (min-width: 1750px) {
      .dw-quiz app-quiz, .dw-bomba app-bomba, .dw-song app-song, .dw-caccia app-caccia-tv { zoom: .5; }
    }

    /* Indovina chi */
    .dw-row { display: flex; align-items: center; justify-content: center; gap: 34px; height: 100%; }
    .dw-photo { position: relative; width: 190px; height: 190px; flex: none; display: grid; place-items: center; background: var(--bg-1); color: var(--paper); border: 4px solid var(--coal); box-shadow: 10px 10px 0 var(--mustard); filter: blur(9px); transition: filter .6s linear; }
    .dw-photo.on { filter: blur(0); }
    .dw-photo-mark { font-family: var(--font-display); font-size: 72px; }
    .dw-photo-name { position: absolute; inset: auto 10px 10px; font-family: var(--font-mono); font-size: 20px; font-weight: 700; text-align: center; }
    .dw-clues { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; max-width: 560px; }
    .dw-clue { padding: 6px 12px; background: var(--paper-hi); color: var(--coal); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 22px; font-weight: 700; opacity: .25; }
    .dw-clue.on { opacity: 1; }

    /* Musica */
    .dw-vinyl { width: 210px; height: 210px; border-radius: 50%; display: grid; place-items: center; background: var(--bg-1); border: 4px solid var(--coal); box-shadow: 8px 8px 0 var(--acid); animation: dw-spin 2.4s linear infinite; }
    .dw-vinyl span { font-size: 46px; color: var(--acid); }
    .dw-wave { display: flex; align-items: center; gap: 8px; height: 200px; }
    .dw-wave span { width: 12px; background: var(--acid); border: 2px solid var(--coal); animation: dw-wave 1.1s ease-in-out infinite alternate; }
    .dw-reveal { display: flex; flex-direction: column; gap: 6px; padding: 18px 22px; min-width: 380px; background: var(--paper-hi); color: var(--coal); border: 4px solid var(--coal); box-shadow: 10px 10px 0 var(--coal); }
    .dw-reveal.on { box-shadow: 10px 10px 0 var(--tomato); }
    .dw-reveal-kicker { font-family: var(--font-mono); font-size: 20px; font-weight: 700; letter-spacing: .1em; color: var(--tomato); }
    .dw-reveal-title { font-family: var(--font-display); font-size: 52px; line-height: 1; }
    .dw-reveal-sub { font-family: var(--font-mono); font-size: 24px; font-weight: 700; }

    /* Ruota */
    .dw-phrase { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; max-width: 980px; }
    .dw-letter { display: grid; place-items: center; width: 38px; height: 50px; background: var(--paper-hi); color: transparent; border: 3px solid var(--coal); font-family: var(--font-display); font-size: 34px; }
    .dw-letter.on { color: var(--coal); }
    .dw-letter.space { width: 18px; border: 0; background: none; }

    /* Timeline */
    .dw-cards { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; }
    .dw-card { display: flex; flex-direction: column; gap: 4px; width: 210px; padding: 14px; background: var(--paper-hi); color: var(--coal); border: 4px solid var(--coal); box-shadow: 8px 8px 0 var(--mustard); }
    .dw-card b { font-family: var(--font-mono); font-size: 34px; }
    .dw-card span { font-family: var(--font); font-size: 20px; font-weight: 700; line-height: 1.15; }
    .dw-card.on { box-shadow: 8px 8px 0 var(--acid); }
    .dw-card.playing b { font-size: 26px; text-align: center; }

    /* Time buzzer */
    .dw-dial { position: relative; width: 240px; height: 240px; border-radius: 50%; background: var(--paper-hi); border: 6px solid var(--coal); box-shadow: 10px 10px 0 var(--tomato); }
    .dw-dial-hand { position: absolute; left: 50%; bottom: 50%; width: 6px; height: 92px; background: var(--tomato); transform-origin: bottom center; animation: dw-dial 7s cubic-bezier(.2,.9,.3,1) forwards; }
    .dw-dial-hand.stop { animation-play-state: paused; }
    .dw-dial-value { position: absolute; inset: auto 0 26px; text-align: center; font-family: var(--font-mono); font-size: 30px; font-weight: 800; opacity: 0; }
    .dw-dial-value.on { opacity: 1; }

    /* Lanes (Speed, Biglie) */
    .dw-lanes { display: flex; flex-direction: column; justify-content: center; gap: 14px; width: 100%; padding: 0 24px; }
    .dw-lane { display: grid; grid-template-columns: 150px minmax(0, 1fr); align-items: center; gap: 14px; }
    .dw-lane-name { font-family: var(--font-mono); font-size: 22px; font-weight: 700; color: var(--coal); }
    .dw-track { position: relative; height: 34px; background: var(--paper-hi); border: 3px solid var(--coal); }
    .dw-token { position: absolute; top: 2px; width: 26px; height: 26px; background: var(--tomato); border: 3px solid var(--coal); transition: left 2.4s ease-out; }
    .dw-token.marble { border-radius: 50%; background: var(--acid); }

    /* Tennis */
    .dw-score { display: flex; align-items: center; gap: 24px; }
    .dw-score-team { display: flex; flex-direction: column; align-items: flex-start; padding: 8px 16px; background: var(--paper-hi); border: 3px solid var(--coal); }
    .dw-score-team.right { align-items: flex-end; }
    .dw-score-team span { font-family: var(--font-mono); font-size: 20px; font-weight: 700; }
    .dw-score-team b { font-family: var(--font-display); font-size: 44px; line-height: 1; }
    .dw-score-vs { font-family: var(--font-mono); font-size: 20px; font-weight: 700; color: var(--tomato); }
    .dw-court { position: relative; width: 620px; height: 150px; background: var(--mustard); border: 4px solid var(--coal); box-shadow: 8px 8px 0 var(--coal); }
    .dw-net { position: absolute; left: 50%; top: 0; bottom: 0; width: 4px; background: var(--coal); }
    .dw-ball { position: absolute; left: 12px; top: 50%; width: 22px; height: 22px; margin-top: -11px; border-radius: 50%; background: var(--acid); border: 3px solid var(--coal); animation: dw-ball 3.2s ease-in-out infinite alternate; }
    .dw-ball.serve { animation-duration: 1.6s; }

    /* Arena */
    .dw-arena { position: relative; width: 280px; height: 280px; border-radius: 50%; border: 6px solid var(--coal); background: var(--paper-hi); transition: transform 3s linear; }
    .dw-arena.closing { transform: scale(.72); }
    .dw-arena-token { position: absolute; left: 50%; top: 50%; width: 32px; height: 32px; margin: -16px; display: grid; place-items: center; border-radius: 50%; background: var(--tomato); color: var(--paper-hi); font-family: var(--font-mono); font-size: 20px; font-weight: 800; border: 2px solid var(--coal); }

    /* Ultima spiaggia */
    .dw-levels { display: flex; align-items: flex-end; gap: 14px; }
    .dw-level { display: grid; place-items: center; width: 96px; background: var(--paper-hi); border: 4px solid var(--coal); box-shadow: 6px 6px 0 var(--coal); font-family: var(--font-mono); font-size: 30px; font-weight: 800; }
    .dw-level.used { background: var(--bg-1); color: var(--paper); text-decoration: line-through; box-shadow: none; }

    /* Azzardo */
    .dw-azzardo { display: flex; gap: 16px; }
    .dw-bet { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 200px; padding: 14px; background: var(--paper-hi); border: 4px solid var(--coal); box-shadow: 6px 6px 0 var(--coal); }
    .dw-bet.hit { background: var(--acid); box-shadow: 6px 6px 0 var(--tomato); }
    .dw-bet-number { font-family: var(--font-mono); font-size: 32px; font-weight: 800; }
    .dw-bet-chips { display: flex; gap: 4px; flex-wrap: wrap; justify-content: center; min-height: 22px; }
    .dw-bet-chips i { width: 18px; height: 18px; background: var(--tomato); border: 2px solid var(--coal); }
    .dw-bet-cover { font-family: var(--font-mono); font-size: 20px; font-weight: 700; }

    /* Karaoke */
    .dw-lyric { font-family: var(--font-display); font-size: 46px; text-transform: uppercase; color: var(--paper); }
    .dw-lyric span { display: inline-block; margin-right: .26em; color: var(--ink-dim); }
    .dw-lyric span.on { color: var(--paper); }
    .dw-lyric.past { opacity: .45; font-size: 32px; }
    .dw-mic { padding: 8px 16px; background: var(--bg-1); color: var(--paper); border: 3px solid var(--paper); font-family: var(--font-mono); font-size: 22px; font-weight: 700; }
    .dw-mic.free { background: var(--acid); color: var(--coal); border-color: var(--coal); }

    /* Sette e mezzo */
    .dw-bank { display: flex; align-items: center; gap: 18px; padding: 10px 18px; background: var(--paper-hi); border: 4px solid var(--coal); font-family: var(--font-mono); font-size: 22px; font-weight: 700; }
    .dw-bank b { font-family: var(--font-display); font-size: 38px; }

    /* Caccia */
    .dw-map { position: relative; width: 760px; height: 300px; background: var(--paper-hi); border: 4px solid var(--coal); box-shadow: 10px 10px 0 var(--mustard); overflow: hidden; }
    .dw-coin { position: absolute; width: 54px; height: 54px; margin: -27px; display: grid; place-items: center; border-radius: 50%; border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 18px; font-weight: 800; color: var(--coal); animation: dw-coin 1.6s ease-in-out infinite alternate; }
    .dw-coin.scontato { background: var(--acid); }
    .dw-coin.impegnativo { background: var(--mustard); }
    .dw-coin.raro { background: var(--tomato); color: var(--paper-hi); }
    .dw-coin.taken { opacity: .25; animation: none; }
    .dw-avatar { position: absolute; width: 40px; height: 40px; margin: -20px; display: grid; place-items: center; background: var(--cobalt); color: var(--paper-hi); border: 3px solid var(--coal); font-size: 20px; transition: left 2.6s linear, top 2.6s linear; }

    /* Cavallo */
    .dw-horse { display: flex; gap: 10px; }
    .dw-horse-slot { display: grid; place-items: center; width: 54px; height: 54px; background: var(--paper-hi); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 26px; font-weight: 800; }
    .dw-horse-slot.on { background: var(--acid); }
    .dw-horse-teams { display: flex; gap: 14px; }
    .dw-horse-team { font-family: var(--font-mono); font-size: 22px; font-weight: 700; }
    .dw-horse-team b { display: inline-grid; place-items: center; width: 34px; height: 34px; margin-right: 6px; background: var(--tomato); color: var(--paper-hi); }

    /* Casino */
    .dw-casino { display: flex; align-items: center; gap: 34px; }
    .dw-wheel { position: relative; width: 210px; height: 210px; border-radius: 50%; display: grid; place-items: center; background: var(--paper-hi); border: 8px solid var(--coal); box-shadow: 10px 10px 0 var(--tomato); }
    .dw-wheel b { font-family: var(--font-display); font-size: 56px; }
    .dw-wheel-ball { position: absolute; width: 20px; height: 20px; border-radius: 50%; background: var(--tomato); border: 2px solid var(--coal); top: 8px; left: 50%; transform-origin: 0 97px; animation: dw-ball-spin 3.4s linear infinite; }
    .dw-wheel-ball.spin { animation-duration: 1.2s; }
    .dw-manches { display: flex; flex-direction: column; gap: 3px; }
    .dw-manche { padding: 2px 10px; line-height: 1; background: var(--paper-hi); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 20px; font-weight: 700; opacity: .3; }
    .dw-manche.done { opacity: 1; background: var(--acid); }
    .dw-manche.number { opacity: .3; border-style: dashed; }
    .dw-number { font-family: var(--font-mono); font-size: 24px; font-weight: 800; }

    /* Intro */
    .dw-intro-row { display: flex; align-items: center; gap: 22px; flex-wrap: wrap; justify-content: center; }
    .dw-intro-box { display: grid; place-items: center; width: 230px; height: 150px; background: var(--paper-hi); border: 4px solid var(--coal); box-shadow: 8px 8px 0 var(--mustard); font-family: var(--font-display); font-size: 40px; }
    .dw-intro-box.mid { background: var(--acid); }
    .dw-intro-box.phone { width: 118px; height: 200px; font-size: 20px; line-height: 1.05; text-align: center; }
    .dw-intro-team { display: flex; flex-direction: column; gap: 4px; padding: 14px 18px; background: var(--paper-hi); border: 4px solid var(--coal); box-shadow: 6px 6px 0 var(--coal); font-family: var(--font-mono); font-size: 22px; font-weight: 700; }
    .dw-intro-team b { color: var(--tomato); font-size: 24px; letter-spacing: .1em; }
    .dw-intro-numbers { display: flex; align-items: baseline; gap: 18px; font-family: var(--font-display); }
    .dw-intro-numbers b { font-size: 120px; line-height: 1; }
    .dw-intro-numbers span { font-family: var(--font-mono); font-size: 26px; font-weight: 700; }
    .dw-intro-bonus { padding: 14px 16px; background: var(--paper-hi); border: 4px solid var(--coal); box-shadow: 6px 6px 0 var(--tomato); font-family: var(--font-mono); font-size: 20px; font-weight: 800; }
    .dw-intro-board { display: flex; flex-direction: column; gap: 6px; width: 620px; }
    .dw-intro-rank { display: grid; grid-template-columns: 40px 1fr auto; gap: 10px; padding: 8px 12px; background: var(--paper-hi); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 24px; font-weight: 700; }

    .dw-end { position: absolute; inset: 0; pointer-events: none; animation: demoSceneEnd 8s linear forwards; }

    @keyframes demoSceneEnd { from { opacity: 0; } to { opacity: 0; } }
    @keyframes dw-spin { to { transform: rotate(360deg); } }
    @keyframes dw-wave { from { transform: scaleY(.4); } to { transform: scaleY(1.1); } }
    @keyframes dw-dial { from { transform: rotate(0deg); } to { transform: rotate(320deg); } }
    @keyframes dw-ball { from { left: 8%; } to { left: 84%; } }
    @keyframes dw-ball-spin { to { transform: rotate(360deg); } }
    @keyframes dw-coin { from { transform: translateY(-4px); } to { transform: translateY(4px); } }

    /* Reduced motion: fermi immagine, nessun movimento. */
    .dw-reduced .dw-vinyl, .dw-reduced .dw-wave span, .dw-reduced .dw-dial-hand,
    .dw-reduced .dw-ball, .dw-reduced .dw-wheel-ball, .dw-reduced .dw-coin,
    .dw-reduced .dw-end { animation: none; }
    .dw-reduced .dw-dial-hand { transform: rotate(300deg); }

    .dw-reduced .dw-photo { filter: none; }
    .dw-reduced .dw-arena { transform: scale(.72); }
    .dw-reduced .dw-clue { opacity: 1; }

    /* La preferenza di sistema vale anche senza il flag del componente. */
    @media (prefers-reduced-motion: reduce) {
      .dw-vinyl, .dw-wave span, .dw-dial-hand, .dw-ball, .dw-wheel-ball, .dw-coin, .dw-end { animation: none; }
      .dw-dial-hand { transform: rotate(300deg); }
      .dw-arena { transform: scale(.72); }
    }
  `],
})
export class DemoWatchComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) key!: string;
  @Input() reduced = false;
  @Input() beat = 0;
  @Output() done = new EventEmitter<void>();

  readonly f = DEMO_FIXTURES;
  readonly phase = signal(0);
  readonly quizTimer = signal<number>(DEMO_FIXTURES.QUIZ.timer);
  readonly bombaTimer = signal<number>(DEMO_FIXTURES.BOMBA.timer);
  private timers: ReturnType<typeof setTimeout>[] = [];
  private clock?: ReturnType<typeof setInterval>;

  /** Musica: al reveal il componente vero mostra la soluzione. */
  readonly songData = computed(() => ({
    ...DEMO_FIXTURES.SONG,
    revealed: this.reduced || this.phase() >= 2,
    phase: this.reduced || this.phase() >= 2 ? 'REVEAL' : 'LISTEN',
  }));

  readonly cacciaState = DEMO_CACCIA_STATE;

  readonly quizData = computed(() => ({
    ...DEMO_FIXTURES.QUIZ,
    answerIndex: this.reduced || this.phase() >= 2 ? DEMO_FIXTURES.QUIZ.answer : -1,
    mancheSeconds: DEMO_FIXTURES.QUIZ.seconds,
    isReading: false,
    answersLocked: false,
    revealed: false,
  }));

  readonly bombaData = computed(() => ({
    prompt: DEMO_FIXTURES.BOMBA.prompt,
    turn: DEMO_FIXTURES.BOMBA.turn,
    active: true,
    cells: DEMO_FIXTURES.BOMBA.cells.map((cell) => ({ ...cell })),
    defused: false,
  }));

  readonly ordered = computed(() =>
    this.phase() >= 2 ? [0, 1, 2, 3] : DEMO_FIXTURES.TIMELINE.shuffled,
  );

  readonly slots = computed(() => Array.from({ length: DEMO_FIXTURES.CAVALLO.questions }));
  readonly manches = computed(() => Array.from({ length: DEMO_FIXTURES.CASINO.manches }, (_, i) => `MANCHE ${i + 1}`));
  readonly spin = computed(() => (this.phase() >= 3 ? 2 : this.phase() >= 2 ? 1 : 0));

  ngOnChanges(): void {
    this.restart();
  }

  ngOnDestroy(): void {
    this.clear();
  }

  private restart(): void {
    this.clear();
    this.phase.set(this.reduced ? 9 : 0);
    this.quizTimer.set(DEMO_FIXTURES.QUIZ.timer);
    this.bombaTimer.set(DEMO_FIXTURES.BOMBA.timer);
    if (this.reduced) return;
    [1_200, 2_600, 4_400, 6_200].forEach((ms, index) => {
      this.timers.push(setTimeout(() => this.phase.set(index + 1), ms));
    });
    if (this.key === 'QUIZ' || this.key === 'BOMBA') {
      this.clock = setInterval(() => {
        this.quizTimer.update((value) => Math.max(0, value - 1));
        this.bombaTimer.update((value) => Math.max(0, value - 1));
      }, 1_000);
    }
  }

  private clear(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (this.clock) {
      clearInterval(this.clock);
      this.clock = undefined;
    }
  }

  used(level: number): boolean {
    return this.phase() >= 2 && (DEMO_FIXTURES.ULTIMA_SPIAGGIA.used as readonly number[]).includes(level);
  }

  chips(count: number): number[] {
    return Array.from({ length: count });
  }

  words(line: string): string[] {
    return line.split(' ');
  }

  /** Le parole si accendono a coppie: la riga in corso non parte spenta. */
  wordOn(line: number, word: number): boolean {
    return line === 0 || this.phase() >= Math.floor(word / 2);
  }

  @HostListener('animationend', ['$event'])
  onAnimationEnd(event: AnimationEvent): void {
    if (event.animationName === 'demoSceneEnd') this.done.emit();
  }
}
