import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Azzardo } from './azzardo.component';

class FakeAudio {
  static played: string[] = [];

  src: string;
  paused = true;
  volume = 1;
  preload = 'auto';
  currentTime = 0;

  constructor(src: string) {
    this.src = src;
  }

  play(): Promise<void> {
    this.paused = false;
    FakeAudio.played.push(this.src);
    return Promise.resolve();
  }

  pause(): void {
    this.paused = true;
  }

  addEventListener(): void {
    // Il test non ha bisogno degli eventi del media.
  }
}

describe('Azzardo media locale', () => {
  let fixture: ComponentFixture<Azzardo>;
  let originalAudio: typeof Audio;

  beforeEach(async () => {
    FakeAudio.played = [];
    originalAudio = window.Audio;
    Object.defineProperty(window, 'Audio', { value: FakeAudio, configurable: true });

    await TestBed.configureTestingModule({
      imports: [Azzardo],
    }).compileComponents();

    fixture = TestBed.createComponent(Azzardo);
  });

  afterEach(() => {
    fixture.destroy();
    Object.defineProperty(window, 'Audio', { value: originalAudio, configurable: true });
  });

  function setBet(media: any): void {
    fixture.componentRef.setInput('displayData', {
      phase: 'BET',
      level: 2,
      odds: 3,
      lossMultiplier: 0.8,
      secondsLeft: 15,
      manche: 2,
      total: 8,
      category: 'CANZONI',
      unit: 'anno',
      question: 'In che anno è uscita Imagine di John Lennon?',
      options: [1970, 1971, 1975, 1980],
      answerIndex: 1,
      value: 1971,
      media,
      clue: 'Guarda la foto e pensa all\'anno.',
      clueIndex: 1,
      clueTotal: 1,
      ready: [],
      rows: [],
      chips: 12,
      chipValue: 50,
    });
    fixture.detectChanges();
  }

  it('mostra la foto che arriva dalla banca locale', () => {
    setBet({
      kind: 'celebrity',
      name: 'Albert Einstein',
      imageUrl: 'http://192.168.1.10:8080/media/people/albert-einstein.jpg',
      clues: ['fisico tedesco'],
    });

    const image = fixture.nativeElement.querySelector('.az-photo img') as HTMLImageElement;
    expect(image).toBeTruthy();
    expect(image.getAttribute('src'))
      .toBe('http://192.168.1.10:8080/media/people/albert-einstein.jpg');
  });

  it('tiene la domanda grande e mette foto e nome sotto, al centro', () => {
    setBet({ kind: 'celebrity', name: 'Albert Einstein', imageUrl: '/media/a.jpg' });
    const host = fixture.nativeElement as HTMLElement;
    const question = host.querySelector('.az-question') as HTMLElement;
    const media = host.querySelector('.az-media') as HTMLElement;
    const photo = host.querySelector('.az-photo') as HTMLElement;
    const title = host.querySelector('.az-media-title') as HTMLElement;

    expect(question.textContent).toContain('In che anno');
    expect(title.textContent?.trim()).toBe('Albert Einstein');
    // L'ordine è domanda, immagine, titolo.
    expect(question.compareDocumentPosition(media) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(photo.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Le scritte di regia non ci sono più: restano manche e countdown.
    expect(host.querySelector('.az-hint')).toBeNull();
    expect(host.querySelector('.az-title')).toBeNull();
    expect(host.querySelector('.az-level')).toBeNull();
    expect(host.querySelector('.az-progress')?.textContent).toContain('MANCHE 2 / 8');
    expect(host.querySelector('.az-timer')?.textContent).toContain('15s');
  });

  it('per la cartina non chiede di contare i confini', () => {
    setBet({ kind: 'country', country: 'Italia', mapUrl: '/maps/it.svg' });
    const media = fixture.nativeElement.querySelector('.az-media') as HTMLElement;

    expect(media.querySelector('.az-media-title')?.textContent).toContain('Italia');
    expect(media.textContent).toContain('Rifletti: quanti confini ha?');
    expect(media.textContent).not.toContain('Guarda i confini');
  });

  it('N-37: non mostra le fiches scelte dalle squadre durante la puntata', () => {
    setBet({ kind: 'celebrity', name: 'Albert Einstein', imageUrl: '/media/a.jpg' });
    fixture.componentRef.setInput('displayData', {
      ...fixture.componentInstance.displayData,
      ready: [
        { playerName: 'Anna', ready: true, maxBet: 200, chips: [2, 0, 2, 0] },
        { playerName: 'Bruno', ready: false, maxBet: 100, chips: [] },
      ],
    });
    fixture.detectChanges();

    // N-37: la TV non mostra dove hanno puntato le squadre: niente pile
    // sull'opzione e niente totale accanto al nome durante la puntata.
    expect(fixture.nativeElement.querySelector('.az-bets')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.az-option .az-fiche').length).toBe(0);
    expect(fixture.nativeElement.querySelectorAll('.az-option .az-fiche-count').length).toBe(0);
    // Restano le spie di prontezza (anche per chi non ha ancora puntato),
    // ma senza il numero di fiches scelte.
    expect(fixture.nativeElement.querySelectorAll('.az-ready-team .az-fiche').length).toBe(2);
    expect(fixture.nativeElement.querySelectorAll('.az-ready-team .az-fiche-count').length).toBe(0);
  });

  it('nel reveal mostra la pila della puntata e il suo esito', () => {
    fixture.componentRef.setInput('displayData', {
      phase: 'REVEAL',
      level: 2,
      odds: 3,
      lossMultiplier: 0.8,
      secondsLeft: 0,
      manche: 2,
      total: 8,
      question: 'In che anno?',
      options: [1970, 1971, 1975, 1980],
      answerIndex: 1,
      value: 1971,
      unit: 'anno',
      chipValue: 50,
      ready: [],
      rows: [
        { playerName: 'Anna', played: true, chips: [3, 0, 0, 0], stake: 150, choice: 0,
          win: 0, loss: 150, points: -150, total: 50 },
      ],
    });
    fixture.detectChanges();

    const row = fixture.nativeElement.querySelector('.az-row') as HTMLElement;
    expect(row.querySelectorAll('.az-stack .az-fiche').length).toBe(3);
    expect(row.querySelector('.az-fiche-count')?.textContent).toContain('×3');
    expect(row.querySelector('.az-fiche.loss')).toBeTruthy();
    expect(row.textContent).toContain('150 pt su A');
  });

  it('riproduce la preview e carica la copertina locale', async () => {
    setBet({
      kind: 'song',
      title: 'Imagine',
      artist: 'John Lennon',
      previewUrl: 'http://192.168.1.10:8080/media/music/john-lennon-imagine.m4a',
      albumCover: 'http://192.168.1.10:8080/media/covers/john-lennon-imagine.jpg',
    });
    await fixture.whenStable();

    expect(FakeAudio.played)
      .toContain('http://192.168.1.10:8080/media/music/john-lennon-imagine.m4a');

    const cover = fixture.nativeElement.querySelector('.az-cover img') as HTMLImageElement;
    expect(cover).toBeTruthy();
    expect(cover.getAttribute('src'))
      .toBe('http://192.168.1.10:8080/media/covers/john-lennon-imagine.jpg');
  });
});
