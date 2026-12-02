# QA fixes: reset, pack dedup, keyboard, responsive inputs, MCQ round-trip test

Five targeted fixes from the QA checklist. `handleReset` now also removes the onboarding-dismissed flag from localStorage so the welcome panel reappears on reload. `handleAddPackDeck` in `HomeScreen` builds a `skipPrompts` set from all existing cards before calling `packToCards`, closing the gap that let renaming a deck and re-adding the same pack produce duplicate-content cards. `McqChoices` gains an Escape branch and a proper `useEffect` dependency array. `JerseyDevilRenderer` and the deck-editor inputs drop their fixed pixel widths in favour of `min(400px, 100vw)` and `maxWidth + width:100%`. Two new tests cover the MCQ export/import round-trip and broken-JSON rejection. The coder reports all 104 tests passing, typecheck clean, `check:faces` clean, and build clean.

Watch for: the `choose` function is captured by the `useEffect` closure but intentionally omitted from the dependency array (eslint-disabled) — confirmed safe because `McqChoices` is key-remounted on every card change, so stale-card data can never reach the handler (confirmed).

**Verdict**: APPROVED

---

## High-level view

The pack-dedup fix in `HomeScreen.handleAddPackDeck` mirrors the already-correct dedup logic in `DeckEditorScreen.handleAddPack`, which already passed `skipPrompts` on `main`. The fix passes `existingPrompts` built from `state.cards` (all cards across all decks), which is more conservative than the deck-scoped dedup in `DeckEditorScreen` — appropriate because the Home screen path always creates a new deck.

The `McqChoices` dependency array fix is the more impactful keyboard change: without it the keydown listener re-registered on every render, which could cause double-firing on fast key presses. The Escape branch is intentionally asymmetric — a no-op before picking, advances identically to Enter after picking.

The reset fix removes both `SAVE_KEY` and `ONBOARDING_KEY` from localStorage and immediately flips the React state, so the welcome panel reappears in the same session without a reload. The in-memory state after reset is a bare `emptyState()` with no demo deck; the demo deck returns on the next page load via `loadState`, consistent with the fresh-visitor path.

The new MCQ round-trip test verifies `choices`, `correctIndex`, and `explanation` survive `exportDeck` → `importDeck`. The broken-JSON test (`'{broken json'`) covers the same `JSON.parse` failure path as the existing `'not json at all'` test at line 139 — they differ only in input string, not in failure mode.

---

<details>
<summary>Issues (1)</summary>

1. **Redundant broken-JSON test** — `importDeck(emptyState(), '{broken json')` at line 220 tests the same `JSON.parse` failure path already covered by the `'not json at all'` test at line 139. Remove one or differentiate the assertions to avoid false confidence from duplicate coverage.

</details>

---

<details>
<summary>Details</summary>

## Pack dedup asymmetry between HomeScreen and DeckEditorScreen

Before this PR, `HomeScreen.handleAddPackDeck` called `packToCards` without a `skipPrompts` argument, while `DeckEditorScreen.handleAddPack` (unchanged, pre-existing on `main`) already passed the full `have` set built from the deck's current cards. The gap meant that adding the same pack twice from the Home screen — even after renaming the first deck — would create cards with identical normalised prompts.

## McqChoices keyboard handler: Escape semantics and stale-closure safety

The `choose` function is used inside the effect but omitted from deps (eslint-disabled with a comment). This is safe: `McqChoices` is mounted with `key={\`${session.currentIndex}-${current.id}\`}`, so when the card changes the component remounts entirely, eliminating any risk of a stale-card `choose` closure firing.

The Escape branch after picking mirrors Enter — `onContinue(correct)` — with a comment explaining why pre-pick Escape is a deliberate no-op rather than an oversight.

</details>

---

<details>
<summary>Files changed</summary>

| File | What changed |
|---|---|
| `src/presentation/creature/StalkerStage.tsx` | Sound-toggle button: `background` and `color` moved to CSS custom properties; `border` corrected from `#2a3350` to `#2a3550` to match design system |
| `src/presentation/renderers/JerseyDevilRenderer.tsx` | Fixed overlay width changed from `400px` to `min(400px, 100vw)` |
| `src/ui/App.tsx` | `handleReset` removes `ONBOARDING_KEY` and resets React state; `handleAddPackDeck` passes full `existingPrompts` to `packToCards`; five deck-editor inputs switch to `maxWidth + width:100%` |
| `src/ui/components/McqChoices.tsx` | Escape key branch added; `useEffect` given dependency array `[picked, correct, onPick, onContinue]` |
| `tests/decks.test.ts` | MCQ export/import round-trip test and broken-JSON rejection test added |

Full diff: `git -C /Users/family/Documents/cryptid-study-quest/.worktrees/task3-qa diff main...HEAD`

</details>
