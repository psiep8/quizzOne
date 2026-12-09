import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AttesaComponent } from './attesa.component';

describe('AttesaComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AttesaComponent] });
  });

  it('il taglio grande monta un giocattolo CSS e lo toglie all’uscita', async () => {
    const fixture = TestBed.createComponent(AttesaComponent);
    fixture.componentRef.setInput('testo', 'Prossimo gioco: ARENA');
    fixture.componentRef.setInput('taglio', 'grande');
    fixture.componentRef.setInput('forza', 'timbro');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.getAttribute('data-taglio')).toBe('grande');
    expect(fixture.nativeElement.getAttribute('data-giocattolo')).toBe('timbro');
    const radice = fixture.nativeElement as HTMLElement;
    expect(radice.querySelector('.g-timbro')).not.toBeNull();
    fixture.destroy();
    expect(radice.querySelector('.g-timbro')).toBeNull();
  });

  it('prenotato: nessun giocattolo, solo il timbro fermo', async () => {
    const fixture = TestBed.createComponent(AttesaComponent);
    fixture.componentRef.setInput('testo', 'HAI PRENOTATO');
    fixture.componentRef.setInput('contesto', 'prenotato');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.getAttribute('data-tocco')).toBe('off');
    const radice = fixture.nativeElement as HTMLElement;
    expect(radice.querySelector('.attesa-prenotato')).not.toBeNull();
    expect(radice.querySelector('.attesa-palco')).toBeNull();
  });

  it('il tocco si spegne appena un round parte', async () => {
    const fixture = TestBed.createComponent(AttesaComponent);
    fixture.componentRef.setInput('testo', 'Hai risposto');
    fixture.componentRef.setInput('contesto', 'risposte');
    fixture.componentRef.setInput('forza', 'timbro');
    fixture.componentRef.setInput('tocco', false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.getAttribute('data-tocco')).toBe('off');
    const radice = fixture.nativeElement as HTMLElement;
    const palco = radice.querySelector('.attesa-palco') as HTMLElement;
    palco.dispatchEvent(new Event('pointerdown'));
    // Il tocco chiuso non fa ripartire il timbro: nessuna eccezione e stato fermo.
    expect(palco.getAttribute('aria-hidden')).toBe('true');
  });

  it('la riga utile è un role=status e resta fuori dal giocattolo', async () => {
    const fixture = TestBed.createComponent(AttesaComponent);
    fixture.componentRef.setInput('testo', 'Classifica in TV');
    fixture.componentRef.setInput('contesto', 'classifica');
    fixture.componentRef.setInput('forza', 'timbro');
    fixture.detectChanges();
    await fixture.whenStable();
    const radice = fixture.nativeElement as HTMLElement;
    expect(radice.querySelector('[role="status"]')?.textContent).toContain('Classifica in TV');
    expect(radice.querySelector('.attesa-palco')?.getAttribute('aria-hidden')).toBe('true');
  });
});
