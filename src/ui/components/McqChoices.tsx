import { useEffect, useState } from 'react';
import type { Card } from '../../engine';

interface Props {
  card: Card & { choices: string[]; correctIndex: number };
  /** Fires the moment an option is chosen, so the Stalker can react immediately. */
  onPick: (correct: boolean) => void;
  /** Fires when the player continues; the study session advances here. */
  onContinue: (correct: boolean) => void;
}

/** Four tappable options with instant right/wrong reveal. Keys 1-4 choose, Enter continues. */
export function McqChoices({ card, onPick, onContinue }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const correct = picked === card.correctIndex;

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    onPick(i === card.correctIndex);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4) choose(n - 1);
      else if (e.key === 'Enter' && picked !== null) onContinue(correct);
      else if (e.key === 'Escape') {
        // Once an option is picked the choice is final; treat Escape as Enter to advance.
        // Before picking there is nothing to cancel, so Escape is a no-op.
        if (picked !== null) onContinue(correct);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  // choose captures picked; re-register when picked, correct, or callbacks change
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked, correct, onPick, onContinue]);

  const stateOf = (i: number) =>
    picked === null ? '' : i === card.correctIndex ? ' is-right' : i === picked ? ' is-wrong' : ' is-dim';

  return (
    <div>
      <div className="mcq-choices" role="group" aria-label="Answer options">
        {card.choices.map((c, i) => (
          <button key={i} type="button" className={`mcq-choice${stateOf(i)}`} disabled={picked !== null} onClick={() => choose(i)}>
            <span className="mcq-key" aria-hidden="true">{i + 1}</span>
            <span>{c}</span>
          </button>
        ))}
      </div>
      {picked !== null && (
        <div className="mcq-result" role="status" aria-live="polite">
          <p>{correct ? 'Correct.' : `Not quite. The answer is: ${card.choices[card.correctIndex]}`}</p>
          {card.explanation && <p className="muted">{card.explanation}</p>}
          <button type="button" className="btn-primary" autoFocus onClick={() => onContinue(correct)}>Continue (Enter)</button>
        </div>
      )}
    </div>
  );
}
