import { useRef, useState } from 'react';
import {
  AiError, DEFAULT_OLLAMA, LIMITS, generateQuestions, hostedUrl, loadAiConfig, saveAiConfig,
  type AiConfig, type Difficulty, type GeneratedQuestion,
} from '../../ai';

interface Props {
  /** Prompts already in this deck, so the model never repeats itself. */
  existingPrompts: string[];
  onAdd: (questions: GeneratedQuestion[]) => void;
}

export function AiGeneratePanel({ existingPrompts, onAdd }: Props) {
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [cfg, setCfg] = useState<AiConfig>(loadAiConfig);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<GeneratedQuestion[]>([]);
  const [keep, setKeep] = useState<boolean[]>([]);
  const abort = useRef<AbortController | null>(null);
  const hostedAvailable = hostedUrl() !== '';

  const run = async () => {
    abort.current?.abort();
    abort.current = new AbortController();
    setBusy(true); setError(''); setResults([]);
    try {
      const qs = await generateQuestions({ topic, notes, count, difficulty, avoid: existingPrompts, config: cfg, signal: abort.current.signal });
      setResults(qs); setKeep(qs.map(() => true));
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof AiError ? e.message : 'Something went wrong while generating questions.');
    } finally { setBusy(false); }
  };

  const update = (patch: Partial<AiConfig>) => { const next = { ...cfg, ...patch }; setCfg(next); saveAiConfig(next); };
  const changeKind = (kind: AiConfig['kind']) => {
    if (kind === 'hosted') update({ kind, baseUrl: hostedUrl(), model: '' });
    else if (kind === 'ollama') update({ kind, baseUrl: DEFAULT_OLLAMA.baseUrl, model: DEFAULT_OLLAMA.model });
    else update({ kind, baseUrl: 'http://localhost:1234/v1', model: 'llama-3.2-3b-instruct' });
  };
  const row = { display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 'var(--space-2)' } as const;

  return (
    <div className="ai-panel">
      <h3>Generate questions with AI</h3>
      <p className="muted">
        {cfg.kind === 'hosted'
          ? 'Powered by a free shared open-source model with limited daily capacity. Sample decks below always work.'
          : 'An open-source model on your machine writes fresh multiple-choice questions every time you ask.'}
      </p>
      <input type="text" placeholder="Topic, e.g. cell biology" value={topic} maxLength={LIMITS.topic}
        onChange={(e) => setTopic(e.target.value)} style={{ width: '100%' }} aria-label="Topic" />
      <textarea rows={4} placeholder="Or paste your notes. Questions will be based only on them." value={notes} maxLength={LIMITS.notes}
        onChange={(e) => setNotes(e.target.value)} style={{ width: '100%', marginTop: 'var(--space-2)' }} aria-label="Notes" />
      <div style={row}>
        <label>Questions{' '}
          <select value={count} onChange={(e) => setCount(Number(e.target.value))}>{[3, 5, 8, 10].map((n) => <option key={n}>{n}</option>)}</select>
        </label>
        <label>Level{' '}
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>{(['easy', 'medium', 'hard'] as const).map((d) => <option key={d}>{d}</option>)}</select>
        </label>
        <button type="button" className="btn-primary" onClick={run} disabled={busy || (!topic.trim() && !notes.trim())}>
          {busy ? 'Summoning questions...' : results.length ? 'Generate more' : 'Generate'}
        </button>
        {busy && <button type="button" onClick={() => abort.current?.abort()}>Cancel</button>}
      </div>

      <details style={{ marginTop: 'var(--space-3)' }}>
        <summary>Model settings (open-source models)</summary>
        <div style={{ display: 'grid', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
          <select value={cfg.kind} aria-label="Where the model runs" onChange={(e) => changeKind(e.target.value as AiConfig['kind'])}>
            {hostedAvailable && <option value="hosted">Free hosted demo (no setup)</option>}
            <option value="ollama">Ollama (local)</option>
            <option value="openai">OpenAI-compatible endpoint</option>
          </select>
          {cfg.kind !== 'hosted' && (
            <>
              <input type="text" value={cfg.baseUrl} onChange={(e) => update({ baseUrl: e.target.value })} aria-label="Server URL" />
              <input type="text" value={cfg.model} onChange={(e) => update({ model: e.target.value })} aria-label="Model name" />
            </>
          )}
          {cfg.kind === 'openai' && <input type="password" placeholder="API key (optional)" value={cfg.apiKey ?? ''} onChange={(e) => update({ apiKey: e.target.value })} />}
        </div>
      </details>

      {error && (
        <div role="alert" style={{ marginTop: 'var(--space-2)' }}>
          <p className="error-text">{error}</p>
          <p className="muted">No AI available right now? The sample decks below work without one.</p>
        </div>
      )}

      {results.length > 0 && (
        <div style={{ marginTop: 'var(--space-3)' }}>
          {results.map((q, i) => (
            <label key={i} className="ai-result">
              <input type="checkbox" checked={keep[i] ?? false} onChange={() => setKeep(keep.map((k, j) => (j === i ? !k : k)))} />
              <span>{q.prompt}<br /><small className="muted">Answer: {q.choices[q.correctIndex]}</small></span>
            </label>
          ))}
          <button type="button" className="btn-primary" style={{ marginTop: 'var(--space-2)' }} disabled={!keep.some(Boolean)}
            onClick={() => { onAdd(results.filter((_, i) => keep[i])); setResults([]); }}>
            Add {keep.filter(Boolean).length} to deck
          </button>
        </div>
      )}
    </div>
  );
}
