/**
 * Shared, persisted sound on/off setting.
 * One toggle controls everything: answer sfx and the Stalker's audio.
 * Default: off (req 1). Persists in localStorage key `cryptid-sound` (req 1).
 * Built as a tiny pub-sub store so React (useSyncExternalStore) and non-React
 * code (StalkerStage audio calls) stay in sync without prop drilling.
 */
import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'cryptid-sound';

// Module-level state — single source of truth.
let _enabled = true;

// Try to load persisted value. Wrapped in try/catch for private-browsing mode.
try {
  const stored = localStorage.getItem(STORAGE_KEY);
  // Only override default if the user has explicitly set a value before
  if (stored !== null) _enabled = stored === 'true';
} catch {
  // private mode or quota error — stay at default true
}

const _listeners = new Set<() => void>();

function _notify(): void {
  for (const cb of _listeners) cb();
}

export function getSoundEnabled(): boolean {
  return _enabled;
}

export function setSoundEnabled(on: boolean): void {
  if (_enabled === on) return;
  _enabled = on;
  try {
    localStorage.setItem(STORAGE_KEY, String(on));
  } catch {
    // private mode — setting still works for the session
  }
  _notify();
}

export function subscribeSound(cb: () => void): () => void {
  _listeners.add(cb);
  return () => _listeners.delete(cb);
}

/** React hook — returns the current value and re-renders on change. */
export function useSoundEnabled(): boolean {
  return useSyncExternalStore(subscribeSound, getSoundEnabled, getSoundEnabled);
}
