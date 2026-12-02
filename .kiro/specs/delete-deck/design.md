# Design: Delete Deck

## Engine layer

Add `removeDeck(state: AppState, deckId: string): AppState` to `src/engine/decks.ts`.
- Filters out the deck with matching id and all cards with that `deckId`.
- Returns state unchanged for an unknown id (idempotent).
- Pure function: no mutation, no I/O.
- Export from `src/engine/index.ts`.

## UI layer

### HomeScreen

State additions:
- `pendingDeleteId: string | null` — the deck whose confirmation is currently shown.
- `deletedName: string | null` — set briefly after deletion for the `role="status"` announcement,
  cleared after 4 seconds.

Deck row changes (inside the existing `.deck-card` block):
- Add a `btn-danger` Delete button after the Edit button.
- `aria-label={`Delete deck ${deck.name}`}`.
- Clicking sets `pendingDeleteId = deck.id` (closes any other open confirmation via req 5).

Inline confirmation (shown when `pendingDeleteId === deck.id`):
```
Delete "{name}" and its {N} card(s)? This cannot be undone.
Use Edit → Export deck first if you want a backup.
[Yes, delete]  [Cancel]
```
- Yes, delete: calls `removeDeck`, persists, sets `deletedName`, clears `pendingDeleteId`.
- Cancel: clears `pendingDeleteId`.
- Escape key: `useEffect` on `pendingDeleteId` that adds a `keydown` listener clearing it.

Status announcement:
```html
<div role="status" aria-live="polite" className="sr-only">
  {deletedName ? `Deleted ${deletedName}` : ''}
</div>
```

### DeckEditorScreen

- Add a "Delete this deck" `btn-danger` section at the bottom.
- Same two-step confirmation pattern (`localDeleteStep: 'idle' | 'confirm'`).
- After confirming: call `removeDeck`, persist, `onNavigate({ name: 'home' })`.

## Accessibility

- `.sr-only` class: `position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0)`.
- Escape cancels confirmations (both in Home and Editor).
- All buttons have descriptive `aria-label` values.
