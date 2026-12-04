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
