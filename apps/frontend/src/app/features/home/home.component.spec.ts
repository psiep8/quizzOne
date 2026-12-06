import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { HomeComponent } from './home.component';

/**
 * La pagina `/` è la porta del sito: tre pulsanti, uno per ruolo. Se sparisce
 * un link, chi arriva dal QR o dal dominio non sa da dove entrare.
 */
describe('HomeComponent', () => {
  it('mostra i tre ingressi: regia, TV, giocatore', async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    const links = Array.from(fixture.nativeElement.querySelectorAll('a')) as HTMLAnchorElement[];

    expect(links).toHaveLength(3);
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/admin', '/tv', '/play']);
    const testo = fixture.nativeElement.textContent;
    expect(testo).toContain('presentatore');
    expect(testo).toContain('Schermo');
    expect(testo).toContain('giocatore');
  });
});
