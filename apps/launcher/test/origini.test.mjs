import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizzaOrigine, originiConsentite } from '../src/origini.mjs';

test('le origini sono esatte: niente wildcard, niente schemi strani', () => {
  assert.equal(normalizzaOrigine('https://abc.play.quizzone.it/'), 'https://abc.play.quizzone.it');
  assert.equal(normalizzaOrigine('https://*.play.quizzone.it'), null);
  assert.equal(normalizzaOrigine('file:///tmp'), null);
  assert.equal(normalizzaOrigine('https://abc.play.quizzone.it/altro'), null);
  assert.equal(normalizzaOrigine('non un url'), null);
});

test('il server ammette loopback, tunnel e LAN, mai tutto', () => {
  const origini = originiConsentite({
    tunnel: 'https://abc.play.quizzone.it',
    porta: 8080,
    lan: ['192.168.1.20', '10.0.0.5'],
  });
  assert.deepEqual(origini.sort(), [
    'http://10.0.0.5:8080',
    'http://127.0.0.1:8080',
    'http://192.168.1.20:8080',
    'http://localhost:8080',
    'https://abc.play.quizzone.it',
  ]);
  assert.equal(origini.includes('*'), false);
  assert.equal(origini.every((o) => o.startsWith('http://') || o.startsWith('https://')), true);
});
