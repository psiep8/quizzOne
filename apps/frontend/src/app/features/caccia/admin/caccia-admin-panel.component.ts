import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';

import { CACCIA_BASE, loadCacciaIndex, type CacciaIndexMap } from '../prova/caccia-map';
import { CacciaApiService, type CacciaMapSettings, type CacciaPlace } from '../../../core/services/caccia-api.service';
import { ReliabilityService } from '../../../core/services/reliability.service';
import { CacciaRegiaService } from '../../../core/services/caccia-regia.service';

const THEMES = [
  'editorial-acid', 'desert-heritage', 'arctic-noir', 'deep-ocean',
  'kpop-aesthetic', 'neon-cyberpunk', 'sunset-pop', 'premium-gold',
] as const;

/** Pannello regia della caccia: configura, apre TV e telefoni, comanda le fasi. */
@Component({
  selector: 'app-caccia-admin-panel',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="caccia-panel">
      <header class="testa">
        <div>
          <p class="occhiello">CACCIA AL TESORO · PROVA</p>
          <h2>REGOLE DELLA CACCIA</h2>
        </div>
        <span class="stato">{{ stato() || 'PRONTA' }}</span>
      </header>

      @if (errore(); as messaggio) {
        <p class="errore" role="alert">{{ messaggio }}</p>
      }

      <div class="campi">
        <label class="campo">
          <span>MAPPA</span>
          <select [value]="mappa()" (change)="scegliMappa(valore($event))">
            @for (map of mappe(); track map.id) { <option [value]="map.id">{{ map.name }}</option> }
            @empty { <option value="">NESSUNA MAPPA</option> }
          </select>
        </label>
        <label class="campo">
          <span>TEMA</span>
          <select [value]="tema()" (change)="tema.set(valore($event))">
            @for (theme of temi; track theme) { <option [value]="theme">{{ theme }}</option> }
          </select>
        </label>
        <label class="campo">
          <span>DURATA · MINUTI</span>
          <input type="number" min="1" max="10" [value]="minuti()" (input)="minuti.set(numero($event, 3))" />
        </label>
        <label class="campo">
          <span>TESORI AUTO</span>
          <b>{{ tesoriAuto() }}</b>
        </label>
        <label class="campo">
          <span>PUNTI</span>
          <button type="button" class="mini" [class.acceso]="assegnaPunti()"
            (click)="assegnaPunti.set(!assegnaPunti())">{{ assegnaPunti() ? 'ON' : 'OFF' }}</button>
          @if (assegnaPunti()) {
            <em class="avviso-punti">PUNTI IN CLASSIFICA</em>
          }
        </label>
        <label class="campo">
          <span>TETTO PUNTI</span>
          <input type="number" min="0" max="2000" step="50" [value]="tetto()" (input)="tetto.set(numero($event, 600))" />
        </label>
        <label class="campo">
          <span>SUPERFICIE · STATICA</span>
          <b>{{ superficieKm2() }} km² · raggio {{ raggioM() }} m</b>
        </label>
        <label class="campo">
          <span>CENTRO MAPPA · LAT, LON</span>
          <b>{{ centroMappa() }}</b>
        </label>
      </div>
      <p class="nota-mappa">
        La superficie è quella collaudata di Palata e non cambia con la città. Per preparare un'altra mappa:
        <code>npm run caccia:configura -- "Città, Provincia"</code> (centro manuale con
        <code>--centro lat,lon</code>). Il centro scelto viene salvato in
        <code>data/caccia/impostazioni.json</code>.
      </p>

      <section class="luogo-box" aria-labelledby="titolo-luogo">
        <h3 id="titolo-luogo">CENTRO DELLA MAPPA</h3>
        <form class="ricerca" (submit)="cercaLuogo($event)">
          <label class="campo">
            <span>CERCA UN LUOGO</span>
            <input type="search" [value]="luogo()" (input)="luogo.set(valore($event))"
              placeholder="es. Palata, Campobasso" autocomplete="off" />
          </label>
          <button type="submit" class="cerca" [disabled]="cercando()">
            {{ cercando() ? 'CERCO…' : 'CERCA' }}
          </button>
        </form>
        @if (ricercaErrore(); as messaggioRicerca) {
          <p class="errore" role="alert">{{ messaggioRicerca }}</p>
        }
        @if (risultati().length) {
          <div class="risultati" role="list">
            @for (risultato of risultati(); track risultato.display_name + risultato.lat + risultato.lon) {
              <button type="button" class="risultato" [class.scelto]="centroScelto() === risultato"
                (click)="selezionaLuogo(risultato)">
                <b>{{ risultato.display_name }}</b>
                <span>{{ risultato.lat }}, {{ risultato.lon }}</span>
              </button>
            }
          </div>
        }
        @if (centroScelto(); as scelto) {
          <p class="scelta">SCELTO: {{ scelto.display_name }} · {{ scelto.lat }}, {{ scelto.lon }}</p>
          <button type="button" class="salva" [disabled]="!mappa() || salvando()" (click)="salvaCentro()">
            {{ salvando() ? 'SALVO…' : 'SALVA CENTRO' }}
          </button>
          <p class="nota-mappa">Dopo il salvataggio, rigenera con
            <code>npm run caccia:configura -- "{{ nomeMappa() }}" --centro {{ scelto.lat }},{{ scelto.lon }}</code>.</p>
        }
        @if (centroSalvato(); as salvato) { <p class="salvato" role="status">{{ salvato }}</p> }
      </section>

      <div class="squadre">
        <h3>SQUADRE COLLEGATE · {{ squadre().length }}</h3>
        @for (team of squadre(); track team) {
          <a class="squadra" [href]="'/caccia/play?game=' + gameId() + '&player=' + team"
            target="_blank" rel="noopener">{{ team }} · APRI TELEFONO</a>
        } @empty {
          <p class="vuoto">Apri i telefoni da /play, poi torna qui: la regia legge i nomi dalla diagnostica.</p>
        }
        <button type="button" class="aggiorna" (click)="aggiornaSquadre()">↻ AGGIORNA SQUADRE</button>
      </div>

      <div class="comandi">
        <button type="button" class="comando avvia" [disabled]="busy()" (click)="avvia()">AVVIA</button>
        <button type="button" class="comando" [disabled]="busy()" (click)="comando('pause')">PAUSA</button>
        <button type="button" class="comando" [disabled]="busy()" (click)="comando('resume')">RIPRENDI</button>
        <button type="button" class="comando" [disabled]="busy()" (click)="comando('stop')">FERMA</button>
        <button type="button" class="comando" [disabled]="busy()" (click)="reset()">RESET</button>
        <button type="button" class="comando apri-tv" (click)="apriTv()">APRI TV</button>
      </div>
    </section>
  `,
  styles: [`
    .caccia-panel { margin: 14px 0; padding: 14px; background: var(--paper); color: var(--coal); border: 4px solid var(--coal); box-shadow: 8px 8px 0 var(--tomato); }
    .testa { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .occhiello { margin: 0 0 3px; font-family: var(--font-mono); font-size: .58rem; letter-spacing: .16em; color: var(--tomato); }
    h2 { margin: 0; font-family: var(--font-display); font-size: 1.9rem; line-height: .95; text-transform: uppercase; }
    .stato { padding: 3px 7px; background: var(--acid); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: .62rem; font-weight: 700; }
    .errore { margin: 8px 0 0; padding: 6px 8px; background: var(--tomato); color: var(--paper-hi); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: .7rem; }
    .campi { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-top: 10px; }
    .campo { display: flex; flex-direction: column; gap: 3px; font-family: var(--font-mono); font-size: .58rem; letter-spacing: .1em; }
    .nota-mappa { margin: 8px 0 0; font-family: var(--font-mono); font-size: .6rem; line-height: 1.45; }
    .nota-mappa code { padding: 1px 3px; background: var(--paper-hi); border: 1px solid var(--coal); font-size: .58rem; }
    .luogo-box { margin-top: 10px; padding: 8px; background: var(--paper-hi); border: 2px solid var(--coal); }
    .luogo-box h3 { margin-bottom: 6px; }
    .ricerca { display: flex; align-items: flex-end; gap: 6px; flex-wrap: wrap; }
    .ricerca .campo { flex: 1 1 220px; }
    .cerca, .salva { padding: 7px 10px; background: var(--acid); color: var(--coal); border: 2px solid var(--coal); box-shadow: 3px 3px 0 var(--coal); font-family: var(--font-mono); font-size: .64rem; font-weight: 800; }
    .cerca:disabled, .salva:disabled { opacity: .5; }
    .risultati { display: grid; gap: 4px; margin-top: 8px; }
    .risultato { display: flex; flex-direction: column; gap: 2px; width: 100%; padding: 6px 8px; text-align: left; background: var(--paper); color: var(--coal); border: 2px solid var(--coal); font-family: var(--font-mono); }
    .risultato b { font-size: .68rem; }
    .risultato span { font-size: .58rem; }
    .risultato.scelto { background: var(--mustard); }
    .scelta { margin: 8px 0 6px; font-family: var(--font-mono); font-size: .6rem; line-height: 1.4; }
    .salvato { margin: 6px 0 0; padding: 4px 6px; background: var(--acid); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: .6rem; font-weight: 700; }
    select, input { min-width: 0; padding: 7px; background: var(--paper-hi); color: var(--coal); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: .76rem; }
    .mini { padding: 7px; background: var(--paper-hi); color: var(--coal); border: 2px solid var(--coal); font-family: var(--font-mono); font-weight: 800; }
    .mini.acceso { background: var(--acid); }
    .squadre { margin-top: 10px; padding: 8px; background: var(--paper-hi); border: 2px solid var(--coal); }
    h3 { margin: 0 0 5px; font-family: var(--font-mono); font-size: .66rem; letter-spacing: .12em; }
    .squadra { display: block; padding: 4px 0; color: var(--coal); font-family: var(--font-mono); font-size: .7rem; font-weight: 700; text-decoration: underline; }
    .vuoto { margin: 0 0 5px; font-size: .7rem; }
    .aggiorna { padding: 5px 8px; background: var(--paper); border: 2px solid var(--coal); font-family: var(--font-mono); font-size: .6rem; font-weight: 700; }
    .comandi { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 10px; }
    .comando { padding: 9px 12px; background: var(--paper-hi); color: var(--coal); border: 2px solid var(--coal); box-shadow: 3px 3px 0 var(--coal); font-family: var(--font-mono); font-size: .68rem; font-weight: 800; }
    .avviso-punti { display: block; margin-top: 4px; font-family: var(--font-mono); font-size: .55rem; font-style: normal; font-weight: 800; letter-spacing: .06em; color: var(--tomato); }
    .comando.avvia { background: var(--acid); }
    .comando.apri-tv { background: var(--mustard); }
    .comando:disabled { opacity: .5; }
    @media (max-width: 720px) { .caccia-panel { padding: 10px; } .comando { padding: 8px; } }
  `],
})
export class CacciaAdminPanelComponent implements OnInit, OnDestroy {
  readonly temi = THEMES;
  readonly mappe = signal<CacciaIndexMap[]>([]);
  readonly mappa = signal('');
  readonly tema = signal<string>('editorial-acid');
  readonly minuti = signal(3);
  /** B10: spenti all'avvio. Accesi, i punti della caccia entrano in classifica. */
  readonly assegnaPunti = signal(false);
  readonly tetto = signal(600);
  readonly squadre = signal<string[]>([]);
  readonly stato = signal('');
  readonly errore = signal<string | null>(null);
  readonly busy = signal(false);
  readonly impostazioni = signal<CacciaMapSettings | null>(null);
  readonly luogo = signal('');
  readonly risultati = signal<CacciaPlace[]>([]);
  readonly centroScelto = signal<CacciaPlace | null>(null);
  readonly cercando = signal(false);
  readonly salvando = signal(false);
  readonly ricercaErrore = signal<string | null>(null);
  readonly centroSalvato = signal<string | null>(null);
  readonly gameId = signal(Number(localStorage.getItem('activeGameId')) || 1);
  /** Il doppio delle squadre, con lo stesso tetto del server (40). */
  readonly tesoriAuto = computed(() => Math.min(40, Math.max(3, this.squadre().length * 2)));
  /** Superficie collaudata su Palata (KIT.md §5.1): resta uguale per ogni città. */
  readonly superficieKm2 = computed(() => this.impostazioni()?.superficie_km2 ?? 3.46);
  readonly raggioM = computed(() => this.impostazioni()?.raggio_m ?? 1050);
  readonly mappaCorrente = computed(() => this.mappe().find((map) => map.id === this.mappa()) ?? null);
  readonly nomeMappa = computed(() => this.mappaCorrente()?.name ?? this.mappa());
  readonly centroMappa = computed(() => {
    const salvato = this.impostazioni()?.centri?.[this.mappa()];
    if (salvato) return `${salvato.nome} · ${salvato.lat.toFixed(5)}, ${salvato.lon.toFixed(5)}`;
    const bounds = this.mappaCorrente()?.bounds_wgs84;
    if (!bounds) return '—';
    const lat = (bounds.south + bounds.north) / 2;
    const lon = (bounds.west + bounds.east) / 2;
    return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  });
  private readonly api = inject(CacciaApiService);
  private readonly reliability = inject(ReliabilityService);
  /** La mappa scelta qui è quella che la TV usa nel bonus. */
  private readonly regia = inject(CacciaRegiaService);
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    // La scelta della regia è quella salvata sul server, anche dopo un refresh.
    this.mappa.set(this.regia.mapSlug());
    this.regia.load().subscribe((slug) => {
      if (slug) this.mappa.set(slug);
    });
    void this.caricaMappe();
    void this.caricaImpostazioni();
    void this.aggiornaSquadre();
    this.timer = setInterval(() => void this.aggiornaSquadre(), 4000);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async caricaMappe(): Promise<void> {
    try {
      const index = await loadCacciaIndex(CACCIA_BASE);
      this.mappe.set(index.maps);
      if (!this.mappa() && index.maps[0]) this.scegliMappa(index.maps[0].id);
    } catch (error) {
      this.errore.set(`Mappe non caricate: ${messaggio(error)}. Rigenera gli asset.`);
    }
  }

  async caricaImpostazioni(): Promise<void> {
    // Senza sessione il server risponde 401: il pannello usa i valori
    // collaudati e non riempie la console all'apertura della scheda.
    if (!this.reliability.token()) return;
    try {
      this.impostazioni.set(await new Promise<CacciaMapSettings>((resolve, reject) => {
        this.api.mapSettings().subscribe({ next: resolve, error: reject });
      }));
    } catch {
      // Senza sessione il pannello mostra i valori collaudati e la ricerca resta disponibile.
    }
  }

  /** Cerca il luogo su OpenStreetMap: nessuna chiave e nessun servizio da configurare. */
  cercaLuogo(event?: Event): void {
    event?.preventDefault();
    const query = this.luogo().trim();
    if (query.length < 3) {
      this.ricercaErrore.set('Scrivi almeno tre lettere del luogo.');
      return;
    }
    this.cercando.set(true);
    this.ricercaErrore.set(null);
    this.centroSalvato.set(null);
    this.api.searchPlaces(query).subscribe({
      next: (found) => {
        this.risultati.set(Array.isArray(found) ? found : []);
        this.centroScelto.set(null);
        if (!this.risultati().length) {
          this.ricercaErrore.set('Nessun luogo trovato: prova con provincia o regione.');
        }
        this.cercando.set(false);
      },
      error: (error) => {
        this.risultati.set([]);
        this.ricercaErrore.set(`Ricerca non riuscita: ${messaggio(error)}`);
        this.cercando.set(false);
      },
    });
  }

  selezionaLuogo(luogo: CacciaPlace): void {
    this.centroScelto.set(luogo);
    this.centroSalvato.set(null);
  }

  salvaCentro(): void {
    const scelto = this.centroScelto();
    if (!scelto || !this.mappa()) return;
    const lat = Number(scelto.lat);
    const lon = Number(scelto.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      this.ricercaErrore.set('Il luogo non ha coordinate valide.');
      return;
    }
    this.salvando.set(true);
    this.ricercaErrore.set(null);
    this.api.saveMapCenter({ slug: this.mappa(), nome: scelto.display_name, lat, lon }).subscribe({
      next: (settings) => {
        this.impostazioni.set(settings);
        this.centroSalvato.set(`Centro salvato per ${this.nomeMappa()}.`);
        this.salvando.set(false);
      },
      error: (error) => {
        this.ricercaErrore.set(`Salvataggio non riuscito: ${messaggio(error)}`);
        this.salvando.set(false);
      },
    });
  }

  /** La mappa scelta resta quella della TV anche dopo un refresh. */
  scegliMappa(slug: string): void {
    this.mappa.set(slug);
    // La scelta della regia si salva sul server anche se è la stessa mappa.
    this.regia.choose(slug, true);
  }

  async aggiornaSquadre(): Promise<void> {
    try {
      const diag = await this.reliability.diagnostics(this.gameId());
      const names = (diag?.presence ?? [])
        .filter((device: any) => device.connected && device.role === 'REMOTE' && device.playerName)
        .map((device: any) => String(device.playerName).trim())
        .filter((name: string, index: number, all: string[]) => name && all.indexOf(name) === index);
      this.squadre.set(names);
      this.stato.set(String(diag?.status ?? 'PRONTA'));
    } catch {
      // La diagnostica può non essere pronta: il pannello resta usabile.
    }
  }

  async avvia(): Promise<void> {
    if (!this.mappa()) {
      this.errore.set('Scegli una mappa generata.');
      return;
    }
    // La finestra della TV si apre subito, dentro il gesto del click: dopo
    // gli await il browser la bloccherebbe come popup.
    const tvWindow = this.preparaTv();
    await this.aggiornaSquadre();
    if (this.squadre().length === 0) {
      this.chiudiTv(tvWindow);
      this.errore.set('Nessun telefono collegato: apri /play sui telefoni, poi riprova.');
      return;
    }
    this.busy.set(true);
    this.errore.set(null);
    try {
      const state = await new Promise<any>((resolve, reject) => {
        this.api.start(this.gameId(), {
          mapSlug: this.mappa(),
          theme: this.tema(),
          durationSeconds: this.minuti() * 60,
          assignPoints: this.assegnaPunti(),
          capPoints: this.tetto(),
          players: this.squadre(),
        }).subscribe({ next: resolve, error: reject });
      });
      this.stato.set(String(state?.phase ?? 'LOBBY'));
      this.mostraTv(tvWindow);
      // La TV carica la lobby, i telefoni scelgono il personaggio, poi parte l'intro.
      setTimeout(() => {
        this.api.begin(this.gameId()).subscribe({
          next: (value) => this.stato.set(String(value?.phase ?? 'INTRO')),
          error: () => undefined,
        });
      }, 1500);
    } catch (error) {
      this.chiudiTv(tvWindow);
      this.errore.set(`Avvio non riuscito: ${messaggio(error)}`);
    } finally {
      this.busy.set(false);
    }
  }

  /** Finestra TV aperta nel gesto del click, prima di ogni attesa. */
  private preparaTv(): Window | null {
    try {
      const finestra = window.open('about:blank', '_blank');
      if (finestra) finestra.opener = null;
      return finestra;
    } catch {
      return null;
    }
  }

  /** Porta sulla TV della caccia la finestra già aperta; se manca, la apre adesso. */
  private mostraTv(finestra: Window | null): void {
    const url = `/caccia?game=${this.gameId()}`;
    if (finestra && !finestra.closed) {
      finestra.location.href = url;
      return;
    }
    this.apriTv();
  }

  private chiudiTv(finestra: Window | null): void {
    if (finestra && !finestra.closed) finestra.close();
  }

  comando(kind: 'pause' | 'resume' | 'stop'): void {
    this.busy.set(true);
    const call = kind === 'pause' ? this.api.pause(this.gameId())
      : kind === 'resume' ? this.api.resume(this.gameId()) : this.api.stop(this.gameId());
    call.subscribe({
      next: (value) => { this.stato.set(String(value?.phase ?? kind.toUpperCase())); this.busy.set(false); },
      error: (error) => { this.errore.set(`Comando non riuscito: ${messaggio(error)}`); this.busy.set(false); },
    });
  }

  reset(): void {
    this.busy.set(true);
    this.api.reset(this.gameId()).subscribe({
      next: () => { this.stato.set('RESET'); this.busy.set(false); },
      error: (error) => { this.errore.set(`Reset non riuscito: ${messaggio(error)}`); this.busy.set(false); },
    });
  }

  apriTv(): void {
    window.open(`/caccia?game=${this.gameId()}`, '_blank', 'noopener');
  }

  valore(event: Event): string {
    return (event.target as HTMLSelectElement | HTMLInputElement).value;
  }

  numero(event: Event, fallback: number): number {
    const value = Number((event.target as HTMLInputElement).value);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }
}

function messaggio(error: unknown): string {
  if (error && typeof error === 'object' && 'error' in error) {
    const corpo = (error as { error?: unknown }).error;
    if (typeof corpo === 'string' && corpo.trim()) return corpo;
    if (corpo && typeof corpo === 'object' && 'error' in corpo) {
      const testo = (corpo as { error?: unknown }).error;
      if (typeof testo === 'string' && testo.trim()) return testo;
    }
  }
  return error instanceof Error ? error.message : String(error);
}
