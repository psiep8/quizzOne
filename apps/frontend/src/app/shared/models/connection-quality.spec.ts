import { describe, expect, it } from 'vitest';
import { latencyTone } from './connection-quality';

describe('latencyTone — soglie condivise', () => {
  it('verde sotto 150 ms, giallo sotto 400, rosso da 400 in su', () => {
    expect(latencyTone(0)).toBe('ok');
    expect(latencyTone(149)).toBe('ok');
    expect(latencyTone(150)).toBe('warn');
    expect(latencyTone(399)).toBe('warn');
    expect(latencyTone(400)).toBe('bad');
    expect(latencyTone(2_000)).toBe('bad');
    expect(latencyTone(null)).toBeNull();
    expect(latencyTone(undefined)).toBeNull();
    expect(latencyTone(Number.NaN)).toBeNull();
  });
});
