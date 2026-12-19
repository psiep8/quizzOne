import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Azzardo } from './azzardo.component';
import { AudioService } from '../../../core/services/audio.service';
import { FakeAudioService } from '../../../shared/testing/test-doubles';

describe('Azzardo media locale', () => {
  let fixture: ComponentFixture<Azzardo>;
  let audio: FakeAudioService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Azzardo],
      providers: [{ provide: AudioService, useClass: FakeAudioService }],
    }).compileComponents();

    fixture = TestBed.createComponent(Azzardo);
    audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
  });

  afterEach(() => {
    fixture.destroy();
  });

  function setBet(media: any, extra: Record<string, any> = {}): void {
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
      ...extra,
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
    // Restano spie di prontezza (anche per chi non ha ancora puntato),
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

  it('PP-03: riproduce la preview in loop da sola e carica la copertina locale', async () => {
    setBet({
      kind: 'song',
      title: 'Imagine',
      artist: 'John Lennon',
      previewUrl: 'http://192.168.1.10:8080/media/music/john-lennon-imagine.m4a',
      albumCover: 'http://192.168.1.10:8080/media/covers/john-lennon-imagine.jpg',
    });
    await fixture.whenStable();

    expect(audio.played).toContain('preview:http://192.168.1.10:8080/media/music/john-lennon-imagine.m4a');
    expect(audio.preview.loop).toBe(true);
    expect(fixture.componentInstance.audioPlaying).toBe(true);
    expect(audio.played.filter((entry) => entry.startsWith('preview:'))).toHaveLength(1);

    const cover = fixture.nativeElement.querySelector('.az-cover img') as HTMLImageElement;
    expect(cover).toBeTruthy();
    expect(cover.getAttribute('src'))
      .toBe('http://192.168.1.10:8080/media/covers/john-lennon-imagine.jpg');
  });

  it('PP-03: non fa ripartire l’anteprima agli aggiornamenti della stessa manche', async () => {
    const media = {
      kind: 'song',
      title: 'Imagine',
      artist: 'John Lennon',
      previewUrl: '/media/music/imagine.m4a',
    };
    setBet(media);
    await fixture.whenStable();
    expect(audio.played.filter((entry) => entry.startsWith('preview:'))).toHaveLength(1);

    setBet(media, { secondsLeft: 12 });
    setBet(media, { secondsLeft: 9 });
    await fixture.whenStable();

    expect(audio.played.filter((entry) => entry.startsWith('preview:'))).toHaveLength(1);
  });

  it('PP-03: ferma l’anteprima a REVEAL, READ e alla distruzione del componente', async () => {
    const media = {
      kind: 'song',
      title: 'Imagine',
      artist: 'John Lennon',
      previewUrl: '/media/music/imagine.m4a',
    };
    setBet(media);
    await fixture.whenStable();
    expect(audio.previewPlaying()).toBe(true);

    setBet(media, { phase: 'READ' });
    expect(audio.previewPlaying()).toBe(false);
    expect(audio.played).toContain('preview-stop');

    audio.played.length = 0;
    setBet(media, { phase: 'BET', manche: 3 });
    await fixture.whenStable();
    expect(audio.previewPlaying()).toBe(true);

    setBet(media, { phase: 'REVEAL', manche: 3 });
    expect(audio.previewPlaying()).toBe(false);

    setBet(media, { phase: 'BET', manche: 4 });
    await fixture.whenStable();
    expect(audio.previewPlaying()).toBe(true);
    fixture.destroy();
    expect(audio.previewPlaying()).toBe(false);
  });

  it('PP-03: il pulsante ASCOLTA/PAUSA comanda lo stesso elemento condiviso', async () => {
    setBet({
      kind: 'song',
      title: 'Imagine',
      artist: 'John Lennon',
      previewUrl: '/media/music/imagine.m4a',
    });
    await fixture.whenStable();
    const button = fixture.nativeElement.querySelector('.az-play') as HTMLButtonElement;

    button.click();
    fixture.detectChanges();
    expect(audio.played).toContain('preview-pause');
    expect(audio.previewPlaying()).toBe(false);

    button.click();
    fixture.detectChanges();
    expect(audio.previewPlaying()).toBe(true);
    expect(audio.preview.url).toBe('/media/music/imagine.m4a');
  });

  it('PP-03: senza copertina mostra un fallback grafico decente, non solo «♪»', () => {
    setBet({
      kind: 'song',
      title: 'Bohemian Rhapsody',
      artist: 'Queen',
      previewUrl: '/media/music/queen-bohemian-rhapsody.m4a',
      albumCover: '',
    });

    const cover = fixture.nativeElement.querySelector('.az-cover') as HTMLElement;
    expect(cover.querySelector('img')).toBeNull();
    const fallback = cover.querySelector('.az-cover-fallback') as HTMLElement;
    expect(fallback).toBeTruthy();
    expect(fallback.textContent?.trim()).not.toBe('♪');
    expect(fallback.textContent).toContain('B');
    expect(fallback.textContent).toContain('Bohemian Rhapsody');
    expect(fallback.getAttribute('role')).toBe('img');
    expect(fallback.getAttribute('aria-label')).toContain('Copertina non disponibile');
  });

  it('PP-03: se la copertina non si carica passa al fallback grafico', () => {
    setBet({
      kind: 'song',
      title: 'Imagine',
      artist: 'John Lennon',
      previewUrl: '/media/music/imagine.m4a',
      albumCover: '/media/covers/imagine.jpg',
    });
    const image = fixture.nativeElement.querySelector('.az-cover img') as HTMLImageElement;
    expect(image).toBeTruthy();

    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    const cover = fixture.nativeElement.querySelector('.az-cover') as HTMLElement;
    expect(cover.querySelector('img')).toBeNull();
    expect(cover.querySelector('.az-cover-fallback')?.textContent).toContain('Imagine');
  });

  it('senza previewUrl non avvia nulla', () => {
    setBet({ kind: 'song', title: 'Imagine', artist: 'John Lennon' });
    expect(audio.played.some((entry) => entry.startsWith('preview:'))).toBe(false);
  });
});
