import type { Card, Day, Deck } from '../engine';
import { SAMPLE_PACKS, packToCards } from '../ai';

/**
 * First-run deck: the Cell Biology sample pack as multiple choice, so a brand-new visitor lands straight
 * in the real experience (choices, instant feedback, the Stalker) without any setup.
 */
export const demoDeck = (today: Day, rand: () => number = Math.random): { deck: Deck; cards: Card[] } => {
  const deck: Deck = { id: 'demo', name: 'Demo: Cell Biology', examDay: today + 10 };
  let n = 0;
  const cards = packToCards(SAMPLE_PACKS[0]!, deck.id, today, () => `demo-${n++}`, rand);
  return { deck, cards };
};
