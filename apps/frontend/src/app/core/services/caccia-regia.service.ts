import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';

import { CacciaApiService } from './caccia-api.service';

/**
 * Scelte della regia per la Caccia.
 *
 * <p>La mappa non è più fissata nel codice: la sceglie la regia nel pannello
 * admin, la salva il server e la TV la legge da lì, così vale anche se la TV è
 * su un altro dispositivo. La copia locale resta solo per l'avvio immediato:
 * senza server la scelta della regia non arriverebbe alla TV.</p>
 */
@Injectable({ providedIn: 'root' })
export class CacciaRegiaService {
  private static readonly KEY = 'cacciaRegiaMap';

  private readonly api = inject(CacciaApiService);

  /** Slug della mappa scelta in regia; vuoto finché non sceglie. */
  readonly mapSlug = signal(this.restore());

  /**
   * Mappa dalla regia letta dal server; se il server non risponde vale la
   * copia locale dell'ultima scelta.
   */
  load(): Observable<string> {
    return this.api.regiaMap().pipe(
      map((state) => String(state?.mapSlug ?? '').trim()),
      tap((slug) => {
        if (slug) this.remember(slug);
      }),
      catchError(() => of(this.mapSlug())),
    );
  }

  /** Salva la mappa scelta in regia, sul server e in copia locale. */
  /** `force` salva anche la stessa mappa: la regia la sceglie a mano. */
  choose(mapSlug: string, force = false): void {
    const slug = String(mapSlug ?? '').trim();
    // Stessa mappa: né un altro salvataggio né un'altra scrittura locale.
    if (!slug || (!force && slug === this.mapSlug())) return;
    this.remember(slug);
    this.api.saveRegiaMap(slug).subscribe({
      next: (state) => {
        const saved = String(state?.mapSlug ?? '').trim();
        if (saved) this.remember(saved);
      },
      error: () => undefined,
    });
  }

  /** La scelta vale anche a pagina ricaricata: senza memoria tornerebbe vuota. */
  private remember(slug: string): void {
    if (slug === this.mapSlug()) return;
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
