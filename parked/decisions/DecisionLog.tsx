'use client';

import { useMemo, useState } from 'react';
import { useSyncedState } from '@/lib/sync';
import {
  KEYS,
  formatDate,
  newId,
  relativeTime,
  type Decision,
} from '@/lib/data';

/** How long before a decision comes back to ask how it went. */
const REVIEW_AFTER_DAYS = 60;

export function DecisionLog() {
  const [decisions, setDecisions, sync] = useSyncedState<Decision[]>(KEYS.decisions, []);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const cutoff = REVIEW_AFTER_DAYS * 86400000;

  // Old enough to judge, and not judged yet.
  const dueForReview = useMemo(
    () =>
      decisions
        .filter((d) => !d.outcome && Date.now() - d.createdAt > cutoff)
        .sort((a, b) => a.createdAt - b.createdAt),
    [decisions, cutoff]
  );

  const sorted = useMemo(
    () => [...decisions].sort((a, b) => b.createdAt - a.createdAt),
    [decisions]
  );

  function add(d: Omit<Decision, 'id' | 'createdAt'>) {
    setDecisions((prev) => [{ ...d, id: newId(), createdAt: Date.now() }, ...prev]);
    setAdding(false);
  }

  function recordOutcome(id: string, outcome: string) {
    setDecisions((prev) =>
      prev.map((d) => (d.id === id ? { ...d, outcome, reviewedAt: Date.now() } : d))
    );
  }

  function remove(id: string) {
    setDecisions((prev) => prev.filter((d) => d.id !== id));
  }

  if (!sync.loaded) return <p className="text-muted">Loading…</p>;

  return (
    <div className="space-y-8">
      {/* The part that makes this more than a diary. */}
      {dueForReview.length > 0 && (
        <section className="card border-accent/40">
          <h2 className="text-sm font-semibold">
            {dueForReview.length === 1
              ? 'One decision is old enough to judge'
              : `${dueForReview.length} decisions are old enough to judge`}
          </h2>
          <div className="mt-4 space-y-4">
            {dueForReview.slice(0, 2).map((d) => (
              <ReviewCard key={d.id} decision={d} onSave={(o) => recordOutcome(d.id, o)} />
            ))}
          </div>
        </section>
      )}

      {adding ? (
        <NewDecisionForm onCancel={() => setAdding(false)} onSave={add} />
      ) : (
        <button onClick={() => setAdding(true)} className="btn btn-primary">
          Record a decision
        </button>
      )}

      <section>
        {sorted.length === 0 && !adding && (
          <p className="text-muted">
            Nothing logged yet. The next real call you make — what to build, what to name
            something, what to drop — write down what you expect to happen. In two months
            it comes back to ask if you were right.
          </p>
        )}

        <ul className="space-y-3">
          {sorted.map((d) => (
            <li key={d.id} className="card">
              <button
                onClick={() => setOpenId(openId === d.id ? null : d.id)}
                className="flex w-full items-baseline justify-between gap-4 text-left"
              >
                <span className="font-medium">{d.title}</span>
                <span className="shrink-0 text-xs text-muted">{formatDate(d.createdAt)}</span>
              </button>

              {openId === d.id && (
                <div className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
                  <Field label="Because">{d.because}</Field>
                  {d.rejected && <Field label="Instead of">{d.rejected}</Field>}
                  <Field label="Expecting">{d.expecting}</Field>

                  {d.outcome ? (
                    <Field label={`How it went (${relativeTime(d.reviewedAt ?? Date.now())})`}>
                      {d.outcome}
                    </Field>
                  ) : (
                    <ReviewCard decision={d} onSave={(o) => recordOutcome(d.id, o)} compact />
                  )}

                  <button
                    onClick={() => remove(d.id)}
                    className="text-xs text-muted underline hover:text-red-500"
                  >
                    delete
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      <p className="mt-1 whitespace-pre-wrap">{children}</p>
    </div>
  );
}

function ReviewCard({
  decision,
  onSave,
  compact,
}: {
  decision: Decision;
  onSave: (outcome: string) => void;
  compact?: boolean;
}) {
  const [text, setText] = useState('');

  return (
    <div className={compact ? '' : 'border-t border-line pt-4 first:border-0 first:pt-0'}>
      {!compact && (
        <>
          <p className="font-medium">{decision.title}</p>
          <p className="mt-1 text-sm text-muted">
            {relativeTime(decision.createdAt)} you expected: {decision.expecting}
          </p>
        </>
      )}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="So how did it go?"
          className="input-field !py-2 text-sm"
        />
        <button
          onClick={() => text.trim() && onSave(text.trim())}
          disabled={!text.trim()}
          className="btn btn-ghost shrink-0 disabled:opacity-40"
        >
          Save
        </button>
      </div>
    </div>
  );
}

function NewDecisionForm({
  onSave,
  onCancel,
}: {
  onSave: (d: Omit<Decision, 'id' | 'createdAt'>) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState('');
  const [because, setBecause] = useState('');
  const [rejected, setRejected] = useState('');
  const [expecting, setExpecting] = useState('');

  const ready = title.trim() && because.trim() && expecting.trim();

  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) {
          onSave({
            title: title.trim(),
            because: because.trim(),
            rejected: rejected.trim(),
            expecting: expecting.trim(),
          });
        }
      }}
    >
      <Labelled label="What did you decide?" hint="One line is plenty.">
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input-field"
          placeholder="Shipping Post Planner before App Store Kit"
        />
      </Labelled>

      <Labelled label="Because…" hint="The reasoning you'll have forgotten by winter.">
        <textarea
          value={because}
          onChange={(e) => setBecause(e.target.value)}
          rows={2}
          className="input-field"
        />
      </Labelled>

      <Labelled label="Instead of…" hint="Optional. What you considered and passed on.">
        <textarea
          value={rejected}
          onChange={(e) => setRejected(e.target.value)}
          rows={2}
          className="input-field"
        />
      </Labelled>

      <Labelled
        label="I expect that…"
        hint="Be specific enough to be wrong. That's the whole point."
      >
        <textarea
          value={expecting}
          onChange={(e) => setExpecting(e.target.value)}
          rows={2}
          className="input-field"
        />
      </Labelled>

      <div className="flex gap-2">
        <button type="submit" disabled={!ready} className="btn btn-primary disabled:opacity-40">
          Save
        </button>
        <button type="button" onClick={onCancel} className="btn btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}

function Labelled({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {hint && <span className="ml-2 text-xs text-muted">{hint}</span>}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
