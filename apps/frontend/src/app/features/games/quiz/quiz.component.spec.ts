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

  it('accende in acido la risposta giusta e in pomodoro la sbagliata', async () => {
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
    expect(buttons[0].classList).not.toContain('wrong');
    expect(buttons[1].classList).toContain('wrong');
    expect(buttons[1].disabled).toBe(true);
  });

  it('N-18: la barra scende con il timer e sparisce nel respiro', async () => {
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
    fixture.detectChanges();
    await fixture.whenStable();
    expect(element.querySelector('.quiz-timer')).toBeNull();
  });

  it('should label the options from A to D', () => {
    expect(component.getLetter(0)).toBe('A');
    expect(component.getLetter(2)).toBe('C');
    expect(component.getLetter(3)).toBe('D');
    expect(component.getLetter(4)).toBeUndefined();
  });

  it('al reveal mostra i punti di ogni squadra', async () => {
    fixture.componentRef.setInput('displayData', {
      question: 'Qual è la capitale d’Italia?',
      isReading: false,
      options: ['Roma', 'Milano'],
      mancheReveal: { correctAnswer: 'Roma' },
      mancheResults: [
        { playerName: 'Anna', isCorrect: true, points: 120, answered: true },
        { playerName: 'Bruno', isCorrect: false, points: -80, answered: true },
      ],
    });
    fixture.detectChanges();
    await fixture.whenStable();

    // A 720p il reveal deve stare in scena: le opzioni lasciano il posto alla card.
    expect(fixture.nativeElement.querySelector('.quiz-options-grid')).toBeNull();
    const teams = fixture.nativeElement.querySelectorAll('.quiz-reveal-team') as NodeListOf<HTMLElement>;
    expect(teams).toHaveLength(2);
    expect(teams[0].textContent).toContain('Anna');
    expect(teams[0].textContent).toContain('+120');
    expect(teams[0].classList).toContain('ok');
    expect(teams[1].textContent).toContain('Bruno');
    expect(teams[1].textContent).toContain('-80');
    expect(teams[1].classList).toContain('no');
  });
});
