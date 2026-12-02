import { describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { BOX_START, addCard, createDeck, emptyState, exportDeck, importDeck } from '../src/engine';
import { generateQuestions, isMcqCard, parseQuestions, shuffleChoices, toCard, type AiConfig, type GeneratedQuestion } from '../src/ai';

const q = (n: number, correct = 0): Record<string, unknown> => ({
  question: `Question ${n}?`, choices: [`a${n}`, `b${n}`, `c${n}`, `d${n}`], answerIndex: correct, explanation: 'because',
});

const qArb: fc.Arbitrary<GeneratedQuestion> = fc.record({
  prompt: fc.string({ minLength: 1 }),
  choices: fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 4, maxLength: 4 }),
  correctIndex: fc.integer({ min: 0, max: 3 }),
  explanation: fc.string(),
});

describe('parseQuestions', () => {
  it('never throws on arbitrary text', () => {
    fc.assert(fc.property(fc.string(), (s) => { expect(() => parseQuestions(s)).not.toThrow(); }));
  });

  it('accepts fenced JSON wrapped in chatter', () => {
    const raw = 'Sure! Here you go:\n```json\n' + JSON.stringify({ questions: [q(1), q(2, 3)] }) + '\n```\nEnjoy.';
    expect(parseQuestions(raw)).toHaveLength(2);
  });

  it('drops malformed items but keeps good ones', () => {
    const bad = [
      { question: 'x', choices: ['a', 'b', 'c'], answerIndex: 0 },
      { question: 'x', choices: ['a', 'a', 'b', 'c'], answerIndex: 0 },
      { question: 'x', choices: ['a', 'b', 'c', 'd'], answerIndex: 4 },
      { question: '', choices: ['a', 'b', 'c', 'd'], answerIndex: 0 },
    ];
    expect(parseQuestions(JSON.stringify({ questions: [...bad, q(9)] }))).toHaveLength(1);
  });

  it('every returned question satisfies the invariants', () => {
    fc.assert(fc.property(fc.array(qArb, { maxLength: 8 }), (list) => {
      const raw = JSON.stringify({ questions: list.map((x) => ({ question: x.prompt, choices: x.choices, answerIndex: x.correctIndex })) });
      for (const out of parseQuestions(raw)) {
        expect(out.choices).toHaveLength(4);
        expect(out.correctIndex).toBeGreaterThanOrEqual(0);
        expect(out.correctIndex).toBeLessThanOrEqual(3);
      }
    }));
  });
});

describe('shuffleChoices', () => {
  it('keeps the correct answer text and the same set of choices', () => {
    fc.assert(fc.property(qArb, fc.integer(), (x, seed) => {
      let s = seed;
      const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      const out = shuffleChoices(x, rand);
      expect(out.choices[out.correctIndex]).toBe(x.choices[x.correctIndex]);
      expect([...out.choices].sort()).toEqual([...x.choices].sort());
    }));
  });
});

describe('MCQ cards in the deck engine', () => {
  it('toCard keeps answer equal to the correct choice and starts in the first box', () => {
    fc.assert(fc.property(qArb, (x) => {
      const card = toCard(x, 'd1', 'id', 5);
      expect(card.answer).toBe(card.choices![card.correctIndex!]);
      expect(card.box).toBe(BOX_START);
      expect(isMcqCard(card)).toBe(true);
    }));
  });

  it('export then import preserves multiple-choice cards exactly', () => {
    fc.assert(fc.property(qArb, (x) => {
      const card = toCard(x, 'd1', 'c1', 3);
      const added = addCard({ ...emptyState(), decks: [createDeck('d1', 'D')] }, card);
      if (!added.ok) throw new Error('add failed');
      const exported = exportDeck(added.value, 'd1');
      if (!exported.ok) throw new Error('export failed');
      const imported = importDeck(emptyState(), exported.value);
      expect(imported.ok).toBe(true);
      if (imported.ok) expect(imported.value.cards).toEqual([card]);
    }));
  });

  it('import rejects an incoherent multiple-choice card instead of crashing the study screen later', () => {
    const base = toCard({ prompt: 'p', choices: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: '' }, 'd1', 'c1', 1);
    const mk = (patch: Record<string, unknown>) => JSON.stringify({ deck: { id: 'd1', name: 'D', examDay: null }, cards: [{ ...base, ...patch }] });
    expect(importDeck(emptyState(), mk({})).ok).toBe(true);
    expect(importDeck(emptyState(), mk({ correctIndex: 7 })).ok).toBe(false);
    expect(importDeck(emptyState(), mk({ choices: ['a', 'b'] })).ok).toBe(false);
    expect(importDeck(emptyState(), mk({ answer: 'not a choice' })).ok).toBe(false);
  });

  it('plain flip cards are still not treated as multiple choice', () => {
    const flip = { id: 'x', deckId: 'd', prompt: 'p', answer: 'a', box: 1 as const, dueDay: 0, reviews: 0, lapses: 0, lastReviewedDay: null };
    expect(isMcqCard(flip)).toBe(false);
  });
});

describe('generateQuestions (mocked model)', () => {
  const cfg: AiConfig = { kind: 'ollama', baseUrl: 'http://x', model: 'm' };
  const reply = (qs: unknown[]) => new Response(JSON.stringify({ message: { content: JSON.stringify({ questions: qs }) } }), { status: 200 });

  it('retries until it has enough, skipping repeats of existing questions', async () => {
    const f = vi.fn().mockResolvedValueOnce(reply([q(1), q(2)])).mockResolvedValueOnce(reply([q(2), q(3)]));
    const out = await generateQuestions({ topic: 't', count: 2, difficulty: 'easy', config: cfg, fetchImpl: f as unknown as typeof fetch, avoid: ['Question 1?'] });
    expect(out.map((x) => x.prompt).sort()).toEqual(['Question 2?', 'Question 3?']);
  });

  it('explains how to fix an unreachable server', async () => {
    const f = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(generateQuestions({ topic: 't', count: 2, difficulty: 'easy', config: cfg, fetchImpl: f as unknown as typeof fetch })).rejects.toThrow(/ollama serve/);
  });
});
