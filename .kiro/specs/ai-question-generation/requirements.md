# Requirements: AI question generation (open-source models)
## Acceptance criteria (EARS)
1. WHEN the user enters a topic or notes and presses Generate, THE SYSTEM SHALL ask an open-source model for N questions.
2. EACH question SHALL have exactly 4 distinct choices, one correct, and a one-sentence explanation.
3. WHEN notes are given, questions SHALL be based only on them.
4. THE SYSTEM SHALL send existing deck prompts to the model and discard repeats, so every request yields new questions.
5. THE SYSTEM SHALL shuffle choices client-side so the correct position is uniform.
6. IF the model returns malformed items, THEN THE SYSTEM SHALL drop them and retry up to 3 times.
7. IF the server is unreachable or the model is missing, THEN THE SYSTEM SHALL show an actionable message.
8. THE USER SHALL preview results and choose which to add.
9. Multiple-choice cards SHALL survive export and import, and import SHALL reject incoherent ones.
10. WHEN a card has choices, THE STUDY SCREEN SHALL show 4 options (keys 1-4), reveal right/wrong instantly, and continue with Enter.
