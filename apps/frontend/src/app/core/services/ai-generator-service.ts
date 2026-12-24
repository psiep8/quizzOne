import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../environment/environment';

@Injectable({
  providedIn: 'root'
})
export class AiGeneratorService {
  private http = inject(HttpClient);

  private baseUrl = `${environment.apiUrl}/games`;

  /**
   * Innesca la generazione di un round AI nel Backend
   */
  triggerNewAiRound(
    gameId: number | null,
    category: string,
    type: string,
    difficulty: string,
    round?: number,
    restartRound?: number | null,
  ): Observable<any> {
    let params = new HttpParams()
      .set('category', category)
      .set('type', type)
      .set('difficulty', difficulty);
    // Il round della scaletta, non l'indice salvato: la TV può saltare un
    // gioco e l'atto deve restare quello giusto anche per Timeline.
    if (round != null && round > 0) params = params.set('round', String(round));
    // Rigioca o torna indietro: il backend riapre questo indice e scarta i successivi.
    if (restartRound != null && restartRound >= 0) {
      params = params.set('restartRound', String(restartRound));
    }

    return this.http.get(`${this.baseUrl}/${gameId}/generate-ai-round`, { params });
  }
}
