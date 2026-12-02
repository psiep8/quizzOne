import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { AudioService } from './audio.service';
import { CacciaAudioCues } from './caccia-audio-cues';

interface AudioMock {
  playCacciaScelta: ReturnType<typeof vi.fn>;
  playCacciaConferma: ReturnType<typeof vi.fn>;
  playCacciaPasso: ReturnType<typeof vi.fn>;
  playCacciaMuro: ReturnType<typeof vi.fn>;
  playCacciaTesoro: ReturnType<typeof vi.fn>;
  playCacciaX: ReturnType<typeof vi.fn>;
  playCacciaVia: ReturnType<typeof vi.fn>;
  playCacciaUltimi10: ReturnType<typeof vi.fn>;
  playCacciaFine: ReturnType<typeof vi.fn>;
}

describe('CacciaAudioCues', () => {
  let cues: CacciaAudioCues;
  let audio: AudioMock;

  beforeEach(() => {
    audio = {
      playCacciaScelta: vi.fn(), playCacciaConferma: vi.fn(), playCacciaPasso: vi.fn(),
      playCacciaMuro: vi.fn(), playCacciaTesoro: vi.fn(), playCacciaX: vi.fn(),
      playCacciaVia: vi.fn(), playCacciaUltimi10: vi.fn(), playCacciaFine: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [CacciaAudioCues, { provide: AudioService, useValue: audio as unknown as AudioService }],
    });
    cues = TestBed.inject(CacciaAudioCues);
  });

  it('collega il tesoro del server alla taglia giusta', () => {
    cues.handle({ sound: 'cacciaTesoro', value: 200 });
    cues.handle({ sound: 'cacciaTesoro', value: 100 });
    cues.handle({ sound: 'cacciaTesoro', value: 50 });

    expect(audio.playCacciaTesoro).toHaveBeenCalledWith(200);
    expect(audio.playCacciaTesoro).toHaveBeenCalledWith(100);
    expect(audio.playCacciaTesoro).toHaveBeenCalledWith(50);
  });

  it('suona muro, via, ultimi dieci e fine una volta per evento', () => {
    cues.handle({ sound: 'cacciaMuro' });
    cues.handle({ sound: 'cacciaVia' });
    cues.handle({ sound: 'cacciaUltimi10' });
    cues.handle({ sound: 'cacciaFine' });

    expect(audio.playCacciaMuro).toHaveBeenCalledTimes(1);
    expect(audio.playCacciaVia).toHaveBeenCalledTimes(1);
    expect(audio.playCacciaUltimi10).toHaveBeenCalledTimes(1);
    expect(audio.playCacciaFine).toHaveBeenCalledTimes(1);
  });

  it('ignora eventi senza un cue conosciuto', () => {
    cues.handle({ sound: 'altro' });
    cues.handle(null);

    expect(audio.playCacciaFine).not.toHaveBeenCalled();
  });
});
