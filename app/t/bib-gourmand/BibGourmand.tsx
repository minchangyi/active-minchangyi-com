'use client';

import { useMemo, useState } from 'react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import { BibMap } from './BibMap';
import {
  BIBS,
  CLAIMED_TOTAL,
  LISTED_TOTAL,
  mapUrl,
  matches,
  REGIONS,
  sortKey,
  type Region,
} from './bibs';

type Filter = Region | 'All' | 'New';

const FILTERS: Filter[] = ['All', 'New', ...REGIONS];

const FILTER_LABELS: Partial<Record<Filter, string>> = {
  All: 'Everywhere',
  New: 'New in 2025',
  Unconfirmed: 'Borough unconfirmed',
};

export function BibGourmand() {
  const [filter, setFilter] = useLocalStorage<Filter>('bib-gourmand:filter', 'All');
  const [view, setView] = useLocalStorage<'list' | 'map'>('bib-gourmand:view', 'list');
  const [query, setQuery] = useState('');

  const shown = useMemo(() => {
    return BIBS.filter((bib) => {
      if (filter === 'New' && !bib.new2025) return false;
      if (filter !== 'All' && filter !== 'New' && bib.region !== filter) return false;
      return matches(bib, query);
    }).sort((a, b) => sortKey(a.name).localeCompare(sortKey(b.name)));
  }, [filter, query]);

  const counts = useMemo(() => {
    const out: Partial<Record<Filter, number>> = { All: BIBS.length, New: 0 };
    for (const bib of BIBS) {
      if (bib.new2025) out.New = (out.New ?? 0) + 1;
      out[bib.region] = (out[bib.region] ?? 0) + 1;
    }
    return out;
  }, []);

  return (
    <div>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search a name, a cuisine, a neighborhood"
        className="input-field"
        autoComplete="off"
        spellCheck={false}
        aria-label="Search the list"
      />

      <div className="mt-3 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`btn !py-1 text-xs ${filter === f ? 'btn-primary' : 'btn-ghost text-muted'}`}
          >
            {FILTER_LABELS[f] ?? f}
            <span className="tabular-nums opacity-60">{counts[f] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {shown.length === BIBS.length
            ? `${LISTED_TOTAL} restaurants`
            : `${shown.length} of ${LISTED_TOTAL}`}
        </p>
        <div className="flex gap-2">
          {(['list', 'map'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`btn !py-1 text-xs ${view === v ? 'btn-primary' : 'btn-ghost text-muted'}`}
            >
              {v === 'list' ? 'List' : 'Map'}
            </button>
          ))}
        </div>
      </div>

      {view === 'map' ? (
        <BibMap bibs={shown} />
      ) : shown.length === 0 ? (
        <p className="mt-8 text-sm text-muted">Nothing matches that.</p>
      ) : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((bib) => (
            <li key={bib.name}>
              <a
                href={mapUrl(bib)}
                target="_blank"
                rel="noreferrer"
                className="card flex h-full flex-col hover:border-accent"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="font-medium leading-snug">{bib.name}</span>
                  {bib.new2025 && (
                    <span className="shrink-0 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      New
                    </span>
                  )}
                </span>
                <span className="mt-1 text-sm text-muted">
                  {[bib.cuisine, bib.area ?? (bib.region === 'Unconfirmed' ? null : bib.region)]
                    .filter(Boolean)
                    .join(' · ') || 'Open the map to see where'}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      <div className="card mt-10 text-sm text-muted">
        <h2 className="text-sm font-medium text-ink">Where this comes from, and what is missing</h2>
        <p className="mt-2">
          These are the Bib Gourmands from the 2025 MICHELIN Guide New York selection —
          the Inspectors' value award, roughly two courses and a drink for $40 or less.
          Michelin counts about {CLAIMED_TOTAL} of them in the five boroughs. This page has{' '}
          <span className="text-ink">{LISTED_TOTAL}</span>, so a dozen or so are missing.
        </p>
        <p className="mt-2">
          The names are from reported coverage of the selection. The cuisines and
          neighborhoods are my own labels rather than Michelin's, and a few of them are
          probably wrong — the ones I could not place are filed under "borough
          unconfirmed" rather than guessed at. Every card opens a map search, which is the
          part that is always right.
        </p>
        <p className="mt-2">
          No New Jersey: the MICHELIN Guide has no New Jersey selection, so the state has
          no Bib Gourmands to list.
        </p>
        <p className="mt-3">
          <a
            href="https://guide.michelin.com/us/en/new-york-state/restaurants/bib-gourmand"
            target="_blank"
            rel="noreferrer"
            className="text-accent underline"
          >
            Michelin's own list
          </a>{' '}
          is the authority.
        </p>
      </div>
    </div>
  );
}
