import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AttesaComponent } from './attesa.component';
import { CATALOGO, type AttesaTinta, type GiocattoloId } from './attesa-catalogo';
import { festeggia } from './attesa-festeggia';

/**
 * Banco di prova delle attese: `?attesa=<id>` fissa il giocattolo, `?tinta=`
 * cambia l'accento. Serve alle fotografie e alla demo del telefono; non entra
 * nel flusso della partita.
 */
@Component({
  selector: 'app-attesa-demo',
  standalone: true,
  imports: [AttesaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="lab">
      <header class="lab-head">
        <p class="lab-kicker">QUIZZONE · BANCO DI PROVA</p>
        <h1>Giocattoli di attesa</h1>
        <p class="lab-nota">
          Tocco facoltativo: non conta punti. Con <code>?attesa=&lt;id&gt;</code> il
          giocattolo resta fermo per le fotografie.
        </p>
        <div class="lab-azioni">
          <button type="button" id="cambia-giocattolo" class="lab-cambia" (click)="grande.cambia()">
            Cambia giocattolo
          </button>
          <button type="button" id="premia" class="lab-cambia" (click)="premia()">
            Coriandoli premio
          </button>
        </div>
      </header>

      <section class="lab-blocco">
        <h2>Taglio grande</h2>
        <app-attesa
          #grande
          taglio="grande"
          [testo]="testoGrande"
          dettaglio="Guarda la TV e tieni il telefono pronto"
          contesto="gioco"
          [tinta]="tinta"
          [seme]="seme" />
      </section>

      <section class="lab-blocco">
        <h2>Taglio compatto</h2>
        <app-attesa
          taglio="compatto"
          testo="Hai risposto"
          dettaglio="La TV mostra gli altri tavoli"
          contesto="risposte"
          [tinta]="tinta"
          [seme]="seme"
          [tocco]="false" />
      </section>

      <section class="lab-blocco">
        <h2>Prenotato: nessun giocattolo</h2>
        <app-attesa contesto="prenotato" testo="HAI PRENOTATO" dettaglio="Rispondi al presentatore" />
      </section>

      <nav class="lab-lista" aria-label="Giocattoli">
        @for (g of catalogo; track g.id) {
        <a [href]="'?attesa=' + g.id + '&tinta=' + tinta" [class.on]="g.id === id">{{ g.nome }}</a>
        }
        <a href="?">A caso</a>
      </nav>
    </main>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100dvh;
        padding: 16px;
        background: var(--paper);
        color: var(--coal);
      }
      .lab {
        display: flex;
        flex-direction: column;
        gap: 14px;
        max-width: 520px;
        margin: 0 auto;
      }
      .lab-head h1 {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(2rem, 9vw, 3rem);
        font-weight: 400;
        line-height: 0.95;
        text-transform: uppercase;
      }
      .lab-kicker,
      .lab-nota {
        margin: 0;
        font-family: var(--font-mono);
        font-size: 0.68rem;
        line-height: 1.4;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      .lab-nota { text-transform: none; opacity: 0.75; }
      .lab-blocco {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .lab-blocco h2 {
        margin: 0;
        font-family: var(--font-mono);
        font-size: 0.62rem;
        font-weight: 700;
        letter-spacing: 0.16em;
        text-transform: uppercase;
      }
      .lab-lista {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .lab-lista a {
        padding: 8px 10px;
        min-height: 44px;
        display: inline-flex;
        align-items: center;
        background: var(--paper-hi);
        color: var(--coal);
        border: 2px solid var(--coal);
        box-shadow: 3px 3px 0 var(--coal);
        font-family: var(--font-mono);
        font-size: 0.66rem;
        font-weight: 700;
        text-decoration: none;
      }
      .lab-lista a.on { background: var(--acid); }
      .lab-azioni {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .lab-cambia {
        align-self: flex-start;
        min-height: 44px;
        padding: 8px 12px;
        background: var(--coal);
        color: var(--paper-hi);
        border: 2px solid var(--coal);
        box-shadow: 4px 4px 0 var(--tomato);
        font-family: var(--font-mono);
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      code { font-family: var(--font-mono); }
    `,
  ],
})
export class AttesaDemoComponent {
  readonly catalogo = CATALOGO;
  readonly id: GiocattoloId | null;
  readonly tinta: AttesaTinta;
  readonly seme: string | null;
  readonly testoGrande: string;

  premia(): void {
    festeggia();
  }

  constructor() {
    const q = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
    const id = q.get('attesa');
    this.id = (CATALOGO.find((g) => g.id === id)?.id ?? null) as GiocattoloId | null;
    const tinta = q.get('tinta');
    this.tinta = (['acid', 'tomato', 'mustard', 'cobalt', 'mint'].includes(tinta ?? '')
      ? tinta
      : 'acid') as AttesaTinta;
    this.seme = this.id;
    this.testoGrande = this.id ? `Prossimo gioco: ${this.id.toUpperCase()}` : 'In attesa della prossima sfida';
  }
}
