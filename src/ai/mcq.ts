import { BOX_START, type Card, type Day } from '../engine';

export interface GeneratedQuestion {
  prompt: string;
  choices: string[]; // always exactly 4
  correctIndex: number;
  explanation: string;
}

const clean = (v: unknown): string => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');
export const normalize = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Models love to wrap JSON in prose or ```fences```. Be forgiving, never throw. */
export function extractJson(raw: string): unknown {
  const text = raw.replace(/```(?:json)?/gi, '').trim();
  try { return JSON.parse(text); } catch { /* fall through */ }
  const open = text.search(/[[{]/);
  const close = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (open === -1 || close <= open) return null;
  try { return JSON.parse(text.slice(open, close + 1)); } catch { return null; }
}

/** Keeps only questions that are structurally sound; silently drops the rest. */
export function parseQuestions(raw: string): GeneratedQuestion[] {
  const data = extractJson(raw) as { questions?: unknown } | unknown[] | null;
  const list = Array.isArray(data) ? data : data && typeof data === 'object' ? (data as { questions?: unknown }).questions : null;
  if (!Array.isArray(list)) return [];
  const out: GeneratedQuestion[] = [];
  const seen = new Set<string>();
  for (const item of list as Array<Record<string, unknown>>) {
    if (!item || typeof item !== 'object') continue;
    const prompt = clean(item.question ?? item.prompt);
    const choices = Array.isArray(item.choices) ? item.choices.map(clean) : [];
    const correctIndex = Number(item.answerIndex ?? item.correctIndex);
    const unique = new Set(choices.map(normalize)).size === choices.length;
    if (!prompt || choices.length !== 4 || choices.some((c) => !c) || !unique) continue;
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) continue;
    const key = normalize(prompt);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ prompt, choices, correctIndex, explanation: clean(item.explanation) });
  }
  return out;
}

/** Small models put the right answer first far too often. Shuffle, tracking the answer. */
export function shuffleChoices(q: GeneratedQuestion, rand: () => number = Math.random): GeneratedQuestion {
  const order = [0, 1, 2, 3];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return { ...q, choices: order.map((i) => q.choices[i]!), correctIndex: order.indexOf(q.correctIndex) };
}

export function toCard(q: GeneratedQuestion, deckId: string, id: string, today: Day): Card {
  return {
    id, deckId, prompt: q.prompt, answer: q.choices[q.correctIndex]!,
    choices: q.choices, correctIndex: q.correctIndex, explanation: q.explanation,
    box: BOX_START, dueDay: today, reviews: 0, lapses: 0, lastReviewedDay: null,
  };
}

/** Type guard: true for AI-generated multiple-choice cards that are safe to render as choices. */
export const isMcqCard = (c: Card): c is Card & { choices: string[]; correctIndex: number } =>
  Array.isArray(c.choices) && c.choices.length === 4 && typeof c.correctIndex === 'number' &&
  Number.isInteger(c.correctIndex) && c.correctIndex >= 0 && c.correctIndex <= 3;
