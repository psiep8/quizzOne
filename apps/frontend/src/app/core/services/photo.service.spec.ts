import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { PhotoService } from './photo.service';
import { environment } from '../environment/environment';

/**
 * N-52 — le foto si caricano dal telefono, ma si cancellano dalla regia.
 *
 * `SessionAuthenticationFilter` lascia pubblico il `POST /photos` del telefono
 * e chiede una sessione della stessa partita per il `DELETE`: senza
 * `X-Session-Token` la ✕ della regia rispondeva 401 e la foto restava a
 * schermo. Qui il token è quello che la regia tiene in memoria.
 */
describe('PhotoService', () => {
  let service: PhotoService;
  let http: HttpTestingController;

  const TOKEN_KEY = 'quizzone.session.7.ADMIN';

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PhotoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('la ✕ della regia porta il token della sessione', () => {
    localStorage.setItem(TOKEN_KEY, 'token-regia');
    service.remove(7, 'i-senza-filtri').subscribe();

    const request = http.expectOne(`${environment.apiUrl}/games/7/photos/i-senza-filtri`);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.headers.get('X-Session-Token')).toBe('token-regia');
    request.flush({ removed: 1 });
  });

  it('«cancella tutte» porta lo stesso token', () => {
    localStorage.setItem(TOKEN_KEY, 'token-regia');
    service.removeAll('7').subscribe();

    const request = http.expectOne(`${environment.apiUrl}/games/7/photos`);
    expect(request.request.method).toBe('DELETE');
    expect(request.request.headers.get('X-Session-Token')).toBe('token-regia');
    request.flush({ removed: 3 });
  });

  it('una TV abbinata basta, e la partita sbagliata non presta il token', () => {
    localStorage.setItem('quizzone.session.7.TV', 'token-tv');
    service.remove(7, 'anna').subscribe();
    const request = http.expectOne(`${environment.apiUrl}/games/7/photos/anna`);
    expect(request.request.headers.get('X-Session-Token')).toBe('token-tv');
    request.flush({ removed: 1 });

    // La sessione della partita 7 non vale per la 8: meglio nessun header che
    // uno sbagliato, che il server rifiuterebbe con 403.
    service.remove(8, 'anna').subscribe();
    const altra = http.expectOne(`${environment.apiUrl}/games/8/photos/anna`);
    expect(altra.request.headers.has('X-Session-Token')).toBe(false);
    altra.flush({ removed: 0 });
  });
});
