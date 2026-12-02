# Requirements: AI that always has a fallback (hosted demo + sample decks)
## Why
Judges and visitors will not have Ollama or an API key. The app must be fully playable for them, and live AI must degrade gracefully.

## Acceptance criteria (EARS)
1. WHEN a visitor opens the app for the first time, THE SYSTEM SHALL provide a playable multiple-choice demo deck with no setup.
2. THE SYSTEM SHALL offer at least 4 bundled sample decks of at least 10 questions each, addable as a new deck or into an existing deck, with no AI and no network.
3. WHEN a sample pack is added to a deck that already contains some of its questions, THE SYSTEM SHALL skip the duplicates.
4. WHERE a hosted Worker URL is configured at build time, THE SYSTEM SHALL default to it; otherwise it SHALL default to local Ollama and hide the hosted option.
5. THE WORKER SHALL expose only POST /generate and GET /health, build the prompt server-side, ignore caller-supplied models or prompts, and cap every input.
6. THE WORKER SHALL rate limit each visitor and SHALL only accept browser requests from allowed origins.
7. WHEN a model is retired or fails, THE WORKER SHALL try the next configured model.
8. WHEN the free daily allowance is used up, THE WORKER SHALL answer 429 "quota" without trying other models, and THE APP SHALL say when it resets and point to the sample decks.
9. WHEN the Worker is unreachable, rate limited or busy, THE APP SHALL show a plain-language message and point to the sample decks, never a raw error.
10. THE APP SHALL spend at most 2 hosted calls per Generate press.
