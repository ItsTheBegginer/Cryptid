# Requirements: Sound Effects

## EARS requirements

1. All sound SHALL be off until the user turns it on. The choice SHALL persist in localStorage key
   `cryptid-sound`, wrapped in try/catch for private-browsing mode.
2. ONE toggle SHALL control everything: answer sounds and the Stalker's drone, heartbeat, and
   jumpscare audio.
3. A correct answer SHALL play a pleasant rising two-note chime (~250 ms). A wrong answer SHALL play
   a low, dull, falling thud (~300 ms). Neither may be harsh, loud, or clip.
4. Sound SHALL play at the moment of answering — in `handleOutcome`, which is already the single
   call site for both flip cards and MCQ picks.
5. Sound SHALL never play on page load, and SHALL do nothing (and not throw) if Web Audio is
   unavailable.
6. Rapid answers SHALL NOT stack into noise: stop or skip a still-playing previous effect.
7. After a reload with sound ON, browsers suspend audio until a user gesture. Resume on first
   `pointerdown` or `keydown`.
8. Sound SHALL never be the only feedback. Existing visual feedback is preserved.
9. The existing jumpscare sequence (silence then boom) SHALL stay as-is. Skip the answer sound
   while the jumpscare is playing.
