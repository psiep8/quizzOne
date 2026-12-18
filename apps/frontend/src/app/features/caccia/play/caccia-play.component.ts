import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';

import {
  PHONE_PPM,
  PHONE_VIEW_METERS,
  bodySpeed,
  clampCamera,
  newBody,
  newCamera,
  snapCamera,
  stepBody,
  walkColumn,
  walkPhase,
  type Body,
  type Camera,
  type Direction,
} from '../prova/caccia-engine';
import { CACCIA_BASE, CacciaChunks, CacciaMap } from '../prova/caccia-map';
import { disegnaOminoHd, disegnaOmbra } from '../prova/caccia-omino';
import {
  CACCIA_TEMA_DEFAULT,
  personaggioUrl,
  temaPersonaggio,
  type CacciaGenere,
} from '../personaggi/caccia-personaggi';
import { CacciaApiService, type CacciaPhase, type CacciaPrivateState, type CacciaVisibleTreasure } from '../../../core/services/caccia-api.service';
import { CacciaAudioCues } from '../../../core/services/caccia-audio-cues';
import { ReliabilityService } from '../../../core/services/reliability.service';
import { WebSocketService } from '../../../core/websocket/web-socket.service';

const KNOB_RADIUS_PX = 44;
/** BUG-CACCIA-04: il socket può non essere pronto al primo tocco del telefono. */
const JOIN_ERROR = 'Join non inviato: attendi la connessione.';
const JOIN_RETRY_MS = 700;
/** Raggio in cui il telefono mostra il nome del luogo che si sta passando. */
const LUOGO_RAGGIO_M = 16;

/**
 * `/caccia/play` — telefono della caccia, con la stessa sessione di `/play`.
 *
 * <p>Il movimento resta locale a 10 invii al secondo; il server corregge
 * posizione, muri, punti e tesori. I suoni arrivano dai cue del server, così TV
 * e telefono sentono la stessa cosa.</p>
 */
@Component({
  selector: 'app-caccia-play',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="pagina">
      <section class="telefono" #phone>
        <div class="cornice">
          <div class="schermo">
            <!-- C-6: HUD in una barra sottile; in verticale sta in cima fuori
                 dalla mappa, in orizzontale resta sopra il campo. -->
            <header class="hud">
              <span class="dato"><em>TEMPO</em><b>{{ tempoLabel() }}</b></span>
              <span class="dato"><em>TESORI</em><b>{{ tesori() }}</b></span>
              <span class="dato forte"><em>PUNTI</em><b>{{ punti() }}</b></span>
              <span class="dato nome"><b>{{ squadra() }}</b></span>
            </header>

            <div class="campo" #campo>
              <canvas #canvas width="480" height="224" aria-label="Mappa della caccia"></canvas>
              <!-- Personaggio su un livello a doppia risoluzione: la mappa resta
                   pixel art, l'omino no. -->
              <canvas #ominoHd class="personaggio-hd" width="960" height="448"
                aria-hidden="true"></canvas>

              @if (fase() === 'PLAY' && mappaPronta()) {
                <span class="nome-mappa" #tag>{{ squadra() }}</span>
                <div class="scala-mappa" aria-hidden="true"><i></i><span>10 m</span></div>
                @if (luogo(); as nome) {
                  <span class="luogo-mappa">SEI A {{ nome }}</span>
                }
              }
            </div>

            <!-- In orizzontale la fascia non esiste (display: contents) e
                 bussola, caldo/freddo e pad restano sopra la mappa; in
                 verticale è la fascia sotto il campo. -->
            <div class="fascia">
              @if (fase() === 'PLAY' && bussola(); as direzione) {
                <div class="bussola" role="status" [attr.aria-label]="'Bussola verso il tesoro: ' + direzione">
                  <span class="bussola-titolo">BUSSOLA</span>
                  <svg class="bussola-rosa" viewBox="0 0 56 56" aria-hidden="true">
                    <circle cx="28" cy="28" r="25" fill="var(--paper-hi)" stroke="var(--coal)" stroke-width="2" />
                    <g stroke="var(--coal)" stroke-width="1.5" stroke-linecap="round">
                      <line x1="28" y1="5" x2="28" y2="10" />
                      <line x1="28" y1="46" x2="28" y2="51" />
                      <line x1="5" y1="28" x2="10" y2="28" />
                      <line x1="46" y1="28" x2="51" y2="28" />
                      <line x1="11.7" y1="11.7" x2="15.2" y2="15.2" />
                      <line x1="40.8" y1="40.8" x2="44.3" y2="44.3" />
                      <line x1="11.7" y1="44.3" x2="15.2" y2="40.8" />
                      <line x1="40.8" y1="15.2" x2="44.3" y2="11.7" />
                    </g>
                    <g class="ago" [style.transform]="'rotate(' + bussolaGradi() + 'deg)'">
                      <polygon points="28,4 36,27 28,31 20,27" fill="#ff4d2e" />
                      <polygon points="28,52 36,29 28,25 20,29" fill="#15150f" />
                    </g>
                    <g class="lettere">
                      <text x="28" y="15">N</text>
                      <text x="47" y="28">E</text>
                      <text x="28" y="44">S</text>
                      <text x="9" y="28">O</text>
                    </g>
                    <circle cx="28" cy="28" r="2.5" fill="var(--paper-hi)" stroke="var(--coal)" stroke-width="2" />
                  </svg>
                  <b>{{ direzione }}</b>
                </div>
              }

              @if (fase() === 'PLAY' && caldoFreddo(); as caldo) {
                <div class="caldo" [class.ice]="caldo === 'ice'" [class.cold]="caldo === 'cold'" [class.warm]="caldo === 'warm'" [class.hot]="caldo === 'hot'" [class.here]="caldo === 'here'" role="status">
                  <span>AIUTO</span><b>{{ caldoLabel() }}</b>
                </div>
              }

              <div class="pad" #pad [class.attivo]="fase() === 'PLAY' && entrato() && mappaPronta()"
                (pointerdown)="onPadDown($event)" (pointermove)="onPadMove($event)"
                (pointerup)="onPadUp($event)" (pointercancel)="onPadUp($event)">
                <span class="base" #base><span class="manopola" #knob></span></span>
              </div>
            </div>

            @if (inAttesa()) {
              <div class="pannello">
                <p class="etichetta">CACCIA AL TESORO</p>
                <h2>IN ATTESA</h2>
                <p class="nota">La regia avvia la caccia: resta su questa schermata.</p>
              </div>
            } @else if (!entrato() && fase() !== 'FINE') {
              <!-- Anche a gioco avviato: chi arriva in ritardo sceglie l'omino e
                   entra dalla cella di partenza, invece di restare fuori. -->
              <div class="pannello">
                <p class="etichetta">CACCIA AL TESORO</p>
                <h2>CHI SEI?</h2>
                <div class="personaggi">
                  <button type="button" class="personaggio" [class.scelto]="personaggio() === 'uomo'"
                    (click)="scegli('uomo')">
                    <span class="anteprima" [style.background-image]="anteprima('uomo')" aria-hidden="true"></span>
                    <b>UOMO</b>
                  </button>
                  <button type="button" class="personaggio" [class.scelto]="personaggio() === 'donna'"
                    (click)="scegli('donna')">
                    <span class="anteprima" [style.background-image]="anteprima('donna')" aria-hidden="true"></span>
                    <b>DONNA</b>
                  </button>
                </div>
                <button type="button" class="via" (click)="entra()">ENTRA IN LOBBY</button>
              </div>
            } @else if (fase() === 'LOBBY') {
              <div class="pannello">
                <p class="etichetta">CACCIA AL TESORO</p>
                <h2>IN ATTESA</h2>
                <p class="nota">La regia avvia la caccia: resta su questa schermata.</p>
              </div>
            }

            @if (!mappaPronta() && entrato() && (fase() === 'INTRO' || fase() === 'PLAY' || fase() === 'PAUSA')) {
              <div class="pannello mappa" role="status">
                <p class="etichetta">CACCIA AL TESORO</p>
                <h2>CARICO LA MAPPA</h2>
                <p class="nota">Aspetta: la mappa sta arrivando. Il via lo dà la TV.</p>
              </div>
            } @else if (fase() === 'INTRO' && entrato()) {
              <div class="pannello"><p class="etichetta">VIA TRA UN ATTIMO</p><h2>PRONTI</h2><p class="nota">Aspetta il via della TV.</p></div>
            }

            @if (fase() === 'PAUSA') {
              <div class="pannello"><p class="etichetta">REGIA</p><h2>PAUSA</h2><p class="nota">Il tempo e il movimento sono fermi.</p></div>
            }

            @if (fase() === 'FINE') {
              <div class="pannello"><p class="etichetta">CACCIA FINITA</p><h2>{{ punti() }} PUNTI</h2><p class="nota">{{ tesori() }} tesori trovati.</p></div>
            }

            @if (avviso(); as messaggio) {
              <div class="avviso" role="status">{{ messaggio }}</div>
            }
          </div>
        </div>

      </section>

      @if (errore(); as messaggio) {
        <p class="errore" role="alert">{{ messaggio }}</p>
      }
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: var(--bg-0); color: var(--coal); }
    .pagina { min-height: 100vh; display: grid; place-items: center; padding: 10px; gap: 8px; }
    /* C-6: niente footer fisso e nessun blocco HUD fuori dallo schermo: il
       campo di gioco prende tutto lo spazio della cornice. */
    /* 100% e non 100vw: la pagina ha 10 px di padding per lato e con la
       larghezza del viewport il telefono usciva di 10 px a destra. */
    .telefono { width: min(100%, 760px, calc(100vh * 2.142857)); }
    /* Al primo tocco del joystick il telefono chiede lo schermo pieno: il
       browser applica lì position fixed e inset 0 (stile UA, non un nostro
       foglio) e la cornice restava in cima con il resto del telefono vuoto.
       In fullscreen la cornice si centra nella sua fascia. */
    .telefono:fullscreen {
      width: 100vw;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--bg-0);
    }
    .telefono:fullscreen .cornice { width: min(100%, calc(100dvh * 2.142857)); }
    .cornice { padding: 6px; background: var(--paper-2); border: 4px solid var(--coal); box-shadow: 10px 10px 0 var(--tomato); }
    /* Il campo è il riferimento di canvas e targhette: in orizzontale occupa
       tutta la cornice, in verticale la cella tra HUD e fascia. */
    .campo { position: absolute; inset: 0; overflow: hidden; background: var(--paper); }
    .hud { position: absolute; inset: 0 0 auto 0; z-index: 3; display: flex; align-items: stretch; gap: 3px; padding: 3px 4px; background: color-mix(in srgb, var(--paper) 78%, transparent); border-bottom: 2px solid var(--coal); pointer-events: none; }
    /* In orizzontale la fascia non esiste: i suoi figli sono sopra la mappa. */
    .fascia { display: contents; }
    .dato { min-width: 0; display: flex; align-items: baseline; gap: 4px; padding: 1px 5px; background: color-mix(in srgb, var(--paper-hi) 86%, transparent); border: 2px solid var(--coal); }
    /* Pixel fissi, non rem: la radice tipografica della TV è più grande di 16
       px e con i rem le celle non entravano più, troncando «2:55». */
    .dato em { font-family: var(--font-mono); font-size: 11px; letter-spacing: .08em; font-style: normal; opacity: .66; }
    .dato b { font-family: var(--font-mono); font-size: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .dato.forte { background: var(--acid); }
    .dato.nome { margin-left: auto; }
    .dato.nome b { font-size: 13px; letter-spacing: .04em; }
    .dato.nome em { display: none; }
    .schermo { position: relative; aspect-ratio: 240 / 112; background: var(--paper); border: 4px solid var(--coal); overflow: hidden; }
    canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
    /* L'omino sta su un canvas separato: la mappa resta pixel art, il
       personaggio viene disegnato a 2× e ridotto con interpolazione. */
    .personaggio-hd { position: absolute; inset: 0; pointer-events: none; image-rendering: auto; }
    .pannello { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 14px; background: color-mix(in srgb, var(--paper) 92%, transparent); text-align: center; }
    .pannello.mappa { z-index: 6; background: var(--paper); }
    .etichetta { margin: 0; font-family: var(--font-mono); font-size: .56rem; letter-spacing: .2em; color: var(--tomato); }
    h2 { margin: 0; font-family: var(--font-display); font-size: clamp(1.8rem, 8vw, 3.4rem); line-height: .95; text-transform: uppercase; }
    .nota { margin: 0; font-size: .74rem; color: color-mix(in srgb, var(--coal) 72%, transparent); }
    .personaggi { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: min(100%, 330px); }
    .personaggio { display: flex; align-items: center; justify-content: center; gap: 7px; padding: 12px 8px; background: var(--paper-hi); color: var(--coal); border: 2px solid var(--coal); box-shadow: 4px 4px 0 var(--coal); font-family: var(--font-mono); }
    .personaggio.scelto { background: var(--acid); box-shadow: 5px 5px 0 var(--tomato); }
    .anteprima { width: 18px; height: 24px; flex: none; background-repeat: no-repeat; background-size: 90px 96px; image-rendering: pixelated; }
    .via { padding: 14px 18px; background: var(--tomato); color: var(--paper-hi); border: 3px solid var(--coal); box-shadow: 5px 5px 0 var(--coal); font-family: var(--font-mono); font-weight: 700; }
    .avviso { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); padding: 5px 10px; background: var(--mustard); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: .66rem; z-index: 7; }
    .bussola { position: absolute; top: 40px; left: 4px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 4px 5px 3px; background: var(--paper-hi); border: 2px solid var(--coal); box-shadow: 3px 3px 0 var(--coal); font-family: var(--font-mono); z-index: 4; }
    .bussola-titolo { font-size: 9px; letter-spacing: .12em; opacity: .66; }
    .bussola-rosa { display: block; width: 58px; height: 58px; }
    .bussola-rosa .ago { transform-box: fill-box; transform-origin: center; }
    .bussola-rosa .lettere text { font-family: var(--font-mono); font-size: 8px; font-weight: 700; fill: var(--coal); text-anchor: middle; }
    .bussola b { font-size: 11px; line-height: 1; letter-spacing: .06em; }
    .caldo { position: absolute; top: 40px; right: 4px; display: flex; flex-direction: column; align-items: flex-end; gap: 1px; padding: 4px 7px; background: var(--paper-hi); border: 2px solid var(--coal); box-shadow: 3px 3px 0 var(--coal); font-family: var(--font-mono); z-index: 4; }
    .nome-mappa { position: absolute; z-index: 2; padding: 2px 5px; background: var(--paper-hi); border: 2px solid var(--coal); box-shadow: 2px 2px 0 var(--coal); font-family: var(--font-mono); font-size: 11px; font-weight: 700; line-height: 1; letter-spacing: .02em; white-space: nowrap; pointer-events: none; transform: translate(-50%, calc(-100% - 48px)); }
    .scala-mappa { position: absolute; right: 14px; bottom: 12px; width: calc(100% / 7.5); z-index: 2; display: flex; flex-direction: column; gap: 2px; padding: 3px 5px 4px; background: var(--paper-hi); border: 2px solid var(--coal); box-shadow: 3px 3px 0 var(--coal); font-family: var(--font-mono); pointer-events: none; }
    .scala-mappa i { display: block; height: 8px; border-left: 3px solid var(--coal); border-right: 3px solid var(--coal); border-bottom: 3px solid var(--coal); }
    .scala-mappa span { text-align: center; font-size: 11px; font-weight: 700; line-height: 1; letter-spacing: .04em; }
    .luogo-mappa { position: absolute; left: 14px; bottom: 12px; z-index: 2; padding: 4px 7px; background: var(--paper-hi); border: 2px solid var(--coal); box-shadow: 3px 3px 0 var(--coal); font-family: var(--font-mono); font-size: 11px; font-weight: 700; line-height: 1; letter-spacing: .04em; pointer-events: none; }
    .caldo span { font-size: .46rem; letter-spacing: .12em; opacity: .62; }
    .caldo b { font-size: .6rem; letter-spacing: .06em; }
    .caldo span { font-size: .42rem; }
    .caldo.ice { background: var(--cobalt); color: var(--paper-hi); }
    .caldo.cold { background: var(--paper-hi); }
    .caldo.warm { background: var(--mustard); }
    .caldo.hot { background: var(--tomato); color: var(--paper-hi); }
    .caldo.here { background: var(--mint); color: var(--coal); animation: pulso-here 0.6s ease-in-out infinite alternate; }
    @keyframes pulso-here { from { transform: scale(1); } to { transform: scale(1.08); } }
    .pad { position: absolute; inset: 0; touch-action: none; pointer-events: none; }
    /* Solo in gioco il pad cattura il dito: in lobby lascia cliccare DONNA. */
    .pad.attivo { pointer-events: auto; }
    .base { position: absolute; left: 22px; bottom: 22px; width: 112px; height: 112px; display: grid; place-items: center; border: 3px solid var(--coal); border-radius: 50%; background: color-mix(in srgb, var(--paper-hi) 42%, transparent); opacity: .42; }
    .base.attiva { opacity: .75; }
    .manopola { width: 54px; height: 54px; border: 3px solid var(--coal); border-radius: 50%; background: var(--acid); }
    .errore { max-width: 720px; margin: 0; padding: 8px 10px; background: var(--tomato); color: var(--paper-hi); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: .74rem; }
    /* FF-11: le media query stanno DOPO le regole base, o a parità di
       specificità vincerebbe la cornice da tavolo. */
    /* Telefono ruotato: la caccia prende tutto lo schermo, senza cornice da
       tavolo né fasce nere. */
    @media (orientation: landscape) {
      .pagina { padding: 0; min-height: 100dvh; }
      .telefono { width: 100vw; height: 100dvh; max-width: none; }
      .cornice { width: 100%; height: 100%; padding: 0; border: 0; box-shadow: none; }
      .schermo { width: 100%; height: 100%; aspect-ratio: auto; border: 0; }
    }
    /* FF-11: in verticale la mappa prende tutto lo schermo con una vista
       verticale vera (canvas da 240 px logici, non stirato): HUD in cima,
       joystick nella fascia sotto, bussola e caldo/freddo fuori dal campo. */
    @media (orientation: portrait) {
      :host { height: 100dvh; min-height: 0; overflow: hidden; }
      .pagina { display: block; height: 100dvh; min-height: 0; padding: 0; }
      .telefono { width: 100%; height: 100dvh; max-width: none; }
      .cornice { width: 100%; height: 100%; padding: 0; border: 0; box-shadow: none; background: var(--paper); }
      .schermo {
        width: 100%; height: 100%; aspect-ratio: auto; border: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr) auto;
        grid-template-areas: 'hud' 'campo' 'fascia';
      }
      .hud {
        grid-area: hud; position: relative; inset: auto; z-index: 3;
        gap: 4px; padding: 6px 8px; background: var(--paper);
        border-bottom: 3px solid var(--coal);
      }
      .dato { gap: 4px; padding: 2px 7px; }
      .dato em { font-size: 11px; }
      .dato b { font-size: 16px; }
      .dato.nome b { font-size: 13px; }
      .campo { grid-area: campo; position: relative; inset: auto; min-width: 0; min-height: 0; overflow: hidden; }
      .fascia {
        grid-area: fascia; display: flex; align-items: center; gap: 10px;
        height: clamp(132px, 20dvh, 168px);
        padding: 8px 12px calc(8px + env(safe-area-inset-bottom, 0px));
        background: var(--paper-2); border-top: 3px solid var(--coal);
      }
      .pad { order: 1; position: relative; inset: auto; flex: 1 1 auto; min-width: 0; height: 100%; }
      .bussola { order: 2; position: static; inset: auto; z-index: auto; flex: none; gap: 2px; padding: 5px 6px 4px; }
      .bussola-titolo { font-size: 8px; }
      .bussola-rosa { width: 58px; height: 58px; }
      .bussola b { font-size: 11px; }
      .caldo { order: 3; position: static; inset: auto; z-index: auto; flex: none; align-items: center; min-width: 78px; gap: 2px; padding: 6px 8px; text-align: center; }
      .caldo span { font-size: .5rem; letter-spacing: .1em; }
      .caldo b { font-size: .68rem; letter-spacing: .04em; }
      .base { left: calc(50% - 48px); top: calc(50% - 48px); bottom: auto; width: 96px; height: 96px; }
      .manopola { width: 46px; height: 46px; }
      .nome-mappa { font-size: 12px; transform: translate(-50%, calc(-100% - 40px)); }
      /* La vista verticale è larga 45 m: 10 m sono 2/9 della larghezza. */
      .scala-mappa { width: calc(100% / 4.5); right: 10px; bottom: 10px; }
      .luogo-mappa { left: 10px; bottom: 10px; }
      .avviso {
        position: relative; grid-area: campo; align-self: start; justify-self: center;
        margin-top: 10px; transform: none;
      }
      .errore {
        position: fixed; left: 10px; right: 10px; z-index: 8;
        bottom: calc(clamp(132px, 20dvh, 168px) + 10px);
      }
    }
    /* Schermi stretti (320-430 px): HUD, bussola, scala e joystick restano
       leggibili e dentro lo schermo, anche con nomi squadra lunghi come
       MANUALE-1. */
    @media (orientation: portrait) and (max-width: 430px) {
      .hud { gap: 2px; padding: 3px 5px; }
      .dato { gap: 2px; padding: 1px 3px; }
      .dato em { font-size: 9px; letter-spacing: 0; }
      .dato b { font-size: 13px; }
      .dato.nome b { font-size: 10px; letter-spacing: 0; }
      .bussola { padding: 4px 5px 3px; }
      .bussola-rosa { width: 48px; height: 48px; }
      .bussola b { font-size: 10px; }
      .caldo { min-width: 72px; padding: 5px 6px; }
      .base { left: calc(50% - 44px); top: calc(50% - 44px); width: 88px; height: 88px; }
      .manopola { width: 42px; height: 42px; }
      .scala-mappa { padding: 3px 3px 4px; }
      .scala-mappa span { font-size: 9px; white-space: nowrap; }
    }
    @media (orientation: portrait) and (max-width: 360px) {
      .fascia { gap: 8px; padding-left: 8px; padding-right: 8px; }
      .bussola-rosa { width: 44px; height: 44px; }
      .caldo { min-width: 68px; padding: 5px; }
    }
  `],
})
export class CacciaPlayComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly fase = signal<CacciaPhase>('LOBBY');
  readonly secondi = signal(180);
  readonly punti = signal(0);
  readonly tesori = signal(0);
  readonly squadra = signal('');
  readonly personaggio = signal<'uomo' | 'donna'>('uomo');
  readonly tema = signal(CACCIA_TEMA_DEFAULT);
  readonly mappaSlug = signal('palata');
  readonly entrato = signal(false);
  readonly inAttesa = signal(false);
  readonly luogo = signal<string | null>(null);
  readonly tesoriVisibili = signal<CacciaVisibleTreasure[]>([]);
  readonly tesoriTrovati = signal<{ x: number; y: number }[]>([]);
  readonly mappaPronta = signal(false);
  readonly errore = signal<string | null>(null);
  readonly avviso = signal<string | null>(null);
  readonly caldoFreddo = signal<'ice' | 'cold' | 'warm' | 'hot' | 'here' | null>(null);
  readonly bussola = signal<'N' | 'NE' | 'E' | 'SE' | 'S' | 'SO' | 'O' | 'NO' | null>(null);
  readonly bussolaGradi = computed(() => {
    const direzione = this.bussola();
    const settori = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
    const indice = direzione ? settori.indexOf(direzione) : -1;
    return indice < 0 ? 0 : indice * 45;
  });
  readonly caldoLabel = computed(() => {
    const band = this.caldoFreddo();
    return band === 'here' ? 'QUI!' : band === 'hot' ? 'CALDO' : band === 'warm' ? 'TIEPIDO' : band === 'cold' ? 'FREDDO' : band === 'ice' ? 'GHIACCIO' : '';
  });

  private readonly api = inject(CacciaApiService);
  private readonly audio = inject(CacciaAudioCues);
  private readonly reliability = inject(ReliabilityService);
  private readonly ws = inject(WebSocketService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly personaggioRef = viewChild.required<ElementRef<HTMLCanvasElement>>('ominoHd');
  private readonly tagRef = viewChild<ElementRef<HTMLElement>>('tag');
  private readonly padRef = viewChild.required<ElementRef<HTMLElement>>('pad');
  private readonly baseRef = viewChild.required<ElementRef<HTMLElement>>('base');
  private readonly knobRef = viewChild.required<ElementRef<HTMLElement>>('knob');
  private readonly campoRef = viewChild.required<ElementRef<HTMLElement>>('campo');
  private map: CacciaMap | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private personaggioCtx: CanvasRenderingContext2D | null = null;
  private chunks: CacciaChunks | null = null;
  private body: Body = newBody(0, 0);
  private camera: Camera = newCamera();
  /** Il server ha già dettato la posizione: la mappa non deve sovrascriverla. */
  private posizioneDalServer = false;
  /** Slug della mappa in caricamento: due stati privati non avviano due load. */
  private mappaInCorso: string | null = null;
  private readonly world = { width: 0, height: 0 };
  /** Vista in metri del canvas corrente: 90×42 in orizzontale, 45×N in verticale. */
  private readonly view = { width: PHONE_VIEW_METERS.width, height: PHONE_VIEW_METERS.height };
  private pointerId: number | null = null;
  private baseClient = { x: 0, y: 0 };
  private stick = { x: 0, y: 0 };
  private frame = 0;
  private resizeObserver?: ResizeObserver;
  private lastFrame = 0;
  private lastSend = 0;
  private seq = 0;
  private gameId = 1;
  private joinRichiesto = false;
  private joinTimer?: ReturnType<typeof setTimeout>;
  private timer?: ReturnType<typeof setInterval>;
  /** Se la pagina era aperta prima del round, rilegge lo stato finché la regia parte. */
  private attesaTimer?: ReturnType<typeof setInterval>;
  private lastCaldoAt = 0;
  private passoAccum = 1.7;
  private passoVariante = 0;
  private passoFase = 0;

  readonly tempoLabel = computed(() => {
    const secondi = Math.max(0, this.secondi());
    return `${Math.floor(secondi / 60)}:${String(secondi % 60).padStart(2, '0')}`;
  });

  nomeMappa(): string {
    return this.map?.manifest.name ?? 'MAPPA';
  }

  anteprima(genere: CacciaGenere): string {
    return `url("${personaggioUrl(this.mappaSlug(), this.tema(), genere)}")`;
  }

  ngOnInit(): void {
    const params = new URLSearchParams(window.location.search);
    this.gameId = Number(params.get('game')) || Number(localStorage.getItem('activeGameId')) || 1;
    const player = params.get('player') || localStorage.getItem('playerName')
      || localStorage.getItem('nickname') || '';
    if (!player) {
      void this.router.navigateByUrl('/play');
      return;
    }
    this.squadra.set(player);
    this.ws.cacciaPrivate$.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((event) => this.applica(event));
    // La connessione può arrivare dopo il tocco su «ENTRA IN LOBBY»: appena
    // c'è, il join rimasto in sospeso riparte senza un secondo tocco.
    this.ws.connectedAt$.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.joinRichiesto && !this.entrato()) this.tentaJoin();
      });
    void this.avvia(player);
  }

  ngAfterViewInit(): void {
    const canvas = this.canvasRef().nativeElement;
    this.ctx = canvas.getContext('2d', { alpha: false });
    // La mappa è pixel art ingrandita 2×: niente sfocatura.
    if (this.ctx) this.ctx.imageSmoothingEnabled = false;
    const hd = this.personaggioRef().nativeElement.getContext('2d');
    if (hd) {
      hd.imageSmoothingEnabled = true;
      this.personaggioCtx = hd;
    }
    this.aggiornaCanvas();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.aggiornaCanvas());
      this.resizeObserver.observe(this.campoRef().nativeElement);
    }
    this.frame = requestAnimationFrame(this.loop);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    if (this.timer) clearInterval(this.timer);
    if (this.attesaTimer) clearInterval(this.attesaTimer);
    if (this.joinTimer) clearTimeout(this.joinTimer);
  }

  scegli(personaggio: 'uomo' | 'donna'): void {
    if (this.personaggio() === personaggio) return;
    this.personaggio.set(personaggio);
    void this.audio.handle({ sound: 'cacciaScelta' });
  }

  entra(): void {
    if (this.entrato()) return;
    this.joinRichiesto = true;
    this.tentaJoin();
  }

  /**
   * BUG-CACCIA-04: il join si ritenta finché il socket non lo accetta, così il
   * primo tocco basta. Al successo la scritta rossa sparisce e non torna.
   */
  private tentaJoin(): void {
    if (this.entrato() || !this.joinRichiesto) return;
    if (this.joinTimer) {
      clearTimeout(this.joinTimer);
      this.joinTimer = undefined;
    }
    if (this.ws.sendCacciaJoin(this.gameId, this.squadra(), this.personaggio())) {
      this.errore.set(null);
      this.entrato.set(true);
      this.avviso.set('IN ATTESA DELLA REGIA');
      this.audio.handle({ sound: 'cacciaConferma' });
      return;
    }
    this.errore.set(JOIN_ERROR);
    this.joinTimer = setTimeout(() => this.tentaJoin(), JOIN_RETRY_MS);
  }

  onPadDown(event: PointerEvent): void {
    if (this.fase() !== 'PLAY' || !this.entrato() || !this.mappaPronta() || this.pointerId !== null) return;
    this.pointerId = event.pointerId;
    const pad = this.padRef().nativeElement;
    pad.setPointerCapture(event.pointerId);
    const rect = pad.getBoundingClientRect();
    const base = this.baseRef().nativeElement;
    const size = base.offsetWidth || 112;
    const half = size / 2;
    const margin = 12;
    // Il centro del joystick va sotto il dito, non il suo angolo in alto a
    // sinistra; la base resta dentro il pad.
    const left = Math.min(
      Math.max(event.clientX - rect.left - half, margin),
      Math.max(margin, rect.width - size - margin),
    );
    const top = Math.min(
      Math.max(event.clientY - rect.top - half, margin),
      Math.max(margin, rect.height - size - margin),
    );
    base.style.left = `${left}px`;
    base.style.top = `${top}px`;
    base.style.bottom = 'auto';
    base.classList.add('attiva');
    this.baseClient = { x: rect.left + left + half, y: rect.top + top + half };
    this.setKnob(0, 0);
    this.stick = { x: 0, y: 0 };
    // FF-11: nessuno schermo pieno obbligatorio e nessun blocco di
    // orientamento. Il gioco resta verticale, come il telefono dell'utente.
  }

  onPadMove(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId || this.fase() !== 'PLAY') return;
    const dx = (event.clientX - this.baseClient.x) / KNOB_RADIUS_PX;
    const dy = (event.clientY - this.baseClient.y) / KNOB_RADIUS_PX;
    const length = Math.hypot(dx, dy);
    const scale = length > 1 ? 1 / length : 1;
    this.stick = { x: dx * scale, y: dy * scale };
    this.setKnob(dx * scale * KNOB_RADIUS_PX, dy * scale * KNOB_RADIUS_PX);
  }

  onPadUp(event: PointerEvent): void {
    if (this.pointerId !== event.pointerId) return;
    this.pointerId = null;
    this.stick = { x: 0, y: 0 };
    this.baseRef().nativeElement.classList.remove('attiva');
    this.setKnob(0, 0);
  }

  private async avvia(player: string): Promise<void> {
    try {
      const paired = await this.reliability.start(this.gameId, 'REMOTE', player);
      if (!paired) {
        this.errore.set('Sessione telefono non disponibile: rientra da /play.');
        return;
      }
      this.ws.subscribeToCaccia(this.gameId, player);
      await this.ricarica(player);
      this.timer = setInterval(() => {
        if (this.fase() === 'PLAY') this.secondi.update((value) => Math.max(0, value - 1));
      }, 1000);
      // La pagina può essere già aperta quando la TV apre il round: senza
      // questa rilettura resterebbe su «attesa della regia» per sempre.
      this.attesaTimer = setInterval(() => {
        const inLobby = this.entrato() && (this.fase() === 'LOBBY' || this.fase() === 'INTRO');
        const inPlay = this.entrato() && this.fase() === 'PLAY';
        if (this.inAttesa() || inLobby || inPlay) void this.ricarica(player).catch(() => undefined);
      }, 2500);
    } catch (error) {
      this.errore.set(`Caccia non raggiungibile: ${messaggio(error)}`);
    }
  }

  private async ricarica(player: string): Promise<void> {
    const state = await new Promise<CacciaPrivateState>((resolve, reject) => {
      this.api.state(this.gameId, player).subscribe({
        next: (value) => resolve(value as CacciaPrivateState), error: reject,
      });
    });
    this.applica(state);
  }

  /** Stato privato server: corregge il corpo, non calcola punti o tesori. */
  applica(state: any): void {
    if (!state || Number(state.gameId) !== this.gameId) return;
    // La vista privata può confermare l'ingresso anche senza un nuovo tocco:
    // l'avviso del join fallito non deve restare per tutta la partita.
    if (state.joined === true && this.errore() === JOIN_ERROR) this.errore.set(null);
    // B12: alla FINE il telefono torna dove era prima dell'AVVIA.
    if (state.action === 'CACCIA_NAV') {
      const to = String(state.to ?? '').toUpperCase();
      if (to === 'BACK') {
        const back = sessionStorage.getItem('cacciaReturn') || '/play';
        sessionStorage.removeItem('cacciaReturn');
        void this.router.navigateByUrl(back);
      } else if (to === 'PLAY') {
        // L'avviso può arrivare mentre la pagina mostra ancora l'attesa.
        void this.ricarica(this.squadra());
      }
      return;
    }
    if (state.active === false) {
      // Nessun round ancora aperto: non è una partita finita, è una lobby vuota.
      this.inAttesa.set(true);
      this.fase.set('LOBBY');
      this.secondi.set(0);
      return;
    }
    if (state.players && state.found) {
      this.inAttesa.set(false);
      this.fase.set(state.phase);
      this.secondi.set(Number(state.secondsLeft) || 0);
      const tesoriPrima = this.tesori();
      const puntiPrima = this.punti();
      this.punti.set(Number(state.points) || 0);
      this.tesori.set(Number(state.treasures) || 0);
      this.tesoriVisibili.set((state.visibleTreasures as CacciaVisibleTreasure[]) ?? []);
      this.tesoriTrovati.set(((state.found as any[]) ?? []).filter((f) => Number.isFinite(Number(f?.x)) && Number.isFinite(Number(f?.y))).map((f) => ({ x: Number(f.x), y: Number(f.y) })));
      if (Number(state.treasures) > tesoriPrima) {
        const diff = (Number(state.points) || 0) - puntiPrima;
        this.avviso.set(`TESORO! +${Math.max(0, diff)}`);
        setTimeout(() => this.avviso.set(null), 3000);
      }
      if (state.character === 'uomo' || state.character === 'donna') this.personaggio.set(state.character);
      this.tema.set(temaPersonaggio(state.theme));
      // Un round nuovo riparte da LOBBY con joined=false: il telefono deve
      // tornare a «CHI SEI?» e non restare dentro il round precedente.
      if (state.phase === 'LOBBY' && state.joined === false) {
        this.entrato.set(false);
        this.joinRichiesto = false;
        this.avviso.set(null);
      } else {
        this.entrato.set(Boolean(state.joined) || this.entrato());
      }
      if (state.phase === 'PLAY' && this.avviso() === 'IN ATTESA DELLA REGIA') this.avviso.set(null);
      if (state.hint) this.leggiHint(state.hint);
      this.caricaMappa(state.map?.slug);
      this.correggi(state);
      return;
    }

    this.audio.handle(state);
    if (state.kind === 'PHASE') {
      this.inAttesa.set(false);
      this.fase.set(state.phase);
      if (state.theme !== undefined) this.tema.set(temaPersonaggio(state.theme));
      if (Number.isFinite(Number(state.secondsLeft))) this.secondi.set(Number(state.secondsLeft));
      if (state.phase === 'PLAY') {
        this.avviso.set('VIA!');
        setTimeout(() => this.avviso.set(null), 1400);
      } else {
        this.caldoFreddo.set(null);
        this.bussola.set(null);
      }
      return;
    }
    if (state.kind === 'TICK') {
      this.secondi.set(Number(state.secondsLeft) || 0);
      return;
    }
    if (state.kind === 'TREASURE_FOUND') {
      this.tesoriVisibili.update((rows) => rows.filter((t) => t.id !== Number(state.treasureId)));
      if (Number.isFinite(Number(state.x)) && Number.isFinite(Number(state.y))) {
        this.tesoriTrovati.update((rows) => [...rows, { x: Number(state.x), y: Number(state.y) }]);
      }
      if (state.name === this.squadra()) {
        this.punti.update((value) => value + (Number(state.points) || 0));
        this.tesori.set(Number(state.treasures) || this.tesori() + 1);
        this.avviso.set(`TESORO! +${Number(state.points) || 0}`);
        setTimeout(() => this.avviso.set(null), 3000);
      }
      return;
    }
    if (state.kind === 'WALL') {
      this.avviso.set('MURO: CORREZIONE');
      setTimeout(() => this.avviso.set(null), 900);
      return;
    }
    if (state.action === 'CACCIA_POSITION' || state.corrected !== undefined) {
      this.fase.set(state.phase);
      this.secondi.set(Number(state.secondsLeft) || 0);
      this.punti.set(Number(state.points) || 0);
      this.tesori.set(Number(state.treasures) || 0);
      if (state.phase !== 'PLAY') {
        this.caldoFreddo.set(null);
        this.bussola.set(null);
      }
      if (state.character === 'uomo' || state.character === 'donna') this.personaggio.set(state.character);
      this.tema.set(temaPersonaggio(state.theme ?? this.tema()));
      // La vista privata è l'unico stato che il telefono riceve: i tesori della
      // prova e le X già trovate vanno letti anche qui, o il forziere non compare.
      if (Array.isArray(state.visibleTreasures)) {
        this.tesoriVisibili.set(state.visibleTreasures as CacciaVisibleTreasure[]);
      }
      if (Array.isArray(state.found)) {
        this.tesoriTrovati.set((state.found as any[])
          .filter((f) => Number.isFinite(Number(f?.x)) && Number.isFinite(Number(f?.y)))
          .map((f) => ({ x: Number(f.x), y: Number(f.y) })));
      }
      if (state.hint) this.leggiHint(state.hint);
      // C-4b: dopo un refresh la vista privata è l'unica fonte che dice che la
      // squadra è ancora dentro. Senza `joined` il joystick restava spento e
      // nessuna posizione partiva; senza il campo, il server non poteva né
      // correggere il telefono né ridargli i punti del tesoro.
      this.entrato.set(Boolean(state.joined) || this.entrato());
      // La prima vista privata porta la mappa e la posizione iniziale: senza
      // caricarla qui il telefono resta fermo a (0, 0) e non manda posizioni.
      this.caricaMappa(state.map?.slug);
      // Il contatore locale riparte da zero dopo un refresh: il server rifiuta
      // i `seq` non crescenti come «stale». Si riparte dall'ultimo noto, così
      // il primo movimento non aspetta che il nuovo contatore lo superi.
      const seqPrima = this.seq;
      const lastSeq = Number(state.lastSeq);
      if (Number.isFinite(lastSeq) && lastSeq >= 0) this.seq = Math.max(this.seq, lastSeq);
      // Il server è autorevole quando corregge, quando il telefono non ha
      // ancora una posizione (refresh) o quando conosce un passo più recente.
      // Gli echi delle proprie posizioni non spostano il corpo: evita il
      // tremolio di un pacchetto in ritardo.
      if (state.corrected || !this.posizioneDalServer || lastSeq > seqPrima) this.correggi(state);
      if (state.corrected && state.reason === 'wall') this.avviso.set('MURO: CORREZIONE');
    }
  }

  /** Banda del server: il bip si fa più fitto quando il tesoro è vicino. */
  private leggiHint(hint: any): void {
    const direzione = hint?.compass;
    if (direzione === 'N' || direzione === 'NE' || direzione === 'E' || direzione === 'SE'
      || direzione === 'S' || direzione === 'SO' || direzione === 'O' || direzione === 'NO') {
      this.bussola.set(direzione);
    }
    const band = hint?.hotCold;
    if (band !== 'ice' && band !== 'cold' && band !== 'warm' && band !== 'hot' && band !== 'here') return;
    this.caldoFreddo.set(band);
    const now = Date.now();
    const periodo = band === 'hot' ? 240 : band === 'warm' ? 520 : 900;
    if (now - this.lastCaldoAt < periodo) return;
    this.lastCaldoAt = now;
    this.audio.handle({ sound: 'cacciaCaldo' });
  }

  private correggi(state: any): void {
    if (!Number.isFinite(Number(state.x)) || !Number.isFinite(Number(state.y))) return;
    const x = Number(state.x);
    const y = Number(state.y);
    // FF-12: il server valida a 6 m/s, come il client. Gli echi delle proprie
    // posizioni e gli scarti sotto la tolleranza non spostano il corpo: senza
    // questa soglia un pacchetto in ritardo riportava l'omino indietro.
    const scarto = Math.hypot(x - this.body.x, y - this.body.y);
    if (this.posizioneDalServer && !state.corrected && scarto < 0.35) return;
    this.body.x = x;
    this.body.y = y;
    this.body.direction = direction(state.direction);
    this.posizioneDalServer = true;
  }

  private caricaMappa(slug?: string): void {
    // Dopo un refresh arrivano due stati privati (la risposta HTTP e la push
    // del socket) mentre la mappa carica: senza questa guardia il secondo
    // avviava un altro load e riazzera`posizioneDalServer`, così il via della
    // mappa riportava il telefono alla partenza. Sotto carico la mappa è lenta
    // e la gara si apre; da sola no.
    if (!slug || this.map?.slug === slug || this.mappaInCorso === slug) return;
    this.mappaSlug.set(slug);
    // La posizione privata può arrivare prima che la mappa finisca di
    // caricarsi: se il server l'ha già dettata (refresh a metà caccia), il
    // via della mappa non deve riportare il telefono alla partenza.
    this.mappaInCorso = slug;
    this.mappaPronta.set(false);
    this.posizioneDalServer = false;
    void CacciaMap.load(slug, CACCIA_BASE).then(async (map) => {
      this.mappaInCorso = null;
      this.map = map;
      this.chunks = new CacciaChunks(map, CACCIA_BASE);
      this.mappaPronta.set(true);
      const start = map.start;
      if (!this.posizioneDalServer) this.body = newBody(start.x, start.y);
      this.camera = newCamera(this.body.x, this.body.y);
      this.world.width = map.widthM;
      this.world.height = map.heightM;
      clampCamera(this.camera, this.view, this.world);
    }).catch((error) => {
      this.mappaInCorso = null;
      this.mappaPronta.set(false);
      this.errore.set(`Mappa non disponibile: ${messaggio(error)}`);
    });
  }

  private setKnob(x: number, y: number): void {
    this.knobRef().nativeElement.style.transform = `translate(${x}px, ${y}px)`;
  }

  private readonly loop = (now: number): void => {
    this.frame = requestAnimationFrame(this.loop);
    const map = this.map;
    const dt = this.lastFrame === 0 ? 0 : Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (map && this.fase() === 'PLAY' && this.entrato()) {
      const input = stickInput(this.stick.x, this.stick.y);
      // Il server controlla il centro sulla griglia da 0,5 m: qui un raggio
      // piccolo lascia percorrere le strade oblique senza bloccarsi sull'angolo.
      stepBody(this.body, input, dt, (x, y) => map.isWalkable(x, y), 0.12);
      this.passoFase = walkPhase(this.passoFase, bodySpeed(this.body), dt);
      // La figura intera resta al centro: la camera guarda 3 m sopra i piedi.
      this.camera.x = this.body.x;
      this.camera.y = this.body.y - 3;
      this.world.width = map.widthM;
      this.world.height = map.heightM;
      clampCamera(this.camera, this.view, this.world);
      const speed = Math.hypot(this.body.vx, this.body.vy);
      if (speed > 0.5) {
        this.passoAccum += speed * dt;
        // A corsa il passo suona più rado: non diventa un tamburo.
        if (this.passoAccum >= (speed > 7 ? 2.6 : 1.7)) {
          this.passoAccum = 0;
          this.audio.handle({ sound: 'cacciaPasso', variant: this.passoVariante++ % 4 });
        }
      }
      this.leggiLuogo(map);
      if (now - this.lastSend >= 100) {
        this.lastSend = now;
        this.seq += 1;
        this.ws.sendCacciaPosition(
          this.gameId, this.squadra(), this.body.x, this.body.y, this.body.direction, this.seq,
        );
      }
    } else if (this.luogo() !== null) {
      this.luogo.set(null);
    }
    this.render(map);
  };

  private render(map: CacciaMap | null): void {
    const ctx = this.ctx;
    if (!ctx || !map) return;
    this.world.width = map.widthM;
    this.world.height = map.heightM;
    // La vista nasce dal canvas: in verticale è 240 px larghi (45 m) e alta
    // quanto lo schermo, così la mappa non si stira mai.
    const viewWidth = ctx.canvas.width / PHONE_PPM;
    const viewHeight = ctx.canvas.height / PHONE_PPM;
    this.view.width = viewWidth;
    this.view.height = viewHeight;
    clampCamera(this.camera, this.view, this.world);
    snapCamera(this.camera);
    const leftM = this.camera.x - viewWidth / 2;
    const topM = this.camera.y - viewHeight / 2;

    ctx.fillStyle = '#f1e4c9';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    this.chunks?.draw(ctx, leftM, topM, PHONE_PPM);
    this.disegnaTesori(ctx, leftM, topM);
    this.disegnaTrovati(ctx, leftM, topM);

    const x = (this.body.x - leftM) * PHONE_PPM;
    const y = (this.body.y - topM) * PHONE_PPM;
    this.disegnaPersonaggio(x, y);
    if (this.caldoFreddo() === 'here') this.disegnaSegnaleVicino(ctx, x, y);
    this.disegnaLuoghi(ctx, leftM, topM, map);

    // Nome e scala sono DOM: testo vero, non pixel della mappa ingranditi.
    const tag = this.tagRef()?.nativeElement;
    if (tag) {
      tag.style.left = `${((this.body.x - leftM) / viewWidth) * 100}%`;
      tag.style.top = `${((this.body.y - topM) / viewHeight) * 100}%`;
    }
  }

  /**
   * Adatta il canvas alla forma del campo: 480×224 in orizzontale (90×42 m),
   * 240 px di larghezza in verticale con l'altezza presa dallo schermo.
   * La vista si legge dal canvas, quindi la mappa resta in scala in metri e
   * non viene mai stirata; il canvas dell'omino resta il doppio.
   */
  private aggiornaCanvas(): void {
    const canvas = this.canvasRef().nativeElement;
    const hd = this.personaggioRef().nativeElement;
    const rect = this.campoRef().nativeElement.getBoundingClientRect();
    const verticale = rect.height > rect.width;
    let width = 480;
    let height = 224;
    if (verticale) {
      width = 240;
      const aspetto = rect.width > 0 && rect.height > 0 ? rect.height / rect.width : 1.6;
      height = Math.max(120, Math.round(width * aspetto));
    }
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      hd.width = width * 2;
      hd.height = height * 2;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        this.ctx = ctx;
      }
      const hdCtx = hd.getContext('2d');
      if (hdCtx) {
        hdCtx.imageSmoothingEnabled = true;
        this.personaggioCtx = hdCtx;
      }
    }
    this.view.width = width / PHONE_PPM;
    this.view.height = height / PHONE_PPM;
    clampCamera(this.camera, this.view, this.world);
  }

  /** Nomi dei luoghi sul telefono, come le targhette della TV. */
  private disegnaLuoghi(ctx: CanvasRenderingContext2D, leftM: number, topM: number, map: CacciaMap): void {
    if (!map.scene?.places) return;
    ctx.font = '700 11px "Space Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const boxes: Array<[number, number, number, number]> = [];
    for (const place of map.scene.places) {
      if (!place.short) continue;
      const x = (place.x - leftM) * PHONE_PPM;
      const y = (place.y - topM) * PHONE_PPM;
      if (x < -50 || x > ctx.canvas.width + 50 || y < -24 || y > ctx.canvas.height + 24) continue;
      const larghezza = Math.ceil(ctx.measureText(place.short).width) + 10;
      const altezza = 16;
      let bx = Math.round(x - larghezza / 2);
      let by = Math.round(y - altezza - 5);
      if (by < 2) by = Math.round(y + 6);
      bx = Math.max(2, Math.min(ctx.canvas.width - larghezza - 2, bx));
      by = Math.max(2, Math.min(ctx.canvas.height - altezza - 2, by));
      if (boxes.some(([ax, ay, aw, ah]) =>
        bx < ax + aw && bx + larghezza > ax && by < ay + ah && by + altezza > ay)) continue;
      boxes.push([bx, by, larghezza, altezza]);
      ctx.fillStyle = '#f1e4c9';
      ctx.fillRect(bx, by, larghezza, altezza);
      ctx.strokeStyle = '#15150f';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1, by + 1, larghezza - 2, altezza - 2);
      ctx.fillStyle = '#15150f';
      ctx.fillText(place.short, bx + larghezza / 2, by + altezza / 2 + 0.5);
      // Segnaposto quadro: i cerchi restano agli oggetti fisici.
      ctx.fillStyle = '#d9ff43';
      ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
      ctx.strokeStyle = '#15150f';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(x) - 3.5, Math.round(y) - 3.5, 7, 7);
    }
  }

  /** Legge il luogo più vicino, dentro il raggio del telefono. */
  private leggiLuogo(map: CacciaMap): void {
    let migliore: string | null = null;
    let distanza = LUOGO_RAGGIO_M;
    for (const place of map.scene.places) {
      if (!place.short) continue;
      const d = Math.hypot(place.x - this.body.x, place.y - this.body.y);
      if (d <= distanza) {
        distanza = d;
        migliore = place.short;
      }
    }
    if (this.luogo() !== migliore) this.luogo.set(migliore);
  }

  /** Forzieri visibili solo nella prova: sulla mappa normale non ci sono. */
  private disegnaTesori(ctx: CanvasRenderingContext2D, leftM: number, topM: number): void {
    for (const tesoro of this.tesoriVisibili()) {
      const x = (tesoro.x - leftM) * PHONE_PPM;
      const y = (tesoro.y - topM) * PHONE_PPM;
      if (x < -24 || x > ctx.canvas.width + 24 || y < -24 || y > ctx.canvas.height + 24) continue;
      const bx = Math.round(x) - 8;
      const by = Math.round(y) - 7;
      // Forziere: bordo e ombra pieni, coperchio mustard, corpo cobalto.
      ctx.fillStyle = '#15150f';
      ctx.fillRect(bx + 2, by + 3, 16, 12);
      ctx.fillRect(bx, by, 16, 12);
      ctx.fillStyle = '#2f5bff';
      ctx.fillRect(bx + 2, by + 2, 12, 8);
      ctx.fillStyle = '#ffc53d';
      ctx.fillRect(bx + 2, by + 2, 12, 4);
      ctx.fillStyle = '#15150f';
      ctx.fillRect(bx + 2, by + 5, 12, 1);
      ctx.fillStyle = '#d9ff43';
      ctx.fillRect(bx + 7, by + 6, 2, 3);
    }
  }

  /** Gruzzolo: segno sul luogo dove un tesoro è stato scovato. */
  private disegnaTrovati(ctx: CanvasRenderingContext2D, leftM: number, topM: number): void {
    for (const trovato of this.tesoriTrovati()) {
      const x = (trovato.x - leftM) * PHONE_PPM;
      const y = (trovato.y - topM) * PHONE_PPM;
      if (x < -12 || x > ctx.canvas.width + 12 || y < -12 || y > ctx.canvas.height + 12) continue;
      const cx = Math.round(x);
      const cy = Math.round(y);
      // Timbro a X: carta, inchiostro, ombra piena.
      ctx.fillStyle = '#15150f';
      ctx.fillRect(cx - 7, cy - 1, 14, 2);
      ctx.fillRect(cx - 1, cy - 7, 2, 14);
      ctx.fillStyle = '#d9ff43';
      ctx.fillRect(cx - 5, cy - 5, 4, 4);
      ctx.fillRect(cx + 1, cy - 5, 4, 4);
      ctx.fillRect(cx - 5, cy + 1, 4, 4);
      ctx.fillRect(cx + 1, cy + 1, 4, 4);
      ctx.strokeStyle = '#15150f';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 6, cy - 6, 12, 12);
    }
  }

  /** Segnale a terra quando il tesoro è praticamente sotto i piedi. */
  private disegnaSegnaleVicino(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const t = (Date.now() % 900) / 900;
    const r = 14 + t * 10;
    ctx.strokeStyle = '#15150f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#d9ff43';
    ctx.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
    ctx.strokeStyle = '#15150f';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(x) - 3.5, Math.round(y) - 3.5, 7, 7);
  }

  /** Omino a 2× su un canvas separato, poi ridotto: bordi meno scalettati. */
  private disegnaPersonaggio(x: number, y: number): void {
    const ctx = this.personaggioCtx;
    if (!ctx) return;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.save();
    ctx.scale(2, 2);
    ctx.translate(x, y);
    ctx.scale(0.5, 0.5);
    disegnaOmbra(ctx, 0, 0);
    disegnaOminoHd(ctx, {
      x: 0, y: 0, direction: this.body.direction,
      frame: walkColumn(this.passoFase, bodySpeed(this.body)),
      genere: this.personaggio(),
      maglia: '#d9ff43', pantaloni: '#2f5bff',
    });
    ctx.restore();
  }
}

function direction(raw: unknown): Direction {
  return raw === 'su' || raw === 'sinistra' || raw === 'destra' ? raw : 'giu';
}

function messaggio(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function stickInput(x: number, y: number): { x: number; y: number } {
  const length = Math.hypot(x, y);
  return length > 1 ? { x: x / length, y: y / length } : { x, y };
}
