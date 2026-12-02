import { DREAD_MAX, DREAD_PER_WRONG, DREAD_RELIEF_PER_CORRECT } from './constants';

export const INITIAL_DREAD = 0;

const clampDread = (n: number): number => Math.max(0, Math.min(DREAD_MAX, n));

/** Pure reducer for the session dread meter. Always returns a value within 0..DREAD_MAX. */
export const nextDread = (dread: number, correct: boolean): number =>
  clampDread(correct ? dread - DREAD_RELIEF_PER_CORRECT : dread + DREAD_PER_WRONG);

/** True when the meter is full and the jumpscare should fire. */
export const isDreadFull = (dread: number): boolean => dread >= DREAD_MAX;
