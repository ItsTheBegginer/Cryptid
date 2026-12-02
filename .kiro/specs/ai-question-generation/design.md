# Design: AI question generation
- `src/ai/mcq.ts` (pure): extractJson, parseQuestions, shuffleChoices, toCard, isMcqCard.
- `src/ai/provider.ts` (I/O, injectable fetch): Ollama via JSON-schema `format` (default `llama3.2:3b`), or any OpenAI-compatible endpoint. Retry, dedupe, error messages.
- `Card` gains optional `choices`, `correctIndex`, `explanation`; `answer` always equals the correct choice, so flip-card UI, export and old saves still work.
- UI: `components/AiGeneratePanel.tsx` (in the deck editor) and `components/McqChoices.tsx` (in the study screen). The wrong/right outcome is reported at pick time so the Stalker reacts instantly, and not counted again on Continue.
- Tests: parser never throws; invariants hold; shuffle preserves the correct answer; MCQ export/import round-trips; incoherent imports rejected; mocked-model retry and error paths.
