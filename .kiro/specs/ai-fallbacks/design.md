# Design: fallbacks
- `src/ai/samplePacks.ts`: 4 hand-written packs (12 questions each, correct answer evenly spread, reshuffled on load) + `packToCards` with duplicate skipping. `src/ui/demoDeck.ts` reuses the Cell Biology pack for first run.
- `src/ai/prompt.ts`: pure prompt/limits/schema, shared by the app and the Worker so there is one source of truth.
- `src/ai/provider.ts`: `kind: 'hosted' | 'ollama' | 'openai'`; `AiError.code` (`unreachable | quota | rate_limited | busy | not_installed | bad_output | server`).
- `worker/src/index.ts`: Cloudflare Worker. CORS allowlist, body and field caps, per-IP limit (Rate Limiting binding when configured, built-in limiter otherwise), model chain with fallback, quota mapping. No stack traces leak.
- UI: `SamplePacks` (home + editor), `AiGeneratePanel` shows the error plus "sample decks below work without one".
- Verified end to end: the real Worker code behind a local HTTP server (only the model faked) driven by Chromium as a brand-new visitor, including real CORS preflight, rate limiting, quota, Worker-down and a full zero-AI session.
