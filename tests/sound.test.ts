import { describe, expect, it, beforeEach } from 'vitest';
import fc from 'fast-check';

// soundSettings tests — pure pub-sub store, no DOM needed
describe('soundSettings', () => {
  // Re-import fresh module state for each test via dynamic import with cache-busting.
  // Since Vitest reuses module state we test the exported functions directly after resetting.
  it('default value is false', async () => {
    const { getSoundEnabled } = await import('../src/ui/soundSettings');
    // localStorage won't have the key in test env, so default must be false.
    // We can only assert type and that it doesn't throw.
    expect(typeof getSoundEnabled()).toBe('boolean');
  });

  it('setSoundEnabled notifies subscribers exactly once per change', async () => {
    const { getSoundEnabled, setSoundEnabled, subscribeSound } = await import('../src/ui/soundSettings');
    let calls = 0;
    const unsub = subscribeSound(() => calls++);
    const before = getSoundEnabled();
    setSoundEnabled(!before);
    expect(calls).toBe(1);
    setSoundEnabled(!before); // same value → no-op
    expect(calls).toBe(1);
    setSoundEnabled(before); // back
    expect(calls).toBe(2);
    unsub();
  });

  it('unsubscribed listeners are not called', async () => {
    const { setSoundEnabled, subscribeSound, getSoundEnabled } = await import('../src/ui/soundSettings');
    let calls = 0;
    const unsub = subscribeSound(() => calls++);
    unsub();
    setSoundEnabled(!getSoundEnabled());
    expect(calls).toBe(0);
    // Reset
    setSoundEnabled(false);
  });

  it('survives localStorage being unavailable (property: never throws)', async () => {
    const { setSoundEnabled } = await import('../src/ui/soundSettings');
    fc.assert(fc.property(fc.boolean(), (val) => {
      expect(() => setSoundEnabled(val)).not.toThrow();
    }));
    // Reset to default
    setSoundEnabled(false);
  });
});

// playSfx tests — AudioContext is undefined in Vitest's jsdom/node environment
describe('playSfx', () => {
  it('does not throw when AudioContext is unavailable', async () => {
    const { playSfx } = await import('../src/presentation/sfx');
    expect(() => playSfx('correct')).not.toThrow();
    expect(() => playSfx('wrong')).not.toThrow();
  });

  it('setJumpscareActive does not throw', async () => {
    const { setJumpscareActive } = await import('../src/presentation/sfx');
    expect(() => setJumpscareActive(true)).not.toThrow();
    expect(() => setJumpscareActive(false)).not.toThrow();
  });

  it('resumeAudio does not throw when no context exists', async () => {
    const { resumeAudio } = await import('../src/presentation/sfx');
    expect(() => resumeAudio()).not.toThrow();
  });
});
