import { normalize, parseQuestions, shuffleChoices, type GeneratedQuestion } from './mcq';
import { LIMITS, SCHEMA, buildMessages, type Difficulty, type PromptInput } from './prompt';

/**
 * Open-source models only, your choice of host:
 *  - 'hosted' : the project's free shared demo (a Cloudflare Worker). Needs no install and no key.
 *  - 'ollama' : a local Ollama server. Models: llama3.2, qwen2.5, mistral, gemma, ...
 *  - 'openai' : any OpenAI-compatible endpoint serving open models (LM Studio, vLLM, Groq, OpenRouter, ...).
 */
export interface AiConfig { kind: 'hosted' | 'ollama' | 'openai'; baseUrl: string; model: string; apiKey?: string }

export const DEFAULT_OLLAMA: AiConfig = { kind: 'ollama', baseUrl: 'http://localhost:11434', model: 'llama3.2:3b' };
const CONFIG_KEY = 'cryptid-ai-config';

/** Set VITE_HOSTED_AI_URL at build time to enable the free hosted demo. Empty means "not configured". */
export const hostedUrl = (): string => {
  try { return String(import.meta.env.VITE_HOSTED_AI_URL ?? '').trim().replace(/\/+$/, ''); } catch { return ''; }
};

export const defaultAiConfig = (): AiConfig => {
  const url = hostedUrl();
  return url ? { kind: 'hosted', baseUrl: url, model: '' } : DEFAULT_OLLAMA;
};

export const loadAiConfig = (): AiConfig => {
  const base = defaultAiConfig();
  try {
    const saved = { ...base, ...JSON.parse(localStorage.getItem(CONFIG_KEY) ?? '{}') } as AiConfig;
    // A saved 'hosted' choice is meaningless if this build has no hosted URL; the hosted URL is never user-editable.
    if (saved.kind === 'hosted') return hostedUrl() ? { ...saved, baseUrl: hostedUrl() } : DEFAULT_OLLAMA;
    return saved;
  } catch { return base; }
};
export const saveAiConfig = (c: AiConfig): void => { try { localStorage.setItem(CONFIG_KEY, JSON.stringify(c)); } catch { /* private mode */ } };

export type AiErrorCode = 'unreachable' | 'quota' | 'rate_limited' | 'busy' | 'not_installed' | 'bad_output' | 'server';
export class AiError extends Error {
  readonly code: AiErrorCode;
  constructor(message: string, code: AiErrorCode = 'server') { super(message); this.code = code; }
}

export interface GenerateOptions {
  topic?: string;
  notes?: string;
  count: number;
  difficulty: Difficulty;
  /** Prompts already in the deck, so every request yields fresh questions. */
  avoid?: string[];
  config?: AiConfig;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  rand?: () => number;
}

const HOSTED_MESSAGES: Record<string, [string, AiErrorCode]> = {
  quota: ['The free demo AI has reached its daily limit (it resets at 00:00 UTC).', 'quota'],
  rate_limited: ['Too many requests from your connection. Wait a minute and try again.', 'rate_limited'],
  busy: ['The demo AI is busy right now. Try again in a moment.', 'busy'],
};

async function callHosted(cfg: AiConfig, o: GenerateOptions, need: number, signal: AbortSignal | undefined, f: typeof fetch): Promise<string> {
  let res: Response;
  try {
    res = await f(`${cfg.baseUrl.replace(/\/+$/, '')}/generate`, {
      method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: o.topic?.trim().slice(0, LIMITS.topic), notes: o.notes?.trim().slice(0, LIMITS.notes),
        count: need, difficulty: o.difficulty,
        avoid: (o.avoid ?? []).slice(-LIMITS.avoidItems).map((s) => s.slice(0, LIMITS.avoidChars)),
      }),
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new AiError('The free demo AI could not be reached right now.', 'unreachable');
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
    const known = body?.error ? HOSTED_MESSAGES[body.error] : undefined;
    if (known) throw new AiError(known[0], known[1]);
    throw new AiError(body?.message ?? `The demo AI answered ${res.status}.`, 'server');
  }
  const json = (await res.json().catch(() => null)) as { content?: unknown } | null;
  return typeof json?.content === 'string' ? json.content : '';
}

async function callLocal(cfg: AiConfig, input: PromptInput, need: number, seed: number, signal: AbortSignal | undefined, f: typeof fetch): Promise<string> {
  const { system, user } = buildMessages(input, need, seed);
  const base = cfg.baseUrl.replace(/\/+$/, '');
  const messages = [{ role: 'system', content: system }, { role: 'user', content: user }];
  const isOllama = cfg.kind === 'ollama';
  const url = isOllama ? `${base}/api/chat` : `${base}/chat/completions`;
  const body = isOllama
    ? { model: cfg.model, messages, stream: false, format: SCHEMA, options: { temperature: 0.8, seed } }
    : { model: cfg.model, messages, temperature: 0.8, response_format: { type: 'json_object' } };
  let res: Response;
  try {
    res = await f(url, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}) },
      body: JSON.stringify(body),
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new AiError(isOllama
      ? `Could not reach Ollama at ${base}. Start it with "ollama serve" and pull a model: "ollama pull ${cfg.model}".`
      : `Could not reach ${base}. Check the URL, your connection and CORS settings.`, 'unreachable');
  }
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 200);
    throw res.status === 404 && isOllama
      ? new AiError(`Model "${cfg.model}" is not installed. Run: ollama pull ${cfg.model}`, 'not_installed')
      : new AiError(`The model server answered ${res.status}. ${detail}`, 'server');
  }
  const json = (await res.json()) as { message?: { content?: string }; choices?: Array<{ message?: { content?: string } }> };
  return (isOllama ? json.message?.content : json.choices?.[0]?.message?.content) ?? '';
}

/** Fresh multiple-choice questions on every call. Retries to reach `count` (fewer times on the shared hosted model). */
export async function generateQuestions(o: GenerateOptions): Promise<GeneratedQuestion[]> {
  const cfg = o.config ?? loadAiConfig();
  const f = o.fetchImpl ?? fetch.bind(globalThis);
  const rand = o.rand ?? Math.random;
  const known = new Set((o.avoid ?? []).map(normalize));
  const got: GeneratedQuestion[] = [];
  const hosted = cfg.kind === 'hosted';
  const maxAttempts = hosted ? 2 : 3; // every hosted attempt spends the shared free quota
  for (let attempt = 0; attempt < maxAttempts && got.length < o.count; attempt++) {
    const need = o.count - got.length;
    const avoid = [...(o.avoid ?? []), ...got.map((g) => g.prompt)];
    const raw = hosted
      ? await callHosted(cfg, { ...o, avoid }, need, o.signal, f)
      : await callLocal(cfg, { ...o, avoid }, need, Math.floor(rand() * 1e6), o.signal, f);
    for (const q of parseQuestions(raw)) {
      const key = normalize(q.prompt);
      if (known.has(key) || got.length >= o.count) continue;
      known.add(key);
      got.push(shuffleChoices(q, rand));
    }
  }
  if (!got.length) throw new AiError('The model did not return usable questions. Try a simpler topic or try again.', 'bad_output');
  return got;
}
