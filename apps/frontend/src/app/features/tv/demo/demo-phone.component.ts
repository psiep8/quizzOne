import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  signal,
} from '@angular/core';
import { DEMO_FIXTURES } from './demo-fixtures';

/**
 * La battuta TOCCA: il telefono, con la cornice vera da 390 px.
 *
 * Le schermate sono miniature fedeli del telefono di gioco: stesse etichette
 * dei pulsanti veri (PRENOTATI, CARTA/STO, STOP, CONFERMA E ENTRA), stesso
 * tema, stessa gerarchia. Il componente del telefono vero non si può accendere
 * senza il canale live e il token del tavolo: la scelta è dichiarata nel
 * registro, non nascosta.
 */
@Component({
  selector: 'app-demo-phone',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dp-wrap" [class.dp-reduced]="reduced">
      <div class="dp-device">
        <div class="dp-screen">
          <header class="dp-head">
            <span class="dp-brand">quizzOne</span>
            <span class="dp-team">TAVOLO 3</span>
          </header>

          <div class="dp-body">
            @switch (key) {
              @case ('QUIZ') {
                <span class="dp-step">DOMANDA 2/4 · 9s</span>
                <b class="dp-question">Quale città ha il Colosseo?</b>
                <div class="dp-grid">
                  @for (option of f.QUIZ.options; track option; let i = $index) {
                    <span class="dp-answer" [class.tap]="i === f.QUIZ.answer">{{ letter(i) }} {{ option }}</span>
                  }
                </div>
              }
              @case ('IMAGE_BLUR') {
                <span class="dp-step">INDIZIO 1 DI 3</span>
                <b class="dp-question">Chi è?</b>
                <span class="dp-hint">La foto si schiarisce in TV</span>
                <span class="dp-big-btn">PRENOTATI!</span>
              }
              @case ('MUSIC') {
                <span class="dp-step">PRIMO ASCOLTO</span>
                <b class="dp-question">Titolo o artista?</b>
                <span class="dp-hint">La finestra resta 5 secondi</span>
                <span class="dp-big-btn">PRENOTA E RISPONDI!</span>
              }
              @case ('WHEEL_OF_FORTUNE') {
                <span class="dp-step">PROVERBIO 1/2</span>
                <b class="dp-question">La frase è pronta?</b>
                <span class="dp-big-btn">PRENOTA E RISPONDI!</span>
              }
              @case ('TIMELINE') {
                <span class="dp-step">4 CARTE · INVIO AUTOMATICO</span>
                @for (event of f.TIMELINE.events; track event.year) {
                  <span class="dp-card">{{ event.year }} · {{ event.label }}</span>
                }
                <span class="dp-hint">Trascina per cambiare l’ordine</span>
              }
              @case ('TIME_BUZZER') {
                <span class="dp-step">MANCHE 2/3 · SENSAZIONE</span>
                <span class="dp-stop">STOP</span>
                <span class="dp-hint">Nessun cronometro: vai a memoria</span>
              }
              @case ('BOMBA') {
                <span class="dp-step">TOCCA A TE · {{ f.BOMBA.timer }}s</span>
                <div class="dp-board">
                  @for (cell of f.BOMBA.cells.slice(0, 9); track cell.id) {
                    <span class="dp-cell" [class.used]="cell.used">{{ cell.label }}</span>
                  }
                </div>
                <span class="dp-hint">Una casella, poi il turno passa</span>
              }
              @case ('SPEED_RUSH') {
                <span class="dp-step">PROVA 7 · 3s</span>
                <b class="dp-question">{{ f.SPEED_RUSH.question }}</b>
                <div class="dp-grid two">
                  @for (option of f.SPEED_RUSH.options; track option; let i = $index) {
                    <span class="dp-answer" [class.tap]="i === 1">{{ option }}</span>
                  }
                </div>
              }
              @case ('TENNIS_BATTLE') {
                <span class="dp-step">TOCCA A TE · 30-40</span>
                <b class="dp-question">Capitale del Portogallo?</b>
                <div class="dp-grid two">
                  <span class="dp-answer tap">LISBONA</span>
                  <span class="dp-answer">PORTO</span>
                </div>
              }
              @case ('ARENA') {
                <span class="dp-step">NEL CERCHIO 9</span>
                <b class="dp-question">Il Nilo è il fiume più lungo d’Africa?</b>
                <div class="dp-grid two">
                  <span class="dp-answer">VERO</span>
                  <span class="dp-answer tap">FALSO</span>
                </div>
              }
              @case ('ULTIMA_SPIAGGIA') {
                <span class="dp-step">SCEGLI IL LIVELLO</span>
                <div class="dp-levels">
                  @for (level of f.ULTIMA_SPIAGGIA.levels; track level) {
                    <span class="dp-level" [class.tap]="level === 500">{{ level }}</span>
                  }
                </div>
                <span class="dp-hint">Ognuno si usa una volta sola</span>
              }
              @case ('AZZARDO') {
                <span class="dp-step">12 FICHES · MANCHE {{ f.AZZARDO.round }}/8</span>
                @for (number of f.AZZARDO.numbers; track number) {
                  <span class="dp-bet"><b>{{ number }}</b><em>− 0 +</em></span>
                }
              }
              @case ('BIGLIE') {
                <span class="dp-step">SCEGLI LA BIGLIA</span>
                <div class="dp-grid three">
                  <span class="dp-marble tap">1</span>
                  <span class="dp-marble">2</span>
                  <span class="dp-marble">3</span>
                </div>
                <span class="dp-hint">Resta la stessa per due gare</span>
              }
              @case ('KARAOKE') {
                <span class="dp-step">LA MUSICA SI È FERMATA</span>
                <b class="dp-question">Chi prende il microfono?</b>
                <span class="dp-big-btn">PRENOTA IL MICROFONO</span>
              }
              @case ('BONUS_SETTE_E_MEZZO') {
                <span class="dp-step">LA TUA MANO · {{ f.SETTE_E_MEZZO.total }}</span>
                @for (card of f.SETTE_E_MEZZO.cards; track card) {
                  <span class="dp-card small">{{ card }}</span>
                }
                <div class="dp-grid two">
                  <span class="dp-answer tap">CARTA</span>
                  <span class="dp-answer">STO</span>
                </div>
              }
              @case ('BONUS_CACCIA') {
                <span class="dp-step">MAPPA · 5:00</span>
                <div class="dp-joystick">
                  <span class="dp-stick"></span>
                </div>
                <span class="dp-hint">Passa sopra al tesoro per prenderlo</span>
              }
              @case ('BONUS_CAVALLO') {
                <span class="dp-step">DOMANDA 4/8</span>
                <b class="dp-question">Chi ha diretto «La dolce vita»?</b>
                <div class="dp-grid two">
                  <span class="dp-answer tap">FELLINI</span>
                  <span class="dp-answer">VISCONTI</span>
                </div>
              }
              @case ('BONUS_CASINO') {
                <span class="dp-step">MANCHE 5/7 · NUMERO SECCO</span>
                <b class="dp-question">Scegli un numero, resta tre girate</b>
                <div class="dp-grid three">
                  <span class="dp-marble tap">17</span>
                  <span class="dp-marble">7</span>
                  <span class="dp-marble">32</span>
                </div>
              }
              @default {
                <span class="dp-step">PRIMO INGRESSO</span>
                <b class="dp-question">Come si chiama il tuo tavolo?</b>
                <span class="dp-input">TAVOLO 3</span>
                <span class="dp-big-btn">CONFERMA E ENTRA</span>
              }
            }
          </div>

          <footer class="dp-foot">
            <span class="dp-foot-team">TAVOLO 3</span>
            <span class="dp-foot-points">240 PT</span>
            <span class="dp-foot-dot"></span>
          </footer>
        </div>
        <!-- Il dito: una mano che indica, non un pallino. La punta tocca il
             controllo e il resto resta fuori dalla cornice. -->
        <svg class="dp-finger" [class.tap]="tapped()" viewBox="0 0 64 84"
          aria-hidden="true" focusable="false">
          <path class="dp-finger-hand"
            d="M14 46h36a8 8 0 0 1 8 8v16a10 10 0 0 1-10 10H26a10 10 0 0 1-10-10V46z" />
          <path class="dp-finger-tip"
            d="M26 40V10a7 7 0 0 1 14 0v30z" />
          <path class="dp-finger-nail" d="M29 8h8" />
        </svg>
      </div>
      <span class="dp-end" aria-hidden="true"></span>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; min-height: 0; }
    /* La cornice non tocca l'intestazione: la fascia respira sopra e sotto. */
    .dp-wrap { position: relative; box-sizing: border-box; height: 100%; min-height: 0; display: flex; align-items: stretch; justify-content: center; padding: 22px 0 16px; }
    .dp-device { position: relative; box-sizing: border-box; width: 390px; height: auto; padding: 10px; background: var(--coal); border-radius: 30px; box-shadow: 12px 12px 0 var(--mustard); }
    .dp-screen { position: relative; box-sizing: border-box; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; height: 100%; min-height: 0; background: var(--paper); color: var(--coal); border: 3px solid var(--coal); overflow: hidden; }
    .dp-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px; background: var(--bg-0); color: var(--paper); }
    .dp-brand { font-family: var(--font-display); font-size: 20px; letter-spacing: .04em; }
    .dp-team { padding: 2px 8px; background: var(--acid); color: var(--coal); font-family: var(--font-mono); font-size: 14px; font-weight: 800; }
    .dp-body { display: flex; flex-direction: column; gap: 8px; padding: 10px; min-height: 0; overflow: hidden; }
    .dp-step { font-family: var(--font-mono); font-size: 15px; font-weight: 800; letter-spacing: .1em; color: var(--tomato); }
    .dp-question { font-family: var(--font-display); font-size: 26px; line-height: 1.02; font-weight: 400; text-transform: uppercase; }
    .dp-hint { font-family: var(--font-mono); font-size: 14px; font-weight: 700; color: color-mix(in srgb, var(--coal) 70%, transparent); }
    .dp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
    .dp-grid.two { grid-template-columns: 1fr 1fr; }
    .dp-grid.three { grid-template-columns: repeat(3, 1fr); }
    .dp-answer { display: flex; align-items: center; justify-content: center; gap: 4px; min-height: 52px; padding: 6px; background: var(--paper-hi); border: 3px solid var(--coal); box-shadow: 3px 3px 0 var(--coal); font-family: var(--font-mono); font-size: 17px; font-weight: 800; text-align: center; }
    .dp-answer.tap, .dp-tap { background: var(--acid); }
    .dp-big-btn { margin-top: auto; padding: 16px 10px; background: var(--tomato); color: var(--paper-hi); border: 3px solid var(--coal); box-shadow: 4px 4px 0 var(--coal); font-family: var(--font-mono); font-size: 18px; font-weight: 800; text-align: center; }
    .dp-card { padding: 8px 10px; background: var(--paper-hi); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 15px; font-weight: 700; }
    .dp-card.small { font-size: 13px; }
    .dp-stop { display: grid; place-items: center; width: 170px; height: 170px; margin: 6px auto; border-radius: 50%; background: var(--tomato); color: var(--paper-hi); border: 5px solid var(--coal); font-family: var(--font-display); font-size: 42px; }
    .dp-board { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
    .dp-cell { display: grid; place-items: center; min-height: 46px; background: var(--paper-hi); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 13px; font-weight: 800; }
    .dp-cell.used { background: var(--bg-1); color: var(--paper); }
    .dp-levels { display: flex; flex-direction: column; gap: 6px; }
    .dp-level { padding: 8px; background: var(--paper-hi); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 20px; font-weight: 800; text-align: center; }
    .dp-bet { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: var(--paper-hi); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 18px; font-weight: 800; }
    .dp-bet em { font-style: normal; font-size: 15px; }
    .dp-marble { display: grid; place-items: center; aspect-ratio: 1; border-radius: 50%; background: var(--mustard); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 20px; font-weight: 800; }
    .dp-marble.tap { background: var(--acid); }
    .dp-joystick { position: relative; width: 180px; height: 180px; margin: 8px auto; border-radius: 50%; background: var(--bg-1); border: 4px solid var(--coal); }
    .dp-stick { position: absolute; left: 50%; top: 50%; width: 74px; height: 74px; margin: -37px; border-radius: 50%; background: var(--acid); border: 4px solid var(--coal); animation: dp-stick 2.4s ease-in-out infinite alternate; }
    .dp-input { padding: 10px 12px; background: var(--paper-hi); border: 3px solid var(--coal); font-family: var(--font-mono); font-size: 18px; font-weight: 700; }
    .dp-foot { display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; border-top: 3px solid var(--coal); }
    .dp-foot-team { font-family: var(--font-mono); font-size: 12px; font-weight: 700; }
    .dp-foot-points { margin-left: auto; margin-right: 10px; font-family: var(--font-mono); font-size: 14px; font-weight: 800; color: var(--tomato); }
    .dp-foot-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--acid); border: 2px solid var(--coal); }
    /* Il dito è una mano disegnata: carta e inchiostro, punta tonda perché è
       un dito vero, non una decorazione. */
    .dp-finger { position: absolute; right: 16%; bottom: 14%; width: 58px; height: 76px; overflow: visible; transform-origin: 50% 100%; transform: rotate(-8deg); animation: dp-finger 2.8s ease-in-out forwards; }
    .dp-finger-hand, .dp-finger-tip { fill: var(--paper-hi); stroke: var(--coal); stroke-width: 3; stroke-linejoin: round; }
    .dp-finger-tip { fill: var(--mustard); }
    .dp-finger-nail { stroke: var(--coal); stroke-width: 2; stroke-linecap: round; }
    .dp-end { position: absolute; inset: 0; pointer-events: none; animation: demoSceneEnd 5s linear forwards; }

    @keyframes dp-stick { from { transform: translate(-34px, 8px); } to { transform: translate(26px, -18px); } }
    @keyframes dp-finger { 0%, 45% { transform: rotate(-8deg) translate(0, 6px) scale(1); opacity: .8; } 62% { transform: rotate(-4deg) translate(0, 0) scale(.94); opacity: 1; } 74% { transform: rotate(-8deg) translate(0, 6px) scale(1); opacity: .8; } 100% { transform: rotate(-8deg) translate(0, 6px) scale(1); opacity: .8; } }
    @keyframes demoSceneEnd { from { opacity: 0; } to { opacity: 0; } }

    .dp-reduced .dp-stick, .dp-reduced .dp-finger, .dp-reduced .dp-end { animation: none; }
  `],
})
export class DemoPhoneComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) key!: string;
  @Input() reduced = false;
  @Output() done = new EventEmitter<void>();

  readonly f = DEMO_FIXTURES;
  readonly tapped = signal(false);
  private timer?: ReturnType<typeof setTimeout>;

  ngOnChanges(): void {
    this.tapped.set(this.reduced);
    if (this.reduced) return;
    this.timer = setTimeout(() => this.tapped.set(true), 2_400);
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  letter(index: number): string {
    return ['A', 'B', 'C', 'D'][index] ?? '';
  }

  @HostListener('animationend', ['$event'])
  onAnimationEnd(event: AnimationEvent): void {
    if (event.animationName === 'demoSceneEnd') this.done.emit();
  }
}
