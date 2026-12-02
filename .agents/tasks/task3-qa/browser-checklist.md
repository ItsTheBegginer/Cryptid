# Browser Verification Checklist

Tick each item in a real browser after a fresh `npm run dev` or the production build.

## Animations and motion
- [ ] Fog-drift animation plays smoothly on the home screen (tree fog band drifts left/right).
- [ ] Grass-sway animation plays on BigfootRenderer when Bigfoot is active.
- [ ] Card exit-correct animation (slide left + fade) plays on a correct flip-card answer.
- [ ] Card shake animation plays on a wrong flip-card answer.
- [ ] Banshee ripple pulse plays at the bottom of the screen on a wrong answer.
- [ ] All animations are absent (no motion) when macOS/browser prefers-reduced-motion is enabled.
- [ ] Wendigo branches grow in from the top corners as missed days accumulate.
- [ ] Streak-pulse frost-blue glow fires on the streak counter when streak increases.

## Jumpscare / Stalker
- [ ] The Stalker (canvas overlay) appears and intensifies as wrong answers accumulate during a session.
- [ ] At DREAD_MAX (100) the jumpscare fires: canvas rises above the UI and blocks clicks while playing.
- [ ] After the jumpscare ends, dread resets and all study-screen buttons are clickable again.
- [ ] With sound OFF the jumpscare plays silently.
- [ ] With sound ON the jumpscare audio plays (warning: loud).
- [ ] The Sound: on/off toggle in the bottom-right corner persists across page reloads.

## Study flow
- [ ] Flip cards (manually added, no choices) show "Show answer → Correct / Wrong" flow.
- [ ] MCQ cards (AI-generated or from sample packs) show four labelled buttons with instant right/wrong reveal.
- [ ] Pressing 1–4 selects the matching MCQ choice.
- [ ] Pressing Enter after a choice is selected advances to the next card.
- [ ] A wrong answer requeues the card once at the end of the session.
- [ ] The results screen shows the correct streak after a completed session.

## Fresh-visitor experience
- [ ] Clearing localStorage and reloading shows the welcome panel and the Demo: Cell Biology deck.
- [ ] Studying through the demo deck and reaching the results screen shows a streak of 1.
- [ ] "Reset all data" in the home screen clears all decks AND causes the welcome panel to reappear on reload.

## Narrow screen (375 px)
- [ ] At 375 px viewport width, the study card fits without horizontal overflow.
- [ ] The monster panel fits without overflow.
- [ ] The AI generate panel fits without overflow.
- [ ] Exam-day input and "Set exam" button wrap correctly without overflow.
- [ ] "Add card" Prompt/Answer inputs wrap below each other (not side by side) on 375 px.
- [ ] Jersey Devil cloud (top-right corner) does not overflow or push layout at 375 px.
- [ ] Draft-card editing inputs wrap rather than overflow at 375 px.

## Focus and keyboard accessibility
- [ ] Tab through the home screen: every button and input shows a visible frost-blue 2 px focus ring.
- [ ] Tab through the study screen: flip card "Show answer", "Correct", "Wrong" all show focus rings.
- [ ] Tab through MCQ choices: each choice button shows a focus ring.
- [ ] Escape key dismisses an open deck-delete confirmation on the home screen.
- [ ] Pressing Delete on a deck and then Escape cancels without deleting.

## Contrast
- [ ] Error messages (red text on dark background) are legible.
- [ ] Muted/mist-coloured labels are readable but clearly secondary.
- [ ] Monster strength bar gradient (frost-blue → ember → blood-red) is visible in a dark room.
- [ ] Jersey Devil cloud glow is visible against the sky background at high strength.
- [ ] Sound toggle button text is legible against its dark background.

## AI generate panel
- [ ] With no AI server running, generating questions shows "Could not reach Ollama…" or the hosted-limit message, not a blank error.
- [ ] "No AI available right now? The sample decks below work without one." hint appears below the error.
- [ ] Duplicate-prompt dedup: generating twice on the same topic does not add questions with identical prompts.

## Export / Import
- [ ] Exporting a deck triggers a file download (or shows the JSON in a textarea as fallback).
- [ ] Pasting that JSON back into the Import field and clicking Import restores all cards including MCQ fields.
- [ ] Pasting invalid JSON into Import shows an error message and does not change state.
