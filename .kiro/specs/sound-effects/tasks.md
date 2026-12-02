# Tasks: Sound Effects

- [x] 1. Create `src/ui/soundSettings.ts` (store, hook, persistence)
- [x] 2. Create `src/presentation/sfx.ts` (playSfx, correct + wrong synthesis, jumpscare guard)
- [x] 3. Wire `handleOutcome` in `App.tsx` to call `playSfx`
- [x] 4. Update `StalkerStage.tsx`: replace local sound state with `useSoundEnabled()`; add resume-on-gesture effect
- [x] 5. Add tests for `soundSettings` and `playSfx` (no-throw in test env)
- [x] 6. Run verify: `npm run typecheck && npm test && npm run check:faces && npm run build`
