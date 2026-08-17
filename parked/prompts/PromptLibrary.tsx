'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSyncedState } from '@/lib/sync';
import { KEYS, newId, relativeTime, type Prompt } from '@/lib/data';
import { STARTER_PROMPTS, fillSlots, findSlots, isComplete } from './variables';

export function PromptLibrary() {
  const [prompts, setPrompts, sync] = useSyncedState<Prompt[]>(KEYS.prompts, []);
  const [query, setQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Prompt | 'new' | null>(null);

  // Seed a few examples the first time, so there's something to look at.
  useEffect(() => {
    if (sync.loaded && prompts.length === 0) {
      setPrompts(
        STARTER_PROMPTS.map((p) => ({
          ...p,
          id: newId(),
          createdAt: Date.now(),
          useCount: 0,
        }))
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync.loaded]);

  const tags = useMemo(() => {
    const all = prompts.flatMap((p) => p.tags);
    return [...new Set(all)].sort();
  }, [prompts]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return prompts
      .filter((p) => !activeTag || p.tags.includes(activeTag))
      .filter((p) => !q || `${p.title} ${p.body} ${p.tags.join(' ')}`.toLowerCase().includes(q))
      // Most recently used first, then never-used by newest.
      .sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0) || b.createdAt - a.createdAt);
  }, [prompts, query, activeTag]);

  function save(p: Prompt) {
    setPrompts((prev) => {
      const exists = prev.some((x) => x.id === p.id);
      return exists ? prev.map((x) => (x.id === p.id ? p : x)) : [p, ...prev];
    });
    setEditing(null);
  }

  function remove(id: string) {
    setPrompts((prev) => prev.filter((p) => p.id !== id));
    setOpenId(null);
  }

  function markUsed(id: string) {
    setPrompts((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, lastUsedAt: Date.now(), useCount: p.useCount + 1 } : p
      )
    );
  }

  if (!sync.loaded) return <p className="text-muted">Loading…</p>;

  if (editing) {
    return (
      <PromptForm
        initial={editing === 'new' ? null : editing}
        onCancel={() => setEditing(null)}
        onSave={save}
      />
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search prompts…"
          className="input-field max-w-xs !py-2"
          type="search"
        />
        <button onClick={() => setEditing('new')} className="btn btn-primary">
          New prompt
        </button>
      </div>

      {tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <button
              key={tag}
              onClick={() => setActiveTag(activeTag === tag ? null : tag)}
              className={`btn !py-1 text-xs ${
                activeTag === tag ? 'btn-primary' : 'btn-ghost text-muted'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      <ul className="mt-6 space-y-3">
        {visible.map((p) => (
          <li key={p.id} className="card">
            <button
              onClick={() => setOpenId(openId === p.id ? null : p.id)}
              className="flex w-full items-baseline justify-between gap-4 text-left"
            >
              <span className="font-medium">{p.title}</span>
              <span className="shrink-0 text-xs text-muted">
                {p.lastUsedAt ? `used ${relativeTime(p.lastUsedAt)}` : 'never used'}
              </span>
            </button>

            {openId === p.id && (
              <PromptRunner
                prompt={p}
                onUsed={() => markUsed(p.id)}
                onEdit={() => setEditing(p)}
                onDelete={() => remove(p.id)}
              />
            )}
          </li>
        ))}
      </ul>

      {visible.length === 0 && (
        <p className="mt-8 text-muted">No prompts match that.</p>
      )}
    </div>
  );
}

/** The fill-in-the-blanks-and-copy panel. */
function PromptRunner({
  prompt,
  onUsed,
  onEdit,
  onDelete,
}: {
  prompt: Prompt;
  onUsed: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const slots = useMemo(() => findSlots(prompt.body), [prompt.body]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const filled = fillSlots(prompt.body, values);
  const ready = isComplete(prompt.body, values);

  async function copy() {
    try {
      await navigator.clipboard.writeText(filled);
      setCopied(true);
      onUsed();
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked. The text is on screen to select by hand.
    }
  }

  return (
    <div className="mt-4 space-y-4 border-t border-line pt-4">
      {slots.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2">
          {slots.map((slot) => (
            <label key={slot} className="block">
              <span className="text-xs uppercase tracking-wide text-muted">{slot}</span>
              <input
                value={values[slot] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [slot]: e.target.value }))}
                className="input-field mt-1 !py-2 text-sm"
              />
            </label>
          ))}
        </div>
      )}

      <pre className="whitespace-pre-wrap rounded-lg border border-line p-4 text-sm">
        {filled}
      </pre>

      <div className="flex flex-wrap items-center gap-2">
        <button onClick={copy} className="btn btn-primary">
          {copied ? 'Copied' : 'Copy'}
        </button>
        {!ready && slots.length > 0 && (
          <span className="text-xs text-muted">
            some blanks are still empty — copying keeps them as {'{{…}}'}
          </span>
        )}
        <span className="flex-1" />
        <button onClick={onEdit} className="text-xs text-muted underline hover:text-ink">
          edit
        </button>
        <button onClick={onDelete} className="text-xs text-muted underline hover:text-red-500">
          delete
        </button>
      </div>
    </div>
  );
}

function PromptForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: Prompt | null;
  onSave: (p: Prompt) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [body, setBody] = useState(initial?.body ?? '');
  const [tagText, setTagText] = useState(initial?.tags.join(', ') ?? '');

  const slots = findSlots(body);
  const ready = title.trim() && body.trim();

  return (
    <form
      className="card space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        onSave({
          id: initial?.id ?? newId(),
          createdAt: initial?.createdAt ?? Date.now(),
          lastUsedAt: initial?.lastUsedAt,
          useCount: initial?.useCount ?? 0,
          title: title.trim(),
          body: body.trim(),
          tags: tagText
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean),
        });
      }}
    >
      <label className="block">
        <span className="text-sm font-medium">Title</span>
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="input-field mt-1.5"
        />
      </label>

      <label className="block">
        <span className="text-sm font-medium">Prompt</span>
        <span className="ml-2 text-xs text-muted">
          wrap anything you want to fill in later in double braces: {'{{like this}}'}
        </span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={10}
          className="input-field mt-1.5 font-mono text-sm"
        />
      </label>

      {slots.length > 0 && (
        <p className="text-xs text-muted">
          Blanks found: {slots.map((s) => `“${s}”`).join(', ')}
        </p>
      )}

      <label className="block">
        <span className="text-sm font-medium">Tags</span>
        <span className="ml-2 text-xs text-muted">comma separated</span>
        <input
          value={tagText}
          onChange={(e) => setTagText(e.target.value)}
          className="input-field mt-1.5"
          placeholder="claude, writing"
        />
      </label>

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
