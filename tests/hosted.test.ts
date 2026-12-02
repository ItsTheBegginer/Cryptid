import { describe, expect, it } from 'vitest';
import { AiError, generateQuestions, type AiConfig } from '../src/ai';

const cfg: AiConfig = { kind: 'hosted', baseUrl: 'https://quest-ai.example.workers.dev', model: '' };
const q = (n: number) => ({ question: `Question ${n}?`, choices: [`a${n}`, `b${n}`, `c${n}`, `d${n}`], answerIndex: 0, explanation: 'because' });
const ok = (qs: unknown[]) => new Response(JSON.stringify({ content: JSON.stringify({ questions: qs }), model: 'm' }), { status: 200 });
const fail = (status: number, error: string) => new Response(JSON.stringify({ error, message: 'x' }), { status });
const asFetch = (fn: (url: string, init: RequestInit) => Promise<Response>) => fn as unknown as typeof fetch;
const base = { topic: 't', count: 2, difficulty: 'easy' as const, config: cfg };

describe('hosted provider (client side of the Worker)', () => {
  it('posts only the allowed fields to /generate and parses the content', async () => {
    let seen: { url: string; body: Record<string, unknown> } | null = null;
    const f = asFetch(async (url, init) => { seen = { url, body: JSON.parse(String(init.body)) }; return ok([q(1), q(2)]); });
    const out = await generateQuestions({ ...base, avoid: ['Old?'], fetchImpl: f });
    expect(out).toHaveLength(2);
    expect(seen!.url).toBe('https://quest-ai.example.workers.dev/generate');
    // Only whitelisted fields; `notes` is omitted (not sent) when the user gave none.
    expect(Object.keys(seen!.body).sort()).toEqual(['avoid', 'count', 'difficulty', 'topic']);
    expect(seen!.body.avoid).toEqual(['Old?']);
  });

  it('spends at most 2 calls of the shared quota when the model is short', async () => {
    let calls = 0;
    const f = asFetch(async () => { calls++; return ok([q(1)]); });
    const out = await generateQuestions({ ...base, count: 5, fetchImpl: f });
    expect(calls).toBe(2);
    expect(out).toHaveLength(1);
  });

  it('maps quota, rate limit and busy responses to typed errors the UI can explain', async () => {
    for (const [status, error, code] of [[429, 'quota', 'quota'], [429, 'rate_limited', 'rate_limited'], [503, 'busy', 'busy']] as const) {
      const err = await generateQuestions({ ...base, fetchImpl: asFetch(async () => fail(status, error)) }).catch((e) => e);
      expect(err instanceof AiError).toBe(true);
      expect((err as AiError).code).toBe(code);
    }
  });

  it('a quota message tells the user when it resets', async () => {
    const err = await generateQuestions({ ...base, fetchImpl: asFetch(async () => fail(429, 'quota')) }).catch((e) => e);
    expect((err as Error).message).toContain('00:00 UTC');
  });

  it('a network failure becomes an "unreachable" error without leaking internals', async () => {
    const err = await generateQuestions({ ...base, fetchImpl: asFetch(async () => { throw new TypeError('Failed to fetch'); }) }).catch((e) => e);
    expect((err as AiError).code).toBe('unreachable');
    expect((err as Error).message).not.toContain('Failed to fetch');
  });

  it('an empty or garbage model reply becomes a clear bad_output error', async () => {
    const err = await generateQuestions({ ...base, fetchImpl: asFetch(async () => new Response(JSON.stringify({ content: 'sorry, I cannot' }), { status: 200 })) }).catch((e) => e);
    expect((err as AiError).code).toBe('bad_output');
  });

  it('caps what it sends so the Worker never has to reject a normal request', async () => {
    let sent: Record<string, string> = {};
    const f = asFetch(async (_u, init) => { sent = JSON.parse(String(init.body)); return ok([q(1), q(2)]); });
    await generateQuestions({ ...base, topic: 'x'.repeat(900), notes: 'y'.repeat(9000), fetchImpl: f });
    expect(sent.topic!.length).toBeLessThanOrEqual(200);
    expect(sent.notes!.length).toBeLessThanOrEqual(6000);
  });
});
