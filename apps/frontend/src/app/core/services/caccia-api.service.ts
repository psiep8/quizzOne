import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../environment/environment';

export type CacciaPhase = 'LOBBY' | 'INTRO' | 'PLAY' | 'PAUSA' | 'FINE';
export type CacciaHotCold = 'cold' | 'warm' | 'hot';
export type CacciaCompass = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SO' | 'O' | 'NO';

export interface CacciaHint {
  hotCold: CacciaHotCold;
  compass: CacciaCompass;
}

export interface CacciaMapInfo {
  slug: string;
  name: string;
  width_m: number;
  height_m: number;
  attribution: string;
}

export interface CacciaMapCenter {
  nome: string;
  lat: number;
  lon: number;
}

export interface CacciaMapSettings {
  format_version: number;
  superficie_km2: number;
  raggio_m: number;
  centri: Record<string, CacciaMapCenter>;
}

export interface CacciaPlace {
  display_name: string;
  lat: string;
  lon: string;
}

export interface CacciaPlayerState {
  name: string;
  character: 'uomo' | 'donna';
  x: number;
  y: number;
  direction: string;
  points: number;
  treasures: number;
  joined: boolean;
}

export interface CacciaFound {
  id: number;
  name: string;
  x: number;
  y: number;
  value: number;
  foundAt: number;
}

/** Tesoro ancora da prendere, mostrato solo nella prova visiva. */
export interface CacciaVisibleTreasure {
  id: number;
  x: number;
  y: number;
  value: number;
}

export interface CacciaPublicState {
  type: 'CACCIA';
  action: string;
  gameId: number;
  phase: CacciaPhase;
  secondsLeft: number;
  durationSeconds: number;
  theme: string;
  map: CacciaMapInfo;
  players: CacciaPlayerState[];
  found: CacciaFound[];
  visibleTreasures?: CacciaVisibleTreasure[];
  remaining: number;
  assignPoints: boolean;
  capPoints: number;
  introSeconds: number;
  sound?: string;
  value?: number;
}

export interface CacciaPrivateState extends CacciaPublicState {
  name: string;
  character: 'uomo' | 'donna';
  x: number;
  y: number;
  direction: string;
  points: number;
  treasures: number;
  lastSeq: number;
  corrected: boolean;
  hint?: CacciaHint;
  reason?: 'speed' | 'wall' | 'phase' | 'stale' | 'invalid';
}

/**
 * API REST della caccia. Il telefono riusa la sessione di `/play`, la TV quella
 * della regia: qui non si creano token e non si mandano punti.
 */
@Injectable({ providedIn: 'root' })
export class CacciaApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  /** Mappa scelta dalla regia, letta dal server (vale anche per un'altra TV). */
  regiaMap(): Observable<{ mapSlug: string }> {
    return this.http.get<{ mapSlug: string }>(`${this.baseUrl}/games/caccia/regia`);
  }

  /** Salva la mappa scelta dalla regia, così la TV la legge dal server. */
  saveRegiaMap(mapSlug: string): Observable<{ mapSlug: string }> {
    return this.http.post<{ mapSlug: string }>(
      `${this.baseUrl}/games/caccia/regia`, { mapSlug });
  }

  /** Superficie, raggio e centri configurati nel progetto. */
  mapSettings(): Observable<CacciaMapSettings> {
    return this.http.get<CacciaMapSettings>(`${this.baseUrl}/games/caccia/map-settings`);
  }

  /** Salva il centro scelto dalla regia per la mappa corrente. */
  saveMapCenter(body: { slug: string; nome: string; lat: number; lon: number }): Observable<CacciaMapSettings> {
    return this.http.post<CacciaMapSettings>(`${this.baseUrl}/games/caccia/map-settings`, body);
  }

  /** Cerca un luogo sul server, che a sua volta interroga OpenStreetMap. */
  searchPlaces(query: string): Observable<CacciaPlace[]> {
    return this.http.get<CacciaPlace[]>(`${this.baseUrl}/games/caccia/geocode`, {
      params: new HttpParams().set('q', query),
    });
  }

  start(gameId: number, body: {
    mapSlug: string;
    theme: string;
    durationSeconds: number;
    assignPoints: boolean;
    capPoints: number;
    players: string[];
  }): Observable<CacciaPublicState> {
    return this.http.post<CacciaPublicState>(`${this.baseUrl}/games/${gameId}/caccia/start`, body);
  }

  state(gameId: number, player?: string): Observable<CacciaPublicState | CacciaPrivateState> {
    let params = new HttpParams();
    if (player) params = params.set('player', player);
    return this.http.get<CacciaPublicState | CacciaPrivateState>(
      `${this.baseUrl}/games/${gameId}/caccia/state`, { params });
  }

  begin(gameId: number): Observable<CacciaPublicState> {
    return this.http.post<CacciaPublicState>(`${this.baseUrl}/games/${gameId}/caccia/begin`, {});
  }

  pause(gameId: number): Observable<CacciaPublicState> {
    return this.http.post<CacciaPublicState>(`${this.baseUrl}/games/${gameId}/caccia/pause`, {});
  }

  resume(gameId: number): Observable<CacciaPublicState> {
    return this.http.post<CacciaPublicState>(`${this.baseUrl}/games/${gameId}/caccia/resume`, {});
  }

  stop(gameId: number): Observable<CacciaPublicState> {
    return this.http.post<CacciaPublicState>(`${this.baseUrl}/games/${gameId}/caccia/stop`, {});
  }

  reset(gameId: number): Observable<{ reset: boolean; gameId: number }> {
    return this.http.post<{ reset: boolean; gameId: number }>(
      `${this.baseUrl}/games/${gameId}/caccia/reset`, {});
  }

  /** La TV chiude un tesoro: il server compone punti e classifica. */
  saveScoreboard(gameId: number): Observable<{ saved: number; gameId: number }> {
    return this.http.post<{ saved: number; gameId: number }>(
      `${this.baseUrl}/games/${gameId}/caccia/scoreboard`, {});
  }
}
