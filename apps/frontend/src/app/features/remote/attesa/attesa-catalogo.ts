/**
 * Catalogo delle attese del telefono (spec 09/12/2026, §3).
 *
 * Un giocattolo per attesa, mai gli ultimi tre, pesi maggiori sui più leggeri.
 * La scelta è pura e testabile: nessun accesso al DOM, tranne il seme di
 * `?attesa=<id>` che il componente legge una volta sola.
 */

export type AttesaTaglio = 'grande' | 'compatto';
export type AttesaContesto = 'gioco' | 'risposte' | 'eliminato' | 'classifica' | 'bonus' | 'prenotato' | 'errore';
export type AttesaTinta = 'acid' | 'tomato' | 'mustard' | 'cobalt' | 'mint';

export type GiocattoloId =
  | 'timbro'
  | 'plinko'
  | 'tabellone'
  | 'scarabocchio'
  | 'barattolo'
  | 'domino'
  | 'culla'
  | 'macchina'
  | 'dadi'
  | 'aereo';

export interface Giocattolo {
  id: GiocattoloId;
  nome: string;
  /** Peso nel sorteggio: i più leggeri escono più spesso. */
  peso: number;
  /** `css` gira anche sui telefoni deboli; gli altri chiedono canvas. */
  tecnica: 'css' | 'canvas' | 'matter' | 'rough' | 'motion';
  /** Il tocco facoltativo fa qualcosa di appagante. */
  tocco: boolean;
}

export const CATALOGO: readonly Giocattolo[] = [
  { id: 'timbro', nome: 'Timbro', peso: 12, tecnica: 'css', tocco: true },
  { id: 'tabellone', nome: 'Tabellone a palette', peso: 12, tecnica: 'css', tocco: true },
  { id: 'macchina', nome: 'Macchina da scrivere', peso: 10, tecnica: 'css', tocco: true },
  { id: 'culla', nome: 'Culla di Newton', peso: 9, tecnica: 'css', tocco: true },
  { id: 'scarabocchio', nome: 'Scarabocchio', peso: 9, tecnica: 'rough', tocco: true },
  { id: 'dadi', nome: 'Dadi', peso: 8, tecnica: 'css', tocco: true },
  { id: 'aereo', nome: 'Aereo di carta', peso: 7, tecnica: 'motion', tocco: true },
  { id: 'plinko', nome: 'Plinko di carta', peso: 7, tecnica: 'matter', tocco: true },
  { id: 'barattolo', nome: 'Barattolo di biglie', peso: 6, tecnica: 'matter', tocco: true },
  { id: 'domino', nome: 'Domino', peso: 6, tecnica: 'canvas', tocco: true },
];

/** Solo questi restano su un telefono lento: sono CSS, senza canvas. */
export const GIOCATTOLI_DEBOLI: readonly GiocattoloId[] = ['timbro', 'tabellone', 'macchina'];

/** Durata di un giocattolo prima del cambio: 15–25 s, come chiede il §3. */
export const DURATA_MIN_MS = 15_000;
export const DURATA_MAX_MS = 25_000;

export function giocattoloPerId(id: string | null | undefined): Giocattolo | null {
  if (!id) return null;
  return CATALOGO.find((g) => g.id === id) ?? null;
}

/** `?attesa=<id>`: seme fisso per test e fotografie. */
export function giocattoloDaQuery(search: string): Giocattolo | null {
  const id = new URLSearchParams(search).get('attesa');
  return giocattoloPerId(id);
}

export function hashSeme(seme: string | number): number {
  const testo = String(seme);
  let hash = 2166136261;
  for (let i = 0; i < testo.length; i++) {
    hash ^= testo.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** PRNG deterministico: stesso seme, stessa sequenza (mulberry32). */
export function generatoreSeme(seme: number): () => number {
  let stato = seme >>> 0;
  return () => {
    stato = (stato + 0x6d2b79f5) >>> 0;
    let t = stato;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SceltaAttesa {
  seme?: string | number | null;
  /** Id delle ultime attese, dalla più vecchia alla più recente. */
  storia?: readonly GiocattoloId[];
  debole?: boolean;
  taglio?: AttesaTaglio;
  /** Per i test: 0..1 al posto del sorteggio. */
  random?: () => number;
}

/**
 * Sceglie il giocattolo. Regole: taglio compatto e grande usano lo stesso
 * catalogo; i deboli solo CSS; mai uno degli ultimi 3, se resta qualcosa.
 */
export function scegliGiocattolo(opts: SceltaAttesa = {}): Giocattolo {
  const taglio = opts.taglio ?? 'grande';
  const deboli = opts.debole === true;
  const storia = opts.storia ?? [];
  let candidati = CATALOGO.filter((g) => !deboli || GIOCATTOLI_DEBOLI.includes(g.id));
  if (taglio === 'compatto') {
    // Il taglio compatto è una scala del disegno: tutti reggono i 120 px.
    candidati = candidati.slice();
  }
  const ultimi = new Set(storia.slice(-3));
  const freschi = candidati.filter((g) => !ultimi.has(g.id));
  if (freschi.length > 0) candidati = freschi;
  if (candidati.length === 0) return CATALOGO[0];

  const random = opts.random ?? (opts.seme != null ? generatoreSeme(hashSeme(opts.seme)) : Math.random);
  const totale = candidati.reduce((sum, g) => sum + g.peso, 0);
  let punto = random() * totale;
  for (const g of candidati) {
    punto -= g.peso;
    if (punto <= 0) return g;
  }
  return candidati[candidati.length - 1];
}

/** Il prossimo cambio cade fra 15 e 25 secondi: anche qui il seme vale. */
export function durataAttesa(seme: string | number | null | undefined, random = Math.random): number {
  const r = seme != null ? generatoreSeme(hashSeme(`${seme}:durata`)) : random;
  return Math.round(DURATA_MIN_MS + r() * (DURATA_MAX_MS - DURATA_MIN_MS));
}

/**
 * Mappa contesto → taglio. «Prenotato» e gli errori non hanno giocattolo:
 * lì serve chiarezza, non distrazione (§6).
 */
export function taglioPerContesto(contesto: AttesaContesto): AttesaTaglio {
  return contesto === 'gioco' || contesto === 'bonus' ? 'grande' : 'compatto';
}

export function contestoSenzaGiocattolo(contesto: AttesaContesto): boolean {
  // Prenotato ed errori: qui serve chiarezza, non distrazione (§6).
  return contesto === 'prenotato' || contesto === 'errore';
}

/**
 * Telefono lento: poca memoria o pochi core. `deviceMemory` non esiste su
 * Safari, quindi il controllo è per difetto, non per presenza.
 */
export function dispositivoDebole(nav: Navigator | undefined = globalThis.navigator): boolean {
  if (!nav) return false;
  const memoria = (nav as Navigator & { deviceMemory?: number }).deviceMemory;
  const core = nav.hardwareConcurrency;
  return (memoria != null && memoria <= 2) || (core != null && core <= 4);
}

/** Memoria delle ultime attese: vive fra un componente e l'altro. */
const storiaAttese: GiocattoloId[] = [];

export function ultimeAttese(): readonly GiocattoloId[] {
  return storiaAttese.slice();
}

export function ricordaAttesa(id: GiocattoloId): void {
  storiaAttese.push(id);
  if (storiaAttese.length > 12) storiaAttese.shift();
}

export function dimenticaAttese(): void {
  storiaAttese.length = 0;
}

/** Mappa token → variabile CSS. La tinta resta sempre un token del tema. */
export function varTinta(tinta: AttesaTinta): string {
  return `var(--${tinta})`;
}
