#!/usr/bin/env node
// Genera apps/backend/src/main/resources/game-timings.json dai tempi del gioco.
// Uso: npm run tempi:genera
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAME_DEADLINES, ROUND_TOLERANCE_SECONDS } from '../../apps/frontend/src/app/shared/models/game-timings.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const target = join(root, 'apps/backend/src/main/resources/game-timings.json');
const payload = {
  source: 'apps/frontend/src/app/shared/models/game-timings.ts',
  toleranceSeconds: ROUND_TOLERANCE_SECONDS,
  rounds: GAME_DEADLINES,
};

writeFileSync(target, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
console.log(`Scritto ${target}`);
