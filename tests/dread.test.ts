import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { DREAD_MAX, INITIAL_DREAD, isDreadFull, nextDread } from '../src/engine';

const answers = fc.array(fc.boolean(), { maxLength: 200 });

describe('dread (session meter for the Stalker)', () => {
  it('starts at zero: pure darkness', () => {
    expect(INITIAL_DREAD).toBe(0);
  });

  it('always stays within 0..DREAD_MAX for any sequence of answers', () => {
    fc.assert(fc.property(answers, (seq) => {
      const d = seq.reduce(nextDread, INITIAL_DREAD);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(DREAD_MAX);
    }));
  });

  it('a wrong answer never lowers dread and a correct answer never raises it', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: DREAD_MAX }), (d) => {
      expect(nextDread(d, false)).toBeGreaterThanOrEqual(d);
      expect(nextDread(d, true)).toBeLessThanOrEqual(d);
    }));
  });

  it('an unbroken run of wrong answers fills the meter, and fast enough to feel it', () => {
    let d = INITIAL_DREAD, steps = 0;
    while (!isDreadFull(d)) { d = nextDread(d, false); steps++; expect(steps).toBeLessThan(15); }
    expect(d).toBe(DREAD_MAX);
  });

  it('the first wrong answer is already noticeable but nowhere near a jumpscare', () => {
    const d = nextDread(INITIAL_DREAD, false);
    expect(d).toBeGreaterThan(0);
    expect(isDreadFull(d)).toBe(false);
  });

  it('answering well keeps the meter empty', () => {
    fc.assert(fc.property(fc.nat(100), (n) => {
      const d = Array.from({ length: n }, () => true).reduce(nextDread, INITIAL_DREAD);
      expect(d).toBe(0);
    }));
  });
});
