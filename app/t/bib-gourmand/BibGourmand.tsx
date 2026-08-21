'use client';

import { useMemo, useState } from 'react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import { BibMap } from './BibMap';
import {
  BIBS,
  CITIES,
  listedIn,
  mapUrl,
  matches,
  regionsIn,
  SELECTIONS,
  sortKey,
  UNCONFIRMED,
  type Bib,
  type City,
} from './bibs';

type CityFilter = City | 'All';
type RegionFilter = string | 'All' | 'New';

const REGION_LABELS: Record<string, string> = {
  All: 'All of it',
  New: 'Newly awarded',
  [UNCONFIRMED]: 'Area unconfirmed',
};

export function BibGourmand() {
  const [city, setCity] = useLocalStorage<CityFilter>('bib-gourmand:city', 'All');
  const [region, setRegion] = useLocalStorage<RegionFilter>('bib-gourmand:filter', 'All');
  const [view, setView] = useLocalStorage<'list' | 'map'>('bib-gourmand:view', 'list');
  const [query, setQuery] = useState('');

  // Region chips only make sense inside one city — Manhattan and Jung-gu do not
  // belong in the same row.
  const regions: RegionFilter[] =
    city === 'All' ? ['All', 'New'] : ['All', 'New', ...regionsIn(city)];

  const shown = useMemo(() => {
    return BIBS.filter((bib) => {
      if (city !== 'All' && bib.city !== city) return false;
      if (region === 'New' && !bib.isNew) return false;
      if (region !== 'All' && region !== 'New' && bib.region !== region) return false;
      return matches(bib, query);
    }).sort(
      (a, b) =>
        CITIES.indexOf(a.city) - CITIES.indexOf(b.city) ||
        sortKey(a.name).localeCompare(sortKey(b.name)),
    );
  }, [city, region, query]);

  const inCity = useMemo(
    () => BIBS.filter((bib) => city === 'All' || bib.city === city),
    [city],
  );

  const regionCount = (r: RegionFilter) =>
    r === 'All'
      ? inCity.length
      : r === 'New'
        ? inCity.filter((b) => b.isNew).length
        : inCity.filter((b) => b.region === r).length;

  function pickCity(next: CityFilter) {
    setCity(next);
    setRegion('All'); // "Manhattan" means nothing once you switch to Seoul.
  }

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
        {(['All', ...CITIES] as CityFilter[]).map((c) => (
          <button
            key={c}
            onClick={() => pickCity(c)}
            className={`btn !py-1 text-xs ${city === c ? 'btn-primary' : 'btn-ghost text-muted'}`}
          >
            {c === 'All' ? 'All three cities' : c}
            <span className="tabular-nums opacity-60">
              {c === 'All' ? BIBS.length : listedIn(c)}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        {regions.map((r) => (
          <button
            key={r}
            onClick={() => setRegion(r)}
            className={`btn !py-1 text-xs ${region === r ? 'btn-primary' : 'btn-ghost text-muted'}`}
          >
            {REGION_LABELS[r] ?? r}
            <span className="tabular-nums opacity-60">{regionCount(r)}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {shown.length === BIBS.length
            ? `${BIBS.length} restaurants`
            : `${shown.length} of ${BIBS.length}`}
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
            <li key={`${bib.city}:${bib.name}`}>
              <Card bib={bib} showCity={city === 'All'} />
            </li>
          ))}
        </ul>
      )}

      <Provenance />
    </div>
  );
}

function Card({ bib, showCity }: { bib: Bib; showCity: boolean }) {
  const where = bib.area ?? (bib.region === UNCONFIRMED ? null : bib.region);
  const line = [bib.cuisine, showCity ? [where, bib.city].filter(Boolean).join(', ') : where]
    .filter(Boolean)
    .join(' · ');

  return (
    <a
      href={mapUrl(bib)}
      target="_blank"
      rel="noreferrer"
      className="card flex h-full flex-col hover:border-accent"
    >
      <span className="flex items-start justify-between gap-2">
        <span className="font-medium leading-snug">
          {bib.name}
          {bib.hangul && <span className="ml-1.5 text-sm text-muted">{bib.hangul}</span>}
        </span>
        {bib.isNew && (
          <span className="shrink-0 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
            New
          </span>
        )}
        {bib.carried && (
          <span
            className="shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted"
            title="Confirmed in the previous selection, not the current one"
          >
            Older
          </span>
        )}
      </span>
      <span className="mt-1 text-sm text-muted">{line || 'Open the map to see where'}</span>
    </a>
  );
}

function Provenance() {
  return (
    <div className="card mt-10 text-sm text-muted">
      <h2 className="text-sm font-medium text-ink">Where this comes from, and what is missing</h2>
      <p className="mt-2">
        The Bib Gourmand is the Inspectors' value award — roughly two courses and a drink
        for $40 in New York, 45,000 won in Korea. Names come from reported coverage of each
        selection, so the counts are honest about being short:
      </p>
      <ul className="mt-2 space-y-1">
        {CITIES.map((c) => (
          <li key={c}>
            <span className="text-ink">{c}</span>: {listedIn(c)} of the{' '}
            {SELECTIONS[c].claimed} in {SELECTIONS[c].selection}.
          </li>
        ))}
      </ul>
      <p className="mt-2">
        Seoul and Busan are the thin ones. The Korean roster is barely reported outside the
        Guide's own site, and filling the gap with plausible-looking Korean restaurant
        names would be worse than leaving it short — so what is here is what I could
        actually source. A few Busan entries are marked <span className="text-ink">Older</span>:
        confirmed in the previous selection, not re-confirmed in the current one.
      </p>
      <p className="mt-2">
        Cuisines and neighborhoods are my own labels rather than Michelin's, and a few are
        probably wrong. The ones I could not place are filed as unconfirmed rather than
        guessed at. Every card opens a map search, which is the part that is always right.
      </p>
      <p className="mt-3">
        Michelin's own lists are the authority —{' '}
        <a
          href="https://guide.michelin.com/us/en/new-york-state/restaurants/bib-gourmand"
          target="_blank"
          rel="noreferrer"
          className="text-accent underline"
        >
          New York
        </a>{' '}
        and{' '}
        <a
          href="https://guide.michelin.com/kr/en/restaurants/bib-gourmand"
          target="_blank"
          rel="noreferrer"
          className="text-accent underline"
        >
          Korea
        </a>
        .
      </p>
    </div>
  );
}
