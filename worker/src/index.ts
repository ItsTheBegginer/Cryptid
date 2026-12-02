/**
 * Cryptid Study Quest: free demo AI.
 *
 * A Cloudflare Worker that turns { topic | notes, count, difficulty, avoid } into multiple-choice questions
 * using an open-source model on Workers AI. It is deliberately NOT a general proxy: the prompt is fixed
 * server-side, every input is capped, and callers are rate limited, so nobody can use this URL as a free chatbot.
 *
 *   POST /generate  ->  200 { content: string, model: string }   (the app parses and validates `content`)
 *                       4xx/5xx { error: 'quota' | 'rate_limited' | 'busy' | 'bad_request' | ..., message }
 *   GET  /health    ->  200 { ok: true, models: string[] }
 */
import { LIMITS, SCHEMA, buildMessages, type Difficulty } from '../../src/ai/prompt';

interface Env {
  AI: { run(model: string, input: Record<string, unknown>): Promise<unknown> };
  /** Comma-separated origins allowed to call this Worker from a browser. "*" allows any. */
  ALLOWED_ORIGINS?: string;
  /** Comma-separated model ids, tried in order. Models get retired, so list a fallback. */
  MODELS?: string;
  /** "true" to use Workers AI JSON mode (only some models support it). */
  JSON_MODE?: string;
  /** Optional Cloudflare Rate Limiting binding. Without it a built-in per-isolate limiter is used. */
  RATE_LIMITER?: { limit(o: { key: string }): Promise<{ success: boolean }> };
}

const DEFAULT_MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-3.2-3b-instruct'];
const MAX_BODY_BYTES = 24_000;
const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

// Built-in fallback limiter: best effort, per isolate. The real backstop is the free daily Neuron allowance.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 6;
const hits = new Map<string, number[]>();
function allowedByMemory(ip: string, now: number): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) { hits.set(ip, recent); return false; }
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  return true;
}

function corsHeaders(req: Request, env: Env): Record<string, string> | null {
  const origin = req.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const base = { Vary: 'Origin', 'Cache-Control': 'no-store' };
  if (!origin) return base; // non-browser callers carry no Origin; they are still rate limited
  if (allowed.includes('*')) return { ...base, 'Access-Control-Allow-Origin': '*' };
  if (!allowed.includes(origin)) return null;
  return { ...base, 'Access-Control-Allow-Origin': origin };
}

const json = (body: unknown, status: number, headers: Record<string, string>): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });

const err = (status: number, error: string, message: string, headers: Record<string, string>): Response =>
  json({ error, message }, status, headers);

interface Parsed { topic?: string; notes?: string; count: number; difficulty: Difficulty; avoid: string[] }

function parseBody(raw: string): Parsed | string {
  let b: unknown;
  try { b = JSON.parse(raw); } catch { return 'Body must be valid JSON.'; }
  if (!b || typeof b !== 'object') return 'Body must be a JSON object.';
  const o = b as Record<string, unknown>;
  const str = (v: unknown, max: number, name: string): string | undefined | 'TOO_LONG' => {
    if (v === undefined || v === null) return undefined;
    if (typeof v !== 'string') throw new Error(`${name} must be a string.`);
    return v.length > max ? 'TOO_LONG' : v.trim();
  };
  try {
    const topic = str(o.topic, LIMITS.topic, 'topic');
    const notes = str(o.notes, LIMITS.notes, 'notes');
    if (topic === 'TOO_LONG') return `topic is longer than ${LIMITS.topic} characters.`;
    if (notes === 'TOO_LONG') return `notes are longer than ${LIMITS.notes} characters.`;
    if (!topic && !notes) return 'Provide a topic or notes.';
    const count = Math.min(LIMITS.maxCount, Math.max(1, Math.floor(Number(o.count ?? 5)) || 5));
    const difficulty = DIFFICULTIES.includes(o.difficulty as Difficulty) ? (o.difficulty as Difficulty) : 'medium';
    const avoid = Array.isArray(o.avoid)
      ? o.avoid.filter((x): x is string => typeof x === 'string').slice(-LIMITS.avoidItems).map((x) => x.slice(0, LIMITS.avoidChars))
      : [];
    return { topic, notes, count, difficulty, avoid };
  } catch (e) { return (e as Error).message; }
}

/** Workers AI returns { response: string | object } for most models, or OpenAI-style choices for newer ones. */
function extractContent(result: unknown): string {
  const r = result as { response?: unknown; choices?: Array<{ message?: { content?: unknown } }> } | null;
  const v = r?.response ?? r?.choices?.[0]?.message?.content;
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') return JSON.stringify(v);
  return '';
}

const isQuota = (e: unknown): boolean => /3036|daily free allocation|used up your daily/i.test(String((e as Error)?.message ?? e));
const isBusy = (e: unknown): boolean => /3040|capacity|too many requests|busy/i.test(String((e as Error)?.message ?? e));

async function handle(req: Request, env: Env): Promise<Response> {
  const cors = corsHeaders(req, env);
  if (!cors) return json({ error: 'origin', message: 'This origin is not allowed.' }, 403, { 'Cache-Control': 'no-store' });
  const url = new URL(req.url);
  const models = (env.MODELS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const chain = models.length ? models : DEFAULT_MODELS;

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } });
  }
  if (url.pathname === '/health' && req.method === 'GET') return json({ ok: true, models: chain }, 200, cors);
  if (url.pathname !== '/generate') return err(404, 'not_found', 'Unknown route.', cors);
  if (req.method !== 'POST') return err(405, 'method_not_allowed', 'Use POST.', cors);

  const length = Number(req.headers.get('Content-Length') ?? 0);
  if (length > MAX_BODY_BYTES) return err(413, 'bad_request', 'Request body is too large.', cors);

  const ip = req.headers.get('CF-Connecting-IP') ?? req.headers.get('X-Forwarded-For') ?? 'unknown';
  const ok = env.RATE_LIMITER ? (await env.RATE_LIMITER.limit({ key: ip })).success : allowedByMemory(ip, Date.now());
  if (!ok) return err(429, 'rate_limited', 'Too many requests. Wait a minute and try again.', { ...cors, 'Retry-After': '60' });

  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return err(413, 'bad_request', 'Request body is too large.', cors);
  const parsed = parseBody(text);
  if (typeof parsed === 'string') return err(400, 'bad_request', parsed, cors);

  const { system, user } = buildMessages(parsed, parsed.count, Math.floor(Math.random() * 1e6));
  const input: Record<string, unknown> = {
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    max_tokens: 400 + parsed.count * 220,
    temperature: 0.8,
    ...(env.JSON_MODE === 'true' ? { response_format: { type: 'json_schema', json_schema: SCHEMA } } : {}),
  };

  let sawBusy = false;
  for (const model of chain) {
    try {
      const content = extractContent(await env.AI.run(model, input));
      if (content.trim()) return json({ content, model }, 200, cors);
    } catch (e) {
      // The free daily Neuron allowance is shared by every model: retrying another model cannot help.
      if (isQuota(e)) return err(429, 'quota', 'The free daily AI allowance is used up. It resets at 00:00 UTC.', cors);
      if (isBusy(e)) sawBusy = true;
      // Anything else (retired model, unsupported option, bad output): fall through to the next model.
    }
  }
  return sawBusy
    ? err(503, 'busy', 'The AI is busy right now. Try again in a moment.', { ...cors, 'Retry-After': '10' })
    : err(502, 'upstream', 'The AI could not produce questions right now.', cors);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    try { return await handle(req, env); }
    catch { return json({ error: 'server', message: 'Unexpected error.' }, 500, { 'Cache-Control': 'no-store' }); }
  },
};
