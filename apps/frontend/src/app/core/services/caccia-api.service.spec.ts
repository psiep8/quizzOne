import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { CacciaApiService } from './caccia-api.service';

describe('CacciaApiService', () => {
  let service: CacciaApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CacciaApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('avvia la caccia con la configurazione della regia', () => {
    service.start(12, {
      mapSlug: 'palata',
      theme: 'sunset-pop',
      durationSeconds: 180,
      assignPoints: true,
      capPoints: 600,
      players: ['Anna', 'Bruno'],
    }).subscribe();

    const request = http.expectOne('/games/12/caccia/start');
    expect(request.request.method).toBe('POST');
    expect(request.request.body.mapSlug).toBe('palata');
    expect(request.request.body.players).toEqual(['Anna', 'Bruno']);
    request.flush({});
  });

  it('legge la vista privata del telefono con il nome della sessione', () => {
    service.state(12, 'Anna').subscribe();

    const request = http.expectOne('/games/12/caccia/state?player=Anna');
    expect(request.request.method).toBe('GET');
    request.flush({});
  });

  it('chiude il tesoro passando dal servizio punteggi del server', () => {
    service.saveScoreboard(12).subscribe();

    const request = http.expectOne('/games/12/caccia/scoreboard');
    expect(request.request.method).toBe('POST');
    request.flush({ saved: 2, gameId: 12 });
  });
});
