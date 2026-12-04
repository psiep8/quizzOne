import { Injectable, signal } from '@angular/core';

/**
 * Scelte della regia per la Caccia.
 *
 * <p>La mappa non è più fissata nel codice: la sceglie la regia nel pannello
 * admin e la TV la legge da qui, così il bonus gioca la serata sulla mappa
 * generata scelta in regia. La scelta è ricordata anche a pagina ricaricata:
 * senza memoria la TV tornerebbe alla mappa predefinita a ogni refresh.</p>
 *
 * <p>La memoria vive nel browser della regia e della TV: se il pannello admin
 * gira su un altro dispositivo con un altro browser la scelta non arriva, ed è il
 * limite noto di questa prima versione.</p>
 */
@Injectable({ providedIn: 'root' })
export class CacciaRegiaService {
  private static readonly KEY = 'cacciaRegiaMap';

  /** Slug della mappa scelta in regia; vuoto finché non sceglie. */
  readonly mapSlug = signal(this.restore());

  /** Salva la mappa scelta in regia. */
  choose(mapSlug: string): void {
    const slug = String(mapSlug ?? '').trim();
    if (!slug || slug === this.mapSlug()) return;
    this.mapSlug.set(slug);
    try {
      localStorage.setItem(CacciaRegiaService.KEY, slug);
    } catch {
      // Storage negato: la scelta resta valida finché la pagina è aperta.
    }
  }

  private restore(): string {
    try {
      return String(localStorage.getItem(CacciaRegiaService.KEY) ?? '').trim();
    } catch {
      return '';
    }
  }
}
