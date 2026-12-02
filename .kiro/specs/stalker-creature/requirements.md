# Requirements: The Stalker (wrong answers summon a creature; full meter = jumpscare)
Separate from the persistent monsters: it uses a per-session "dread" meter so the 30-day balance pass is untouched.

## Acceptance criteria (EARS)
1. WHEN a study session starts, THE DREAD METER SHALL be 0 and THE SYSTEM SHALL render nothing (pure darkness).
2. WHEN an answer is wrong, dread SHALL rise by 14; WHEN correct, it SHALL fall by 8. Dread stays within 0..100.
3. WHILE dread rises, THE CREATURE SHALL emerge gradually: a faint ghost after one wrong answer, a silhouette in mist, then a looming figure with thorn branches creeping in from the screen edges.
4. WHEN dread reaches 100, THE SYSTEM SHALL play one jumpscare (blackout and silence, lunge with a single flash and shake, hold, fade to black) and then reset dread to 0 and lift the black gradually.
5. WHILE the jumpscare plays, THE CANVAS SHALL cover the UI and absorb clicks; afterwards the UI SHALL be fully interactive again.
6. THE CREATURE SHALL NEVER have a face, eyes, or eye-like shapes (steering/no-faces.md).
7. WHERE the user prefers reduced motion, THE SYSTEM SHALL replace the lunge, flash and shake with a slow fade.
8. THE JUMPSCARE SHALL contain at most one flash and never strobe.
9. WHERE sound is on, THE SYSTEM SHALL play a drone, a heartbeat synced to the visual pulse, and a jumpscare sound. Sound is OFF by default.
10. ON wide screens THE CREATURE SHALL wait in the margin beside the content and step to the centre as dread approaches 100.
