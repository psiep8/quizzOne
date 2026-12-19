import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environment/environment';
import { ReliabilityService } from './reliability.service';

export interface MediaItem {
  id: string;
  category: string;
  game: string;
  title: string;
  file: string;
  status: string;
  reason: string | null;
}

export interface MediaCategory {
  id: string;
  label: string;
  total: number;
  present: number;
  missing: number;
  light: 'verde' | 'giallo' | 'rosso';
}

export interface MediaCommand {
  id: string;
  command: string;
}

export interface MediaCategoryAnomaly {
  id: string;
  category: string;
  game: string;
  title: string;
  file: string;
  detail: string;
}

export interface MediaSimulation {
  evenings: number;
  rounds: number;
  emptyRounds: number;
  repeats: number;
  issues: string[];
  minimums: Record<string, number>;
}

export interface MediaHttpReport {
  checked: number;
  failed: number;
  baseUrl: string;
  failures: string[];
}

export interface MediaPlaybackCheck {
  status: 'OK' | 'FALLITO' | 'NON_ESEGUITO' | string;
  checked: number;
  failed: number;
  autoplayBlocked: boolean;
  failures: string[];
  message: string;
}

export interface MediaCheckResult {
  status: 'IDLE' | 'RUNNING' | 'DONE' | 'ERROR';
  checkedAt: number;
  deep: boolean;
  total: number;
  present: number;
  missingCount: number;
  light: 'verde' | 'giallo' | 'rosso';
  ready: boolean;
  categories: MediaCategory[];
  verdictIssues: string[];
  missing: MediaItem[];
  orphans: string[];
  commands: MediaCommand[];
  metrics: Record<string, number>;
  version?: string;
  checkedAtIso?: string;
  fingerprint?: string;
  fingerprints?: Record<string, string>;
  categoryAnomalies?: MediaCategoryAnomaly[];
  simulation?: MediaSimulation;
  http?: MediaHttpReport;
  playback?: MediaPlaybackCheck;
  summary?: string;
  stale?: boolean;
  staleReason?: string | null;
  progress?: string;
  progressPercent?: number;
}

export interface MediaJobDef {
  id: string;
  label: string;
  command: string;
}

export interface MediaJobStatus {
  available: boolean;
  profileAllowed: boolean;
  toolsAvailable: boolean;
  activeJob: string | null;
  state: 'IDLE' | 'RUNNING' | 'DONE' | 'ERROR' | 'CANCELLED';
  exitCode: number | null;
  jobs: MediaJobDef[];
  log: string[];
}

/**
 * Chiamate del tab MEDIA. La sessione di regia vive in memoria in
 * ReliabilityService; come ripiego si legge il token ADMIN/TV salvato dal
 * pannello, così il tab funziona anche dopo un ricaricamento.
 */
@Injectable({ providedIn: 'root' })
export class MediaAdminService {
  private http = inject(HttpClient);
  private reliability = inject(ReliabilityService);
  private baseUrl = environment.apiUrl;
  private seq = 0;

  check(deep: boolean, refresh: boolean): Observable<MediaCheckResult> {
    // Nonce: il polling non deve leggere una risposta DONE vecchia dalla cache
    // del browser mentre il backend sta ricalcolando.
    const params = new HttpParams()
      .set('deep', String(deep))
      .set('refresh', String(refresh))
      .set('_', `${Date.now()}-${++this.seq}`);
    return this.http.get<MediaCheckResult>(`${this.baseUrl}/admin/media/check`, { params, ...this.headers() });
  }

  jobs(): Observable<MediaJobStatus> {
    return this.http.get<MediaJobStatus>(`${this.baseUrl}/admin/media/jobs`, this.headers());
  }

  startJob(id: string): Observable<MediaJobStatus> {
    return this.http.post<MediaJobStatus>(`${this.baseUrl}/admin/media/jobs`, { id }, this.headers());
  }

  cancelJob(): Observable<MediaJobStatus> {
    return this.http.post<MediaJobStatus>(`${this.baseUrl}/admin/media/jobs/cancel`, {}, this.headers());
  }

  private headers(): { headers: Record<string, string> } {
    const token = this.reliability.sessionToken() ?? this.storedRegiaToken();
    return token ? { headers: { 'X-Session-Token': token } } : { headers: {} };
  }

  private storedRegiaToken(): string | null {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith('quizzone.session.')) continue;
        if (!key.endsWith('.ADMIN') && !key.endsWith('.TV')) continue;
        const token = localStorage.getItem(key);
        if (token) return token;
      }
    } catch {
      // Storage non disponibile: la richiesta parte senza token e il server risponde 401.
    }
    return null;
  }
}
