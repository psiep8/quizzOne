import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizzaArchitettura, rilevaPiattaforma } from '../public/piattaforma.js';

test('normalizza le architetture riportate dai client hints', () => {
  assert.equal(normalizzaArchitettura('x86', '64'), 'x64');
  assert.equal(normalizzaArchitettura('arm', '64'), 'arm64');
  assert.equal(normalizzaArchitettura('x86', '32'), 'x86');
  assert.equal(normalizzaArchitettura('unknown', '64'), null);
});

test('rileva Windows x64 e Windows ARM64 dal processore, non dalla sola piattaforma', async () => {
  for (const [architecture, arch] of [['x86', 'x64'], ['arm', 'arm64']]) {
    const target = await rilevaPiattaforma({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      userAgentData: {
        platform: 'Windows',
        getHighEntropyValues: async () => ({ architecture, bitness: '64' }),
      },
    });
    assert.deepEqual(target, { os: 'windows', arch });
  }
});

test('non presume x64 per Windows quando il browser non espone l’architettura', async () => {
  const target = await rilevaPiattaforma({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    platform: 'Win32',
  });
  assert.deepEqual(target, { os: 'windows', arch: null });
});

test('macOS usa l’artefatto universal e i telefoni non ricevono un launcher desktop', async () => {
  assert.deepEqual(await rilevaPiattaforma({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)',
    platform: 'MacIntel',
  }), { os: 'macos', arch: 'universal' });
  assert.deepEqual(await rilevaPiattaforma({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
    platform: 'iPhone',
  }), { os: 'mobile', arch: null });
});
