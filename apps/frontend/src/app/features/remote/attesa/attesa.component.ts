import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  input,
  signal,
  ViewEncapsulation,
  viewChild,
} from '@angular/core';
import {
  type AttesaContesto,
  type AttesaTaglio,
  type AttesaTinta,
  contestoSenzaGiocattolo,
  dispositivoDebole,
  durataAttesa,
  giocattoloDaQuery,
  giocattoloPerId,
  ricordaAttesa,
  scegliGiocattolo,
  taglioPerContesto,
  ultimeAttese,
} from './attesa-catalogo';
import { creaGiocattolo, type GiocattoloVivo } from './attesa-giocattoli';
import { iosConInterruttore } from '../../../core/services/haptics';

/**
 * L'attesa del telefono: un giocattolo di carta e una riga utile sempre
 * visibile. Il giocattolo è `aria-hidden`; la riga parla agli screen reader.
 * Il tocco non conta nulla per il gioco e si spegne con `[tocco]="false"`.
 */
@Component({
  selector: 'app-attesa',
  standalone: true,
  templateUrl: './attesa.component.html',
  styleUrls: ['./attesa.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Classi prefissate `attesa-`/`g-`: nessuna infiltrazione nel resto dell'app.
  encapsulation: ViewEncapsulation.None,
  host: {
    '[attr.data-giocattolo]': 'giocattolo()',
    '[attr.data-tocco]': 'tocco() && !senzaGiocattolo() ? "on" : "off"',
    '[attr.data-taglio]': 'taglioEffettivo()',
    '[class.attesa-ridotto]': 'ridotto()',
  },
})
export class AttesaComponent implements AfterViewInit, OnDestroy {
  readonly taglio = input<AttesaTaglio>('compatto');
  readonly testo = input.required<string>();
  readonly dettaglio = input<string>('');
  readonly contesto = input<AttesaContesto>('gioco');
  readonly tinta = input<AttesaTinta>('acid');
  readonly tocco = input(true);
  readonly seme = input<string | number | null>(null);
  /** Solo per test e banco di prova: fissa un giocattolo, come `?attesa=`. */
  readonly forza = input<string | null>(null);
  readonly fatti = input<number | null>(null);
  readonly totali = input<number | null>(null);

  private readonly palco = viewChild<ElementRef<HTMLElement>>('palco');
  readonly giocattolo = signal<string>('');
  readonly ridotto = signal(false);
  readonly debole = signal(false);
  readonly apticaIOS = signal(false);
  readonly mostraCambio = signal(false);

  readonly senzaGiocattolo = computed(() => contestoSenzaGiocattolo(this.contesto()));
  readonly taglioEffettivo = computed<AttesaTaglio>(() => {
    if (this.senzaGiocattolo()) return 'grande';
    const richiesto = this.taglio();
    return richiesto ?? taglioPerContesto(this.contesto());
  });
  readonly percentuale = computed(() => {
    const fatti = this.fatti();
    const totali = this.totali();
    if (fatti == null || totali == null || totali <= 0) return null;
    return Math.max(0, Math.min(100, Math.round((fatti / totali) * 100)));
  });

  private vivo: GiocattoloVivo | null = null;
  private generazione = 0;
  private timerCambio?: ReturnType<typeof setTimeout>;
  private timerCambioLampo?: ReturnType<typeof setTimeout>;
  private ridottoQuery: MediaQueryList | null = null;
  private onRidotto = (): void => {
    this.ridotto.set(!!this.ridottoQuery?.matches);
  };

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;
    this.ridottoQuery = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    this.ridotto.set(!!this.ridottoQuery?.matches);
    this.ridottoQuery?.addEventListener?.('change', this.onRidotto);
    this.debole.set(dispositivoDebole());
    this.apticaIOS.set(iosConInterruttore());
    this.avvia();
  }

  ngOnDestroy(): void {
    this.generazione += 1;
    if (this.timerCambio) clearTimeout(this.timerCambio);
    if (this.timerCambioLampo) clearTimeout(this.timerCambioLampo);
    this.vivo?.distruggi();
    this.vivo = null;
    this.ridottoQuery?.removeEventListener?.('change', this.onRidotto);
  }

  tocca(event: Event): void {
    event.preventDefault();
    this.toccoGiocattolo();
  }

  /**
   * Il tocco vero: dal palco (Android, mouse) o dal cambio dell'interruttore
   * iOS. Qui niente preventDefault: su iPhone spegnerebbe il tick.
   */
  toccoGiocattolo(): void {
    if (!this.tocco() || this.senzaGiocattolo()) return;
    this.vivo?.tocco();
  }

  /** Per i test: il tocco è chiuso appena un round parte. */
  toccoAttivo(): boolean {
    return this.tocco() && !this.senzaGiocattolo();
  }

  private avvia(): void {
    if (this.senzaGiocattolo()) return;
    const forzato = giocattoloPerId(this.forza()) ?? giocattoloDaQuery(window.location.search);
    const scelto = forzato ?? scegliGiocattolo({
      seme: this.seme(),
      storia: ultimeAttese(),
      debole: this.debole(),
      taglio: this.taglioEffettivo(),
    });
    if (!forzato) ricordaAttesa(scelto.id);
    this.giocattolo.set(scelto.id);
    void this.monta(scelto.id);
    this.programmaCambio();
  }

  private programmaCambio(): void {
    if (this.timerCambio) clearTimeout(this.timerCambio);
    const attesa = durataAttesa(this.seme());
    this.timerCambio = setTimeout(() => {
      if (document.hidden) {
        this.programmaCambio();
        return;
      }
      this.cambia();
    }, attesa);
  }

  /** Cambio immediato: lo usano il timer, il banco di prova e i test. */
  cambia(): void {
    const scelto = scegliGiocattolo({
      seme: this.seme(),
      storia: ultimeAttese(),
      debole: this.debole(),
      taglio: this.taglioEffettivo(),
    });
    ricordaAttesa(scelto.id);
    this.giocattolo.set(scelto.id);
    this.mostraCambio.set(true);
    if (this.timerCambioLampo) clearTimeout(this.timerCambioLampo);
    this.timerCambioLampo = setTimeout(() => this.mostraCambio.set(false), 520);
    void this.monta(scelto.id);
    this.programmaCambio();
  }

  private async monta(id: string): Promise<void> {
    const ospite = this.palco()?.nativeElement;
    if (!ospite) return;
    const gen = ++this.generazione;
    this.vivo?.distruggi();
    this.vivo = null;
    const nuovo = await creaGiocattolo(id as never, ospite, {
      tinta: this.tinta(),
      ridotto: this.ridotto(),
      debole: this.debole(),
      seme: this.seme(),
    });
    if (gen !== this.generazione || this.senzaGiocattolo()) {
      nuovo.distruggi();
      return;
    }
    this.vivo = nuovo;
  }
}
