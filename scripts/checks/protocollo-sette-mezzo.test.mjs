import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B4 — il canale del Sette e Mezzo parla la stessa lingua su TV, telefono e
 * server.
 *
 * <p>La rinomina dei canali è meccanica ma non innocua: un nome sbagliato in
 * `WebSocketConfig` fa scartare i frame, e la mano resta muta senza un errore
 * visibile. Questo controllo legge i quattro punti che devono concordare —
 * enum del frontend, whitelist del server, endpoint del checkpoint, produttore
 * e consumatore — e fallisce se uno diverge.</p>
 */

const ROOT = resolve(import.meta.dirname, '../..');
const read = (path) => readFileSync(resolve(ROOT, path), 'utf8');

test('B4: i canali sono SETTE_MEZZO_STATE e SETTE_MEZZO_ACTION ovunque', () => {
  const wsAction = read('apps/frontend/src/app/shared/enums/ws-action.ts');
  assert.match(wsAction, /SETTE_MEZZO_STATE: 'SETTE_MEZZO_STATE'/);
  assert.match(wsAction, /SETTE_MEZZO_ACTION: 'SETTE_MEZZO_ACTION'/);

  const config = read('apps/backend/src/main/java/com/pub_game_be/config/WebSocketConfig.java');
  assert.match(config, /"SETTE_MEZZO_ACTION"/, 'il server deve accettare l’azione del telefono');
  assert.match(config, /"SETTE_MEZZO_STATE"/, 'il server deve inoltrare lo stato della TV');
});

test('B4: il checkpoint ha un nome solo, dal blob all’endpoint', () => {
  const state = read('apps/backend/src/main/java/com/pub_game_be/reliability/GameStateService.java');
  assert.match(state, /SETTE_MEZZO_BLOB = "sette-mezzo-hand"/);
  assert.match(state, /out\.put\("setteMezzoState"/);

  const controller = read('apps/backend/src/main/java/com/pub_game_be/reliability/ReliabilityController.java');
  assert.match(controller, /@PostMapping\("\/sette-mezzo-state"\)/);
  assert.match(controller, /snapshot\.put\("setteMezzoState"/);

  const service = read('apps/frontend/src/app/core/services/reliability.service.ts');
  assert.match(service, /saveSetteMezzoState/);
  assert.match(service, /\/sette-mezzo-state/);
});

test('B4: chi produce e chi consuma la mano usano gli stessi nomi', () => {
  const bonus = read('apps/frontend/src/app/features/bonus/sette-e-mezzo/sette-e-mezzo-bonus.component.ts');
  assert.match(bonus, /action: 'SETTE_MEZZO_STATE'/);
  assert.match(bonus, /status\?\.action !== 'SETTE_MEZZO_ACTION'/);

  const remote = read('apps/frontend/src/app/features/remote/remote.component.ts');
  assert.match(remote, /SETTE_MEZZO_STATE/);
  assert.match(remote, /applySetteMezzoState/);

  const tv = read('apps/frontend/src/app/features/tv/game.component.ts');
  assert.match(tv, /snapshot\.setteMezzoState/);
});
