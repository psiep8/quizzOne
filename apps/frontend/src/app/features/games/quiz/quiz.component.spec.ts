import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Quiz } from './quiz.component';

describe('Quiz', () => {
  let component: Quiz;
  let fixture: ComponentFixture<Quiz>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Quiz],
    }).compileComponents();

    fixture = TestBed.createComponent(Quiz);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('displayData', {
      question: 'Qual è la capitale d’Italia?',
      isReading: false,
      correctAnswer: null,
    });
    fixture.componentRef.setInput('safeOptions', ['Roma', 'Milano']);
    fixture.componentRef.setInput('timer', 10);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the question and the options', () => {
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('.quiz-question')?.textContent).toContain('capitale');
    expect(element.querySelectorAll('.quiz-option-btn')).toHaveLength(2);
  });

  it('accende in acido solo la risposta giusta', async () => {
    fixture.componentRef.setInput('displayData', {
      question: 'Qual è la capitale d’Italia?',
      isReading: false,
      options: ['Roma', 'Milano'],
      answerIndex: 0,
      wrongIndexes: [1],
      answersLocked: true,
    });
    fixture.detectChanges();
    await fixture.whenStable();

    const buttons = fixture.nativeElement.querySelectorAll('.quiz-option-btn') as NodeListOf<HTMLButtonElement>;
    expect(buttons[0].classList).toContain('correct');
    expect(buttons[1].classList).not.toContain('correct');
    expect(buttons[1].classList).not.toContain('wrong');
    expect(buttons[1].disabled).toBe(true);
  });

  it('NF-01: durante la lettura mostra domanda, risposte e timer fermo', async () => {
    fixture.componentRef.setInput('displayData', {
      question: 'Qual è la capitale d’Italia?',
      options: ['Roma', 'Milano'],
      isReading: false,
      answersLocked: false,
      revealed: false,
      mancheSeconds: 15,
      totalManches: 4,
    });
    fixture.componentRef.setInput('timer', 9);
    fixture.detectChanges();
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    const bar = element.querySelector('.quiz-timer') as HTMLElement;
    expect(bar.getAttribute('aria-valuenow')).toBe('9');
    expect((element.querySelector('.quiz-timer-fill') as HTMLElement).style.width).toBe('60%');
    expect(element.querySelector('.quiz-timer-label')?.textContent).toContain('9s');

    fixture.componentRef.setInput('displayData', {
      question: 'Qual è la capitale d’Italia?',
      options: ['Roma', 'Milano'],
      isReading: true,
      answersLocked: false,
      revealed: false,
      mancheSeconds: 15,
      totalManches: 4,
    });
    fixture.componentRef.setInput('timer', 15);
    fixture.detectChanges();
    await fixture.whenStable();
    const barraFerma = element.querySelector('.quiz-timer') as HTMLElement;
    expect(barraFerma).toBeTruthy();
    expect(barraFerma.getAttribute('aria-valuenow')).toBe('15');
    expect(element.querySelectorAll('.quiz-option-btn')).toHaveLength(2);
  });

  it('should label the options from A to D', () => {
    expect(component.getLetter(0)).toBe('A');
    expect(component.getLetter(2)).toBe('C');
    expect(component.getLetter(3)).toBe('D');
    expect(component.getLetter(4)).toBeUndefined();
  });

  it('a manche chiusa le opzioni restano e la corretta si accende', async () => {
    fixture.componentRef.setInput('displayData', {
      question: 'Qual è la capitale d’Italia?',
      isReading: false,
      options: ['Roma', 'Milano'],
      answerIndex: 0,
      mancheReveal: { correctAnswer: 'Roma' },
      answersLocked: true,
    });
    fixture.detectChanges();
    await fixture.whenStable();

    // Niente cartello «RISPOSTA ESATTA»: la corretta si legge sulla griglia.
    expect(fixture.nativeElement.querySelector('.quiz-reveal')).toBeNull();
    const buttons = fixture.nativeElement.querySelectorAll('.quiz-option-btn') as NodeListOf<HTMLButtonElement>;
    expect(buttons).toHaveLength(2);
    expect(buttons[0].classList).toContain('correct');
    expect(buttons[1].classList).not.toContain('correct');
  });

  it('a fine round non mostra il riepilogo delle manche', async () => {
    fixture.componentRef.setInput('displayData', {
      question: 'Qual è la capitale d’Italia?',
      isReading: false,
      options: ['Roma', 'Milano'],
      revealed: true,
      summary: [{ question: 'Q1', correctAnswer: 'Roma', correctTeams: ['Anna'], wrongTeams: [] }],
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.quiz-solution')).toBeNull();
  });
});
