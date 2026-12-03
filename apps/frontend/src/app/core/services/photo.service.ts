import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../environment/environment';

/** Foto di un tavolo come la restituisce il server (N-52). */
export interface TeamPhoto {
  /** Nome della squadra ridotto a slug: `i-senza-filtri`. */
  team: string;
  url: string;
  savedAt: string;
  bytes: number;
}

/**
 * Foto dei tavoli: vivono sul computer della serata, in `data/photos`.
 * Il telefono carica, la regia elenca e cancella, TV e poster leggono.
 */
@Injectable({ providedIn: 'root' })
export class PhotoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  list(gameId: number | string): Observable<TeamPhoto[]> {
    return this.http
      .get<{ photos: TeamPhoto[] }>(`${this.baseUrl}/games/${gameId}/photos`)
      .pipe(map((response) => response.photos ?? []));
  }

  upload(gameId: number | string, team: string, file: File): Observable<TeamPhoto> {
    const body = new FormData();
    body.append('team', team);
    body.append('photo', file);
    return this.http.post<TeamPhoto>(`${this.baseUrl}/games/${gameId}/photos`, body);
  }

  remove(gameId: number | string, team: string): Observable<{ removed: number }> {
    return this.http.delete<{ removed: number }>(
      `${this.baseUrl}/games/${gameId}/photos/${encodeURIComponent(team)}`,
    );
  }

  removeAll(gameId: number | string): Observable<{ removed: number }> {
    return this.http.delete<{ removed: number }>(`${this.baseUrl}/games/${gameId}/photos`);
  }
}

/** Nome squadra → stessa forma dello slug del server. */
export function teamSlug(name: string): string {
  return String(name ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
