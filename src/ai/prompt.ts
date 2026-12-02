/**
 * Pure prompt-building, shared by the browser app and the Cloudflare Worker (worker/src/index.ts).
 * No DOM, no I/O: keep it that way, because the Worker bundles this file directly.
 */
export type Difficulty = 'easy' | 'medium' | 'hard';

/** Hard caps, enforced by the Worker and respected by the client. */
export const LIMITS = { topic: 200, notes: 6000, avoidItems: 30, avoidChars: 300, maxCount: 10 } as const;

export interface PromptInput {
  topic?: string;
  notes?: string;
  difficulty: Difficulty;
  /** Existing prompts, so every request yields new questions. */
  avoid?: string[];
}

/** JSON schema for Ollama's `format` and Workers AI JSON mode. */
export const SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          choices: { type: 'array', items: { type: 'string' }, minItems: 4, maxItems: 4 },
          answerIndex: { type: 'integer', minimum: 0, maximum: 3 },
          explanation: { type: 'string' },
        },
        required: ['question', 'choices', 'answerIndex', 'explanation'],
      },
    },
  },
  required: ['questions'],
};

export function buildMessages(o: PromptInput, need: number, seed: number): { system: string; user: string } {
  const system = [
    'You write multiple-choice quiz questions for students.',
    'Reply with JSON only, matching: {"questions":[{"question":string,"choices":[4 strings],"answerIndex":0-3,"explanation":string}]}.',
    'Rules: exactly 4 choices; exactly one is correct; wrong choices must be plausible, not silly;',
    'never use "all of the above" or "none of the above"; keep each choice under 12 words;',
    'vary the position of the correct answer; the explanation is one sentence on why it is correct.',
  ].join(' ');
  const source = o.notes?.trim()
    ? `Base every question strictly on these notes:\n"""\n${o.notes.trim().slice(0, LIMITS.notes)}\n"""`
    : `Topic: ${o.topic?.trim().slice(0, LIMITS.topic) || 'general knowledge'}`;
  const avoid = (o.avoid ?? []).slice(-LIMITS.avoidItems);
  const user = [
    `Write ${need} new ${o.difficulty} questions.`, source,
    avoid.length ? `Do NOT repeat or rephrase any of these existing questions:\n- ${avoid.join('\n- ')}` : '',
    `Variation seed: ${seed}. Cover different sub-topics each time.`,
  ].filter(Boolean).join('\n\n');
  return { system, user };
}
