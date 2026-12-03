import { readFileSync, writeFileSync } from 'node:fs';

function edit(path, pairs) {
  const text = readFileSync(path, 'utf8');
  let next = text;
  for (const [find, replace] of pairs) {
    if (!next.includes(find)) {
      console.error(`NON TROVATO in ${path}: ${find.slice(0, 80)}`);
      process.exitCode = 1;
      continue;
    }
    next = next.replace(find, replace);
  }
  writeFileSync(path, next, 'utf8');
  console.log(`ok ${path}`);
}

edit('docs/MANIFESTO-AUDIO.md', [
  [
    "| `tick` | `interface/tick.m4a` | TV | 0,25 s | `click tick single`, `ui tick`, `wooden click` | Kenney Interface |\r\n",
    "| `tick` | `interface/tick.m4a` | TV | 0,25 s | `click tick single`, `ui tick`, `wooden click` | Kenney Interface |\r\n" +
      "| `slotSpin` | `interface/slotSpin.m4a` | TV | 0,12 s | tick meccanico del rullo: uno per ogni cambio di nome | Nostra (sintesi renderizzata) |\r\n" +
      "| `slotStop` | `interface/slotStop.m4a` | TV | 0,4 s | clack del nastro che si ferma sulla scelta | Nostra (sintesi renderizzata) |\r\n" +
      "| `slotWin` | `interface/slotWin.m4a` | TV | 1,2 s | jingle breve della scelta, diverso dall'ingresso bonus | Nostra (sintesi renderizzata) |\r\n",
  ],
  [
    '- 54 effetti (44 eventi con varianti: `rankReveal` ×2, `podiumReveal` ×3,\r\n  `bonusEntrance` ×5, `cacciaPasso` ×2, `cacciaTesoro` ×3)',
    '- 57 effetti (47 eventi con varianti: `rankReveal` ×2, `podiumReveal` ×3,\r\n  `bonusEntrance` ×5, `cacciaPasso` ×2, `cacciaTesoro` ×3)',
  ],
  ['- **74 file** previsti, tutti in casa.', '- **77 file** previsti, tutti in casa.'],
]);

edit('apps/frontend/public/assets/audio/FONTI.txt', [
  [
    'interface/tick.m4a | Tick di classifica',
    'interface/slotSpin.m4a | Rullo da slot — tick | PubGame | https://github.com/psiep8/pub_game_FE | Nostra (sintesi renderizzata)\r\n' +
      'interface/slotStop.m4a | Rullo da slot — stop | PubGame | https://github.com/psiep8/pub_game_FE | Nostra (sintesi renderizzata)\r\n' +
      'interface/slotWin.m4a | Rullo da slot — scelta | PubGame | https://github.com/psiep8/pub_game_FE | Nostra (sintesi renderizzata)\r\n' +
      'interface/tick.m4a | Tick di classifica',
  ],
]);

edit('scripts/audio/process-audio.mjs', [
  [
    'if (effects.length !== 54) fail(`Il manifesto elenca ${effects.length} effetti, attesi 54.`);',
    'if (effects.length !== 57) fail(`Il manifesto elenca ${effects.length} effetti, attesi 57.`);',
  ],
]);
