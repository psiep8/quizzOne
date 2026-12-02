import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';

import { CacciaPlayComponent } from './caccia-play.component';
import { CacciaApiService } from '../../../core/services/caccia-api.service';
import { CacciaAudioCues } from '../../../core/services/caccia-audio-cues';
import { ReliabilityService } from '../../../core/services/reliability.service';
import { WebSocketService } from '../../../core/websocket/web-socket.service';

describe('CacciaPlayComponent — vista privata', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CacciaPlayComponent],
      providers: [
        { provide: CacciaApiService, useValue: {} },
        { provide: CacciaAudioCues, useValue: { handle: vi.fn() } },
        { provide: ReliabilityService, useValue: {} },
        { provide: WebSocketService, useValue: {} },
        { provide: Router, useValue: { navigateByUrl: vi.fn() } },
      ],
    });
  });

  it('prende punti e tesori dal server, non dal movimento locale', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance;

    component.applica({
      gameId: 1,
      type: 'CACCIA',
      action: 'CACCIA_POSITION',
      phase: 'PLAY',
      secondsLeft: 100,
      points: 150,
      treasures: 2,
      x: 50,
      y: 50,
      direction: 'destra',
      corrected: false,
    });

    expect(component.punti()).toBe(150);
    expect(component.tesori()).toBe(2);
    expect(component.fase()).toBe('PLAY');
    expect(component.secondi()).toBe(100);
  });

  it('una correzione del server sposta il corpo, non aggiunge punti', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance;

    component.applica({
      gameId: 1,
      type: 'CACCIA',
      action: 'CACCIA_POSITION',
      phase: 'PLAY',
      secondsLeft: 100,
      points: 150,
      treasures: 2,
      x: 52.5,
      y: 49.5,
      direction: 'sinistra',
      corrected: true,
      reason: 'wall',
    });

    expect(component.punti()).toBe(150);
    expect(component.tesori()).toBe(2);
  });
});
