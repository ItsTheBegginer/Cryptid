# Design: Sound Effects

## `src/ui/soundSettings.ts`

A tiny pub-sub store for the sound-on/off setting.

```ts
getSoundEnabled(): boolean          // read current value
setSoundEnabled(on: boolean): void  // write + notify + persist
subscribeSound(cb: () => void): () => void  // subscribe, returns unsubscribe
useSoundEnabled(): boolean          // React hook via useSyncExternalStore
```

- Persists to `localStorage` key `cryptid-sound` via try/catch (private mode safe).
- Defaults to `false`.

## `src/presentation/sfx.ts`

Synthesises answer sounds with the Web Audio API. No asset files.

- Lazy `AudioContext` created inside a user gesture (first call after gesture).
- Routes all output through one `DynamicsCompressorNode`; master gain ≤ 0.5.
- Tracks the last-started `AudioBufferSourceNode` / `OscillatorNode`; stops it before
  starting a new one (req 6).

### Correct sound (~250 ms)
Two triangle-wave notes in sequence:
- Note 1: 523.25 Hz (C5), 110 ms, gain 0.18, 12 ms attack, exponential decay.
- Note 2: 783.99 Hz (G5), 110 ms, gain 0.18, 12 ms attack, exponential decay.

### Wrong sound (~300 ms)
- Sine sweeping from 150 Hz → 70 Hz over 260 ms, gain 0.35, exponential decay.
- Plus low-passed sawtooth at 110 Hz, gain 0.06, exponential decay.

## `src/ui/App.tsx` changes

In `handleOutcome(correct)`:
```ts
if (getSoundEnabled()) playSfx(correct ? 'correct' : 'wrong');
```
Placed after the dread/engine update, before navigation.

## `src/presentation/creature/StalkerStage.tsx` changes

- Remove local `sound` state.
- Call `useSoundEnabled()` for the toggle display and to drive `audio.enable()` / `audio.mute()`.
- Add `useEffect` to resume `AudioContext` on first `pointerdown` or `keydown` (req 7).

## Jumpscare guard (req 9)

`StalkerStage` already controls the jumpscare. It exposes or sets a ref/flag when the jumpscare
is active. `playSfx` checks a module-level `jumpscareActive` boolean that `StalkerStage` sets
via a callback prop or a simple exported setter in `sfx.ts`.
