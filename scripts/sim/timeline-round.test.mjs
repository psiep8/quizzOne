import assert from 'node:assert/strict';
import test from 'node:test';
import { timelineRoundData, waitForTimelineRound } from './timeline-round.mjs';

test('legge roundId e numero di carte dal payload', () => {
  const data = timelineRoundData({
    status: 200,
    round: { type: 'TIMELINE' },
    payload: {
      roundId: 'tl-1',
      items: [{ id: 1 }, { id: 2 }, { id: 3 }],
    },
  });
  assert.equal(data.roundId, 'tl-1');
  assert.equal(data.count, 3);
  assert.equal(data.type, 'TIMELINE');
});

test('aspetta che la TV apra il round prima di leggerlo', async () => {
  const reads = [
    { status: 404, payload: null },
    { status: 404, payload: null },
    { status: 200, payload: { roundId: 'tl-2', count: 8 } },
  ];
  let calls = 0;
  let sleeps = 0;
  const found = await waitForTimelineRound(
    async () => reads[Math.min(calls++, reads.length - 1)],
    { attempts: 4, intervalMs: 10, sleep: async () => { sleeps += 1; } },
  );

  assert.equal(calls, 3);
  assert.equal(sleeps, 2);
  assert.equal(found.roundId, 'tl-2');
  assert.equal(found.count, 8);
});

test('dopo le attese restituisce vuoto senza lanciare', async () => {
  let calls = 0;
  const found = await waitForTimelineRound(
    async () => { calls += 1; return { status: 404, payload: null }; },
    { attempts: 2, intervalMs: 1, sleep: async () => {} },
  );

  assert.equal(calls, 3);
  assert.equal(found.roundId, '');
  assert.equal(found.count, 0);
});
