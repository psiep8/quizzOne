import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import {App} from './app/app.component';

// Migrazione 3.x → 4.0: le chiavi del browser passano da `pubgame.*` a
// `quizzone.*`. Un telefono già aperto a metà serata non deve perdere la
// sessione (o il tema) solo perché è cambiato il nome tecnico.
try {
  const legacy = 'pubgame.';
  const current = 'quizzone.';
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key || !key.startsWith(legacy)) continue;
    const next = current + key.slice(legacy.length);
    if (localStorage.getItem(next) === null) {
      localStorage.setItem(next, localStorage.getItem(key) ?? '');
    }
  }
} catch {
  // Storage negato o pieno: si riparte con le chiavi nuove, come prima.
}

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
