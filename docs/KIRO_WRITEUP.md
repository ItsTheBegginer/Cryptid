# Kiro Usage Write-up — Cryptid Study Quest

> Draft for Devpost submission. `TODO (human)` markers indicate fields that need a human to confirm
> before submission. Everything else is sourced directly from the repository.

---

## Which Kiro surfaces were used

**Kiro IDE** was the primary surface. All spec authoring, steering file creation, hook configuration,
agent invocations, and iterative code review happened inside the IDE. The IDE's spec flow guided
each build phase from requirements through design to task lists; its semantic reviewer ran after
every phase and produced the `review.md` files in `.agents/tasks/`.

TODO (human): confirm which surfaces you used and how they differed (CLI, Web, Crew).

---

## Spec-driven development

Nine specs live in `.kiro/specs/`. Each one drove a phase of the build from a frozen requirements
document through a task checklist, rather than accumulating features through open-ended prompting.

| Spec | Covers | Status |
|------|--------|--------|
| `spaced-repetition` | Leitner-box scheduler, session queue, card review rules | Partially complete — tasks 4–6 (buildQueue unit tests, session summary, mid-session requeue) remain open |
| `monster-system` | Four faceless cryptid strength meters driven by study habits | Partially complete — tasks 5–9 (bestiary transition, daily rollover display, balance pass, art renderers, stretch monsters) remain open |
| `study-content` | Deck and card CRUD, exam date, export/import | All tasks completed and merged |
| `progress-streaks` | Streak logic, versioned persistence, corrupt-data recovery | Partially complete — tasks 4–6 (migration hook, progress screen, reset control) remain open |
| `ai-question-generation` | LLM-backed MCQ generation, shuffle, dedup, MCQ study UI | Partially complete — task 6 (hosted serverless proxy) and task 7 (optional MCP wrapper) remain open |
| `stalker-creature` | Per-session dread meter, procedural Canvas creature, jumpscare | Partially complete — tasks 7–8 (balance tuning, consumed results message) remain open |
| `ai-fallbacks` | Sample decks, Cloudflare Worker, quota handling | Partially complete — tasks 6–7 (deploy Worker, re-check model catalog) are human TODO items |
| `delete-deck` | Confirm-then-delete with accessible announcement, Escape cancel | All tasks completed and merged |
| `sound-effects` | Web Audio synthesis for correct/wrong; shared Stalker toggle | All tasks completed and merged |

Having a spec changed how work was done in a concrete way: the coder never had to infer intent from
a vague request. Phase 2 (engine) was scoped entirely by `spaced-repetition` and `monster-system`
requirements, so the agent built `scheduler.ts`, `session.ts`, and `monsters.ts` as pure functions
with injected time — a constraint recorded in `tech-stack.md` and enforced by the engine-purity
hook. Phase 3 (UI) used `study-content` and `progress-streaks` to drive the eight screen
implementations in `App.tsx`; the reviewer caught a due-count bug (home screen used `limit: 20`
instead of `SESSION_QUEUE_LIMIT = 1000`) that the coder missed. Phase 4 (`ai-question-generation`)
drove `parsePlainText` and the draft-card editing flow. The wrapup specs (`delete-deck`,
`sound-effects`) each produced a full spec-to-tasks document before a single line was written,
keeping scope tight even for small features.

---

## Steering docs

Five files in `.kiro/steering/` are injected into every agent session (`inclusion: always`) or on
demand (`inclusion: manual`).

| File | Rule enforced |
|------|--------------|
| `no-faces.md` | Hard prohibition on faces, eyes, eye-like shapes, or face-suggesting pareidolia on any creature, icon, or asset |
| `code-style.md` | Small pure functions with explicit types; no `any`; constants in `src/engine/constants.ts`; comments explain why |
| `tech-stack.md` | React 18 + TypeScript strict + Vite; engine layer must be pure (no I/O, no `Date.now`, no `Math.random`); state is immutable |
| `product.md` | Functionality before art; engine never imports UI; visuals plug in through `MonsterRenderer.ts` only |
| `art-direction.md` | Full colour palette, scene layers, per-monster visual language, accessibility constraints (manual inclusion, active from Phase 6) |

`no-faces.md` made the biggest practical difference. It was enforced at three levels simultaneously:
the steering document is included in every session so no agent could forget it; the
`no-faces-guard.kiro.hook` fires on every edit to `src/presentation/**` and `public/**` and
instructs the agent to run `npm run check:faces` and audit the file for pareidolia; and
`npm run check:faces` (`scripts/check-no-faces.mjs`) scans for banned terms. The Phase 6 art review
(`phase-6-art/review.md`) found that the check script did not cover `src/ui/`, which let
`Scene.tsx` go unscanned; the Phase 7 fix commit widened `ROOTS` in the script to include `src/ui/`
and rephrased a comment in `Scene.tsx` from "no face" (which triggered the regex) to "no identifying
marks". Without the steering rule the procedural Canvas creature in `StalkerStage.tsx` could have
gained eyes or a mouth during the art phase with no automated catch.

---

## Agent hooks

Three hooks in `.kiro/hooks/` fire on file-save events and dispatch to an agent.

| Hook file | Trigger | Enforces |
|-----------|---------|---------|
| `engine-purity-check.kiro.hook` | Any `src/engine/**/*.ts` saved | No imports from `src/ui` or `src/presentation`; no `Date.now()`, `new Date()`, or `Math.random()` — time and randomness must be injected |
| `no-faces-guard.kiro.hook` | Any `src/presentation/**/*` or `public/**/*` saved | Runs `npm run check:faces`; reviews the file for paired dots, eye-like circles, or mouth-like curves |
| `test-on-engine-change.kiro.hook` | Any `src/engine/**/*.ts` or `tests/**/*.ts` saved | Runs `npm test`; any failure must be fixed without weakening property tests |

The Phase 2 engine review (`phase2-engine/review.md`) found that `importDeck` validated only four
of the nine `Card` fields (`id`, `deckId`, `dueDay`, `box`) and left `prompt`, `answer`, `reviews`,
`lapses`, and `lastReviewedDay` unchecked. The fix commit (message: `fix: address review findings —
BOX_START constant and importDeck validation tests`) added semantic validation for all remaining
fields and added five new tests to `tests/decks.test.ts`. The `test-on-engine-change` hook would
have fired on that fix commit, running the full suite to confirm no regression.

---

## Property-based testing

All property tests use Vitest + fast-check and live in `tests/`. Every property tests an invariant
that holds for the entire input space, not just a hand-picked example.

**Dread bounds — `tests/dread.test.ts`**
Invariant: `nextDread` returns a value in `0..DREAD_MAX` for any sequence of boolean answers up to
length 200. A unit test with specific right/wrong sequences could miss the boundary at exact
multiples of `DREAD_PER_WRONG`; fast-check generates sequences that hit those edges automatically.

**MCQ parser never-throws — `tests/mcq.test.ts`**
Invariant: `parseQuestions(s)` never throws for any string `s`. Because the parser must handle
arbitrary model output (chatter, fenced JSON, raw JSON, garbage), a unit test on a few bad strings
leaves the entire string space untested; a property test with `fc.string()` covers it.

**Storage round-trip — `tests/storage.test.ts`**
Invariant: `deserialize(serialize(state))` equals `state` for any valid `AppState`, and
`deserialize(junk)` never throws for any string. The first catches serialization bugs that would
silently lose data on save; the second prevents corrupt localStorage from crashing the app.

**Scheduler monotonic interval — `tests/scheduler.test.ts`**
Invariant: a correct answer never lowers the card's box or shortens its interval; a wrong answer
always resets to box 1 and sets `dueDay` to today; `reviewCard` never mutates the input card. A
single unit test on one card could miss box-transition edge cases (e.g. already at box 5); fast-check
generates cards at every box level.

**Monster strength bounds — `tests/monsters.test.ts`**
Invariant: any sequence of up to 200 `MonsterEvent`s keeps every monster value in `0..MONSTER_MAX`.
Also: a correct answer never increases any monster strength. A unit test on a predetermined event
list cannot explore the combinatorial event space that the game actually produces.

Additional property tests cover streak idempotence (`tests/streak.test.ts`), deck invariants such as
addCard rejecting duplicate IDs (`tests/decks.test.ts`), MCQ shuffle preserving the correct answer
(`tests/mcq.test.ts`), and Cloudflare Worker rate limiting and input validation (`tests/worker.test.ts`).

---

## MCP

TODO (human): describe any MCP servers or tools you connected during the build.

The spec `ai-question-generation/tasks.md` lists task 7 as "Optional: MCP server wrapping the
generator" and marks it unchecked, so no MCP server was implemented in the repository. Whether MCP
tooling was used during the build session itself is not visible in the committed code or agent
reports.

---

## Kiro Powers and custom agents

The `.agents/tasks/` directory contains reviewer outputs for seven named phases:
`phase2-engine`, `phase3-ui`, `phase4-content-input`, `phase-5-freeze`, `phase-6-art`,
`phase-7-polish`, and `task3-qa`. Each review was produced by Kiro's semantic reviewer running
against a phase's diff. The reviewers are not custom-named agents; they are the built-in review
agent invoked at the end of each coding step.

TODO (human): describe any Kiro Powers or custom agents you used beyond the built-in reviewer.

---

## What went wrong and how Kiro or tests caught it

**Phase 2 — importDeck partial validation (reviewer caught)**
The phase2-engine reviewer found that `importDeck` validated only four card fields and left five
others unchecked (`prompt`, `answer`, `reviews`, `lapses`, `lastReviewedDay`). A malformed import
could inject cards with blank or mistyped fields that pass the engine guard but crash the study
screen. The reviewer flagged it as confirmed and the fix commit added both the missing checks and
five new unit tests in `tests/decks.test.ts`.

**Phase 3 — due-count cap bug (reviewer caught)**
The phase3-ui reviewer found that the home screen's due-count display called `buildQueue` with
`limit: 20` (the function default) while the study session used `SESSION_QUEUE_LIMIT = 1000`.
For large decks this showed the wrong number of due cards. The fix commit aligned both call sites
to `SESSION_QUEUE_LIMIT`.

**Phase 4 — `BOX_START` constant not applied everywhere (reviewer caught)**
The phase4-content-input reviewer found that `parsePlainText` was migrated to use the new
`BOX_START` constant but `handleAddCard` in `App.tsx` still hardcoded `box: 1`. The reviewer
confirmed the finding; the fix landed in the phase-5-freeze commit `fix: address phase-5
functionality freeze fixes`.

**Phase 6 — `check:faces` scope gap (reviewer caught)**
The phase-6-art reviewer found that `scripts/check-no-faces.mjs` only scanned `src/presentation/`
and `public/`, leaving `src/ui/` (including `Scene.tsx`, which contains 85 circles for the star
field and the moon) unscanned. The Phase 7 fix commit widened the `ROOTS` array to include
`src/ui/` and rephrased a comment that contained the word "face" to prevent a self-referential
false positive.

**Phase 7 — WCAG contrast failure (reviewer caught)**
The phase-7-polish reviewer calculated that the new `#e05c4a` error text colour falls to 4.34:1
contrast on the `--color-bg-raised` background (`#1c2333`), below the 4.5:1 WCAG AA threshold for
small text. The reviewer confirmed the dominant usage site renders on `#0a0d14` (5.37:1, passes),
but flagged any future `.error-text` on a raised surface as a potential violation.

**QA pass — pack dedup gap (reviewer caught)**
The task3-qa reviewer found that `HomeScreen.handleAddPackDeck` did not pass a `skipPrompts` set to
`packToCards`, while the same operation in `DeckEditorScreen` already did. Adding the same pack
twice from the Home screen would create duplicate-content cards. The fix mirrored the already-correct
dedup logic from `DeckEditorScreen`.
