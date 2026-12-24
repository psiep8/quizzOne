import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * TV di Bomba: una domanda, tutte le opzioni sul tabellone, un turno per
 * squadra. Durante l'ondata le caselle restano coperte: si vede solo chi ha
 * scelto cosa. Bombe, eliminati e penalità si scoprono a fine ondata.
 */
@Component({
  selector: 'app-bomba',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bb-wrap" [class.many]="cells.length > 20" [class.dense]="cells.length > 30" [style.--bb-cols]="boardCols">
      @if (explosion) {
        <div class="bb-boom" role="status">
          <div class="bb-boom-word">BOOM</div>
          <div class="bb-boom-name">{{ explosion.player }}</div>
          <div class="bb-boom-label">{{ explosion.label }}</div>
        </div>
      }
      @if (loading) {
        <div class="bb-loading" role="status" aria-live="polite">
          <div class="bb-kicker">💣 BOMBA</div>
          <div class="bb-loading-title">TABELLONE IN ARRIVO</div>
          <div class="bb-loading-bar" aria-hidden="true"><span></span></div>
          <div class="bb-loading-hint">PREPARAZIONE DELLE CASELLE</div>
        </div>
      } @else {
      <header class="bb-head">
        <div class="bb-kicker">💣 BOMBA</div>
        <h2 class="bb-title">
          @if (displayData?.active === false) {
            ROUND TERMINATO
          } @else {
            TOCCA A <span class="bb-turn">{{ displayData?.turn || '—' }}</span>
          }
        </h2>
        <div class="bb-clock" [class.hot]="displayData?.active !== false && timer <= 5">{{ timer }}s</div>
        @if (displayData?.reading) {
          <div class="bb-reading">LEGGI L'ARGOMENTO · SI PARTE FRA {{ timer }}s</div>
        }
      </header>

      @if (displayData?.prompt) {
        <p class="bb-prompt" [class.reading]="displayData?.reading">{{ displayData.prompt }}</p>
      }

      @if (lastEvent) {
        <div class="bb-event" [class.bomb]="lastEvent.kind === 'bomb'">
          {{ eventText(lastEvent) }}
        </div>
      }

      @if (defused) {
        <div class="bb-disarmed">🛡️ BOMBE RIMASTE DISINNESCATE · NESSUNO PAGA</div>
      }

      <div class="bb-board">
        @for (cell of cells; track cell.id) {
          <div
            class="bb-cell"
            [class.picked]="cell.used"
            [class.safe]="cell.bomb === false"
            [class.bomb]="cell.bomb === true"
          >
            <div class="bb-cell-top">
              <span class="bb-cell-mark">{{ mark(cell) }}</span>
            </div>
            <div class="bb-cell-label">{{ cell.label }}</div>
            @if (cell.pickedBy) {
              <div class="bb-cell-names">{{ cell.pickedBy }}</div>
            }
          </div>
        } @empty {
          <div class="bb-empty">Tabellone non disponibile.</div>
        }
      </div>

      @if (displayData?.eliminated?.length) {
        <div class="bb-foot">
          <span class="bb-foot-label">FUORI</span>
          <span class="bb-foot-value danger">{{ displayData.eliminated.join(' · ') }}</span>
        </div>
      } @else {
        <div class="bb-foot">
          <span class="bb-foot-label">CASELLE</span>
          <span class="bb-foot-value">{{ usedCount }} / {{ cells.length }} USATE</span>
        </div>
      }

      @if (penaltyRows.length) {
        <div class="bb-penalties">
          @for (row of penaltyRows; track row.name) {
            <span class="bb-penalty">{{ row.name }} <b>{{ row.penalty }}</b></span>
          }
        </div>
      }
      }
    </div>
  `,
  styles: [`
    .bb-wrap { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: clamp(8px, 1.4vh, 16px); padding: clamp(12px, 2vw, 28px); color: var(--ink); }
    .bb-loading { display: flex; flex-direction: column; align-items: center; gap: clamp(10px, 1.8vh, 18px); text-align: center; }
    .bb-loading-title { font-family: var(--font-display); font-size: clamp(1.5rem, 3.2vw, 2.6rem); line-height: 1; letter-spacing: .04em; }
    .bb-loading-bar { width: min(420px, 70vw); height: 10px; border: 3px solid var(--coal); background: var(--paper-hi); box-shadow: 4px 4px 0 var(--coal); overflow: hidden; }
    .bb-loading-bar span { display: block; width: 45%; height: 100%; background: var(--tomato); animation: bb-loading-sweep 1.1s ease-in-out infinite alternate; }
    .bb-loading-hint { color: var(--ink-dim); font-family: var(--font-mono); font-size: clamp(.62rem, .9vw, .8rem); font-weight: 700; letter-spacing: .14em; }
    .bb-head { display: flex; align-items: center; justify-content: center; gap: 14px; flex-wrap: wrap; text-align: center; }
    .bb-kicker { padding: 4px 11px; background: var(--tomato); color: var(--on-tomato); border: 2px solid var(--paper-hi); font-family: var(--font-mono); font-size: clamp(.6rem, .9vw, .8rem); font-weight: 700; letter-spacing: .16em; transform: rotate(-1.2deg); }
    .bb-title { margin: 0; font-family: var(--font-display); font-size: clamp(1.3rem, 2.6vw, 2.1rem); font-weight: 400; text-transform: uppercase; letter-spacing: .04em; }
    .bb-turn { color: var(--acid); }
    .bb-clock { font-family: var(--font-mono); font-size: clamp(.9rem, 1.5vw, 1.3rem); font-weight: 700; color: var(--acid); }
    .bb-clock.hot { color: var(--tomato); }
    .bb-prompt { max-width: 1000px; margin: 0; padding: 8px 16px; background: var(--paper-hi); color: var(--coal); border: 3px solid var(--coal); box-shadow: 6px 6px 0 var(--tomato); font-family: var(--font-display); font-size: clamp(.95rem, 1.7vw, 1.5rem); text-align: center; text-transform: uppercase; letter-spacing: .02em; }
    /* F-21: durante la lettura l'argomento prende la scena. */
    .bb-prompt.reading { font-size: clamp(1.4rem, 3.2vw, 2.6rem); padding: 14px 24px; box-shadow: 10px 10px 0 var(--tomato); }
    .bb-reading { padding: 4px 12px; background: var(--acid); color: var(--coal); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: clamp(.82rem, 1.05vw, .95rem); font-weight: 700; letter-spacing: .14em; }
    .bb-event { padding: 5px 14px; background: var(--paper-hi); color: var(--coal); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: clamp(.85rem, 1.1vw, 1rem); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
    .bb-event.bomb { background: var(--tomato); color: var(--paper-hi); animation: bb-shake .35s ease-in-out; }
    .bb-disarmed { padding: 6px 14px; background: var(--mint); color: var(--coal); border: 3px solid var(--coal); box-shadow: 4px 4px 0 var(--coal); font-family: var(--font-mono); font-size: clamp(.85rem, 1.1vw, 1rem); font-weight: 700; letter-spacing: .06em; }

    .bb-board { width: min(1320px, 96vw); display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: clamp(6px, 1vw, 12px); }
    .bb-cell { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; min-height: clamp(84px, 12vh, 112px); background: var(--paper); color: var(--coal); border: 3px solid var(--coal); box-shadow: 4px 4px 0 var(--coal); overflow: hidden; }
    .bb-cell.picked { box-shadow: 5px 5px 0 var(--mustard); }
    .bb-cell.safe { background: var(--mint); }
    .bb-cell.bomb { background: var(--tomato); color: var(--paper-hi); animation: bb-shake .35s ease-in-out; }
    .bb-cell-top { display: flex; align-items: center; justify-content: space-between; }
    .bb-cell-id { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; border: 2px solid currentColor; font-family: var(--font-mono); font-size: .6rem; font-weight: 700; }
    .bb-cell-mark { font-family: var(--font-mono); font-size: .95rem; font-weight: 700; }
    /* TV lontane: il nome dentro la casella è il contenuto del gioco, si legge dal tavolo in fondo. */
    .bb-cell-label { font-family: var(--font-mono); font-size: clamp(1rem, 1.2vw, 1.18rem); font-weight: 700; line-height: 1.15; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
    .bb-cell-names { font-family: var(--font-mono); font-size: .82rem; letter-spacing: .06em; opacity: .85; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bb-empty { grid-column: 1 / -1; padding: 20px; text-align: center; font-family: var(--font-mono); font-size: .8rem; color: var(--ink-dim); }

    /* Oltre 20 caselle il tabellone prende tutta l'altezza e resta leggibile:
       colonne e righe si dividono lo spazio, il titolo non finisce mai fuori. */
    .bb-wrap.many { justify-content: flex-start; gap: clamp(4px, .8vh, 10px); }
    .bb-wrap.many .bb-head,
    .bb-wrap.many .bb-prompt,
    .bb-wrap.many .bb-reading,
    .bb-wrap.many .bb-event,
    .bb-wrap.many .bb-disarmed,
    .bb-wrap.many .bb-foot,
    .bb-wrap.many .bb-penalties { flex: 0 0 auto; }
    .bb-wrap.many .bb-prompt { padding: 6px 12px; font-size: clamp(.85rem, 1.4vw, 1.2rem); }
    .bb-wrap.many .bb-prompt.reading { padding: 8px 16px; font-size: clamp(1.1rem, 2.4vw, 1.9rem); }
    .bb-wrap.many .bb-board {
      flex: 1 1 auto;
      min-height: 0;
      width: min(1400px, 97vw);
      gap: clamp(4px, .8vw, 8px);
      grid-template-columns: repeat(var(--bb-cols, 5), minmax(0, 1fr));
      grid-auto-rows: minmax(0, 1fr);
    }
    .bb-wrap.many .bb-cell { min-height: 0; padding: 5px 7px; gap: 2px; box-shadow: 2px 2px 0 var(--coal); }
    .bb-wrap.many .bb-cell-top { flex: 0 0 auto; }
    .bb-wrap.many .bb-cell-label { flex: 1 1 auto; min-height: 0; font-size: clamp(.72rem, .95vw, .92rem); -webkit-line-clamp: 3; }
    .bb-wrap.many .bb-cell-names { font-size: .68rem; }
    .bb-wrap.dense .bb-cell { padding: 4px 5px; }
    .bb-wrap.dense .bb-cell-id { min-width: 16px; height: 16px; font-size: .5rem; }
    .bb-wrap.dense .bb-cell-label { font-size: clamp(.62rem, .82vw, .78rem); line-height: 1.05; }
    .bb-wrap.dense .bb-cell-names { font-size: .58rem; }

    .bb-foot { display: flex; align-items: center; gap: 10px; }
    .bb-foot-label { color: var(--acid); font-family: var(--font-mono); font-size: .82rem; font-weight: 700; letter-spacing: .18em; }
    .bb-foot-value { font-family: var(--font-mono); font-size: 1rem; font-weight: 700; }
    .bb-foot-value.danger { color: var(--tomato); }
    .bb-penalties { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
    .bb-penalty { padding: 3px 9px; background: var(--paper-hi); color: var(--coal); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: .85rem; font-weight: 700; }
    .bb-penalty b { color: var(--tomato); }
    .bb-boom { position: fixed; inset: 0; z-index: 60; display: grid; place-content: center; gap: clamp(4px, 1vh, 12px); background: var(--tomato); color: var(--paper-hi); text-align: center; animation: bb-boom-in .2s ease-out; }
    .bb-boom-word { font-family: var(--font-display); font-size: clamp(4rem, 18vw, 14rem); line-height: .85; letter-spacing: .04em; text-shadow: 10px 10px 0 var(--coal); }
    .bb-boom-name { font-family: var(--font-mono); font-size: clamp(1rem, 2.4vw, 1.8rem); font-weight: 700; letter-spacing: .16em; text-transform: uppercase; }
    .bb-boom-label { font-family: var(--font-mono); font-size: clamp(.7rem, 1.2vw, .95rem); font-weight: 700; letter-spacing: .1em; background: var(--paper-hi); color: var(--coal); border: 2px solid var(--coal); padding: 2px 10px; justify-self: center; }
    @keyframes bb-boom-in { from { transform: scale(1.06); } to { transform: scale(1); } }
    @keyframes bb-shake { 25% { transform: translateX(-4px) rotate(-1deg); } 75% { transform: translateX(4px) rotate(1deg); } }
    @keyframes bb-loading-sweep { from { transform: translateX(-20%); } to { transform: translateX(145%); } }
    /* F-22: chi ha ridotto il movimento vede lo scoppio fermo, senza scuotere. */
    @media (prefers-reduced-motion: reduce) {
      .bb-boom, .bb-event.bomb, .bb-cell.bomb { animation: none; }
      .bb-loading-bar span { animation: none; width: 100%; }
    }

    @media (max-width: 900px) {
      .bb-board { grid-template-columns: repeat(4, minmax(0, 1fr)); }
      .bb-wrap.many .bb-board { grid-template-columns: repeat(var(--bb-cols, 5), minmax(0, 1fr)); }
    }
  `],
})
export class Bomba {
  @Input() displayData: any;
  @Input() timer = 0;

  get cells(): any[] {
    return Array.isArray(this.displayData?.cells) ? this.displayData.cells : [];
  }

  get usedCount(): number {
    return this.cells.filter((cell) => cell.used).length;
  }

  /** Colonne del tabellone: più caselle ci sono, più fitte diventano. */
  get boardCols(): number {
    const count = this.cells.length;
    if (count <= 20) return 5;
    if (count <= 30) return 6;
    if (count <= 40) return 7;
    return 8;
  }

  /** Tabellone non ancora arrivato: la scena mostra solo la preparazione. */
  get loading(): boolean {
    return this.cells.length === 0 && this.displayData?.active !== false;
  }

  /**
   * N-30: scoppio a tutto schermo quando la modalità lo segnala. La durata la
   * conta la modalità dal momento in cui l'evento arriva: l'istante del server
   * non si confronta con l'orologio della TV, che può essere sbagliato.
   */
  get explosion(): { player: string; label: string } | null {
    return this.displayData?.boom ?? null;
  }

  get defused(): boolean {
    if (this.displayData?.active !== false) return false;
    // Payload vecchi senza il campo: si comportano come prima.
    return this.displayData?.defused !== false;
  }


  get lastEvent(): any {
    return this.displayData?.lastEvent ?? null;
  }

  get penaltyRows(): Array<{ name: string; penalty: number }> {
    const penalties = this.displayData?.penalties ?? {};
    return Object.entries(penalties)
      .map(([name, value]) => ({ name, penalty: Number(value) || 0 }))
      .filter((row) => row.penalty !== 0)
      .sort((a, b) => a.penalty - b.penalty);
  }

  mark(cell: any): string {
    if (cell.bomb === true) return '💥';
    if (cell.bomb === false) return '✓';
    return '';
  }

  /**
   * Durante l'ondata si dice solo chi ha scelto cosa: bombe e bombe prese
   * restano coperte fino alla fine, così non si contano dal tabellone.
   */
  eventText(event: any): string {
    if (!event) return '';
    if (event.kind === 'pick') return `${event.player}: ${event.label}`;
    if (event.kind === 'defused') return `🛡️ ${event.player}: BOMBA DISINNESCATA`;
    if (event.kind === 'bomb') return `💥 ${event.player}: BOMBA — ${event.label}`;
    // Il server chiama «eliminated» il turno scaduto: senza questo caso la TV
    // mostrava una striscia vuota.
    if (event.kind === 'eliminated' || event.kind === 'timeout') {
      return `⌛ ${event.player}: TEMPO SCADUTO`;
    }
    return '';
  }
}
