import { useState } from 'react';
import { SAMPLE_PACKS, type SamplePack } from '../../ai';

interface Props {
  /** 'new-deck' on the home screen, 'into-deck' inside the deck editor. */
  mode: 'new-deck' | 'into-deck';
  /** Home screen only: titles of decks that already exist, so a pack is not added twice. */
  existingDeckNames?: string[];
  /** Adds the pack and returns how many questions were actually added. */
  onAdd: (pack: SamplePack) => number;
}

/** Ready-made multiple-choice decks. No AI, no key, no network. */
export function SamplePacks({ mode, existingDeckNames = [], onAdd }: Props) {
  const [message, setMessage] = useState<Record<string, string>>({});

  const add = (pack: SamplePack) => {
    const n = onAdd(pack);
    setMessage((m) => ({ ...m, [pack.id]: n > 0 ? `Added ${n} questions.` : 'Already in this deck.' }));
  };

  return (
    <section className="sample-packs">
      <h2>Sample decks</h2>
      <p className="muted">Ready-made multiple-choice decks. No AI and no setup needed.</p>
      {SAMPLE_PACKS.map((pack) => {
        const exists = mode === 'new-deck' && existingDeckNames.includes(pack.title);
        return (
          <div key={pack.id} className="deck-card">
            <strong>{pack.title}</strong>
            {' — '}{pack.description} ({pack.questions.length} questions){' '}
            <button type="button" className={exists ? undefined : 'btn-primary'} disabled={exists} onClick={() => add(pack)}>
              {exists ? 'Added' : mode === 'new-deck' ? 'Add as new deck' : 'Add to this deck'}
            </button>
            {message[pack.id] && <small className="muted" role="status" style={{ marginLeft: 'var(--space-2)' }}>{message[pack.id]}</small>}
          </div>
        );
      })}
    </section>
  );
}
