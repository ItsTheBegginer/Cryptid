import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { SAMPLE_PACKS, isMcqCard, normalize, packToCards } from '../src/ai';
import { BOX_START } from '../src/engine';
import { demoDeck } from '../src/ui/demoDeck';

describe('sample packs (the no-AI guarantee)', () => {
  it('ships several packs with enough questions to play a real session', () => {
    expect(SAMPLE_PACKS.length).toBeGreaterThanOrEqual(4);
    for (const p of SAMPLE_PACKS) expect(p.questions.length).toBeGreaterThanOrEqual(10);
  });

  it('every question is well formed: 4 distinct non-empty choices, valid answer index, an explanation', () => {
    for (const p of SAMPLE_PACKS) {
      for (const x of p.questions) {
        expect(x.prompt.trim().length).toBeGreaterThan(0);
        expect(x.choices).toHaveLength(4);
        expect(x.choices.every((c) => c.trim().length > 0)).toBe(true);
        expect(new Set(x.choices.map(normalize)).size).toBe(4);
        expect(Number.isInteger(x.correctIndex) && x.correctIndex >= 0 && x.correctIndex <= 3).toBe(true);
        expect(x.explanation.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('prompts are unique within a pack and pack ids and titles are unique', () => {
    for (const p of SAMPLE_PACKS) expect(new Set(p.questions.map((x) => normalize(x.prompt))).size).toBe(p.questions.length);
    expect(new Set(SAMPLE_PACKS.map((p) => p.id)).size).toBe(SAMPLE_PACKS.length);
    expect(new Set(SAMPLE_PACKS.map((p) => p.title)).size).toBe(SAMPLE_PACKS.length);
  });

  it('the correct answer is spread across all four positions in every pack', () => {
    for (const p of SAMPLE_PACKS) {
      const counts = [0, 0, 0, 0];
      for (const x of p.questions) counts[x.correctIndex]!++;
      for (const c of counts) expect(c).toBeGreaterThanOrEqual(2);
    }
  });

  it('packToCards yields valid multiple-choice cards whose answer matches the correct choice, for any shuffle', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: SAMPLE_PACKS.length - 1 }), fc.integer(), (pi, seed) => {
      let s = seed;
      const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      let n = 0;
      const pack = SAMPLE_PACKS[pi]!;
      const cards = packToCards(pack, 'd1', 7, () => `id-${n++}`, rand);
      expect(cards).toHaveLength(pack.questions.length);
      for (const c of cards) {
        expect(isMcqCard(c)).toBe(true);
        expect(c.answer).toBe(c.choices![c.correctIndex!]);
        expect(c.box).toBe(BOX_START);
        expect(c.dueDay).toBe(7);
      }
      expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    }));
  });

  it('adding the same pack twice never duplicates questions', () => {
    const pack = SAMPLE_PACKS[0]!;
    let n = 0;
    const first = packToCards(pack, 'd1', 0, () => `a-${n++}`);
    const have = new Set(first.map((c) => normalize(c.prompt)));
    expect(packToCards(pack, 'd1', 0, () => `b-${n++}`, Math.random, have)).toHaveLength(0);
  });

  it('the first-run demo deck is a playable multiple-choice deck', () => {
    const { deck, cards } = demoDeck(100);
    expect(deck.id).toBe('demo');
    expect(cards.length).toBeGreaterThanOrEqual(10);
    expect(cards.every((c) => isMcqCard(c) && c.deckId === 'demo' && c.dueDay === 100)).toBe(true);
  });
});
