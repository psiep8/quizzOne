/**
 * Voce di misura per `check:bundle`: le tre librerie nuove più il codice dei
 * giocattoli, tutto ciò che l'attesa carica con `import()` quando serve.
 * `matter-js` resta esterno: è già nel progetto (Biglie, Casino).
 */
import rough from 'roughjs';
import confetti from 'canvas-confetti';
import { animate } from 'motion/mini';
import { creaGiocattolo } from '../../apps/frontend/src/app/features/remote/attesa/attesa-giocattoli.ts';

export { rough, confetti, animate, creaGiocattolo };
