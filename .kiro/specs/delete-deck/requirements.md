# Requirements: Delete Deck

## EARS requirements

1. WHEN the user presses Delete on a deck, THE SYSTEM SHALL ask for confirmation naming the deck and
   its card count, and SHALL NOT delete yet.
2. WHEN the user confirms, THE SYSTEM SHALL remove the deck and every card whose `deckId` matches,
   and persist the result.
3. WHEN the user cancels (Cancel button or the Escape key), THE SYSTEM SHALL change nothing.
4. THE SYSTEM SHALL leave the streak, the bestiary (`defeated`) and the persistent monster meters
   untouched after a deletion.
5. WHILE one deck's confirmation is open, opening another deck's confirmation SHALL close the first
   (only one confirmation open at a time).
6. IF the last deck is deleted, THEN Home SHALL show the existing empty state ("No decks yet...") and
   still show the Sample decks section.
7. WHEN a sample deck is deleted, its "Added" button SHALL become available again. This is derived
   from deck titles: no new state needed.
8. WHEN a deck is deleted from the editor, THE SYSTEM SHALL return to Home.
9. Delete buttons SHALL have accessible names that include the deck name, and the result
   ("Deleted X") SHALL be announced via `role="status"`.
