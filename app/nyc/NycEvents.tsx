'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSyncedState } from '@/lib/sync';
import {
  AREA_LABELS,
  CATEGORY_LABELS,
  EVENTS,
  LAST_UPDATED,
  type EventArea,
  type EventCategory,
  type NycEvent,
} from './events';

/* -------------------------------------------------------------------------
 * Dates, the boring-on-purpose way
 *
 * Everything is a 'YYYY-MM-DD' string, so comparing two dates is just
 * comparing two strings. No Date maths, no timezone bugs, no "this event
 * shows up a day early in the summer".
 * ---------------------------------------------------------------------- */

function todayString(): string {
  const now = new Date();
  const m = `${now.getMonth() + 1}`.padStart(2, '0');
  const d = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Parsed as UTC so the displayed weekday never shifts. */
function parts(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return { y, m, d, weekday: DAY_NAMES[date.getUTCDay()], time: date.getTime() };
}

function shortDate(iso: string) {
  const p = parts(iso);
  return `${p.weekday} ${MONTH_NAMES[p.m - 1].slice(0, 3)} ${p.d}`;
}

function monthKey(iso: string) {
  const p = parts(iso);
  return `${MONTH_NAMES[p.m - 1]} ${p.y}`;
}

function daysBetween(fromIso: string, toIso: string) {
  return Math.round((parts(toIso).time - parts(fromIso).time) / 86_400_000);
}

/**
 * "Fri Sep 26", "Sep 17 – 27" for a run, or "through Oct 18" once it's already
 * open — at which point the start date has stopped being useful information.
 */
function dateLabel(ev: NycEvent, today: string) {
  if (!ev.end || ev.end === ev.start) return shortDate(ev.start);
  if (ev.start <= today) {
    const b = parts(ev.end);
    return `through ${MONTH_NAMES[b.m - 1].slice(0, 3)} ${b.d}`;
  }
  const a = parts(ev.start);
  const b = parts(ev.end);
  const left = `${MONTH_NAMES[a.m - 1].slice(0, 3)} ${a.d}`;
  const right =
    a.m === b.m ? `${b.d}` : `${MONTH_NAMES[b.m - 1].slice(0, 3)} ${b.d}`;
  return `${left} – ${right}`;
}

/** "today", "tomorrow", "in 5 days" — only for things close enough to matter. */
function countdown(ev: NycEvent, today: string): string | null {
  // Something already open doesn't "start" today, whatever its start date says.
  if (ev.end && ev.start <= today) return null;
  const days = daysBetween(today, ev.start);
  if (days < 0) return null;
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days <= 14) return `in ${days} days`;
  return null;
}

function isOnNow(ev: NycEvent, today: string) {
  return Boolean(ev.end) && ev.start <= today && today <= (ev.end as string);
}

function isPast(ev: NycEvent, today: string) {
  return (ev.end ?? ev.start) < today;
}

/** Closing within a fortnight and already running — the "go now" nudge. */
function closingSoon(ev: NycEvent, today: string) {
  if (!ev.end || !isOnNow(ev, today)) return false;
  return daysBetween(today, ev.end) <= 14;
}

/* -------------------------------------------------------------------------
 * The page
 * ---------------------------------------------------------------------- */

type CategoryFilter = EventCategory | 'all';
type AreaFilter = EventArea | 'all';

export function NycEvents() {
  // Rendered on the server at build time, so "today" has to wait for the
  // browser. Until it arrives we render nothing rather than a wrong list.
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(todayString()), []);

  const [saved, setSaved, sync] = useSyncedState<string[]>('nyc-saved', []);
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [area, setArea] = useState<AreaFilter>('all');
  const [picksOnly, setPicksOnly] = useState(false);
  const [freeOnly, setFreeOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);

  function toggleSaved(id: string) {
    setSaved((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const upcoming = useMemo(() => {
    if (!today) return [];
    return EVENTS.filter((e) => !isPast(e, today)).sort((a, b) =>
      a.start === b.start ? a.name.localeCompare(b.name) : a.start.localeCompare(b.start)
    );
  }, [today]);

  const visible = useMemo(
    () =>
      upcoming.filter((e) => {
        if (category !== 'all' && e.category !== category) return false;
        if (area !== 'all' && e.area !== area) return false;
        if (picksOnly && !e.pick) return false;
        if (freeOnly && !e.free) return false;
        if (savedOnly && !saved.includes(e.id)) return false;
        return true;
      }),
    [upcoming, category, area, picksOnly, freeOnly, savedOnly, saved]
  );

  // Anything already running gets pulled to the top, then everything else
  // falls into month buckets.
  const { onNow, months } = useMemo(() => {
    if (!today) return { onNow: [] as NycEvent[], months: [] as [string, NycEvent[]][] };
    const running: NycEvent[] = [];
    const rest: NycEvent[] = [];
    for (const e of visible) (isOnNow(e, today) ? running : rest).push(e);

    // Things already open sort by when they CLOSE, not when they opened —
    // the only useful question about a running show is how long you have left.
    running.sort((a, b) => (a.end as string).localeCompare(b.end as string));

    const buckets = new Map<string, NycEvent[]>();
    for (const e of rest) {
      const key = monthKey(e.start);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push(e);
    }
    return { onNow: running, months: [...buckets.entries()] };
  }, [visible, today]);

  const staleDays = today ? daysBetween(LAST_UPDATED, today) : 0;
  const hiddenCount = upcoming.length - visible.length;

  if (!today || !sync.loaded) {
    return <p className="text-muted">Loading…</p>;
  }

  return (
    <div>
      {staleDays > 45 && (
        <div className="card mb-6 border-l-4 !border-l-amber-500">
          <p className="text-sm">
            This list was last refreshed {staleDays} days ago, so treat the dates as a
            starting point. Ask Claude to <em>refresh the events in app/nyc/events.ts</em>.
          </p>
        </div>
      )}

      {/* ---- Filters ---- */}
      <div className="space-y-3">
        <ChipRow
          label="What"
          options={[
            { value: 'all', label: 'Everything' },
            ...(Object.keys(CATEGORY_LABELS) as EventCategory[]).map((c) => ({
              value: c,
              label: CATEGORY_LABELS[c],
            })),
          ]}
          value={category}
          onChange={(v) => setCategory(v as CategoryFilter)}
        />
        <ChipRow
          label="Where"
          options={[
            { value: 'all', label: 'Anywhere' },
            ...(Object.keys(AREA_LABELS) as EventArea[]).map((a) => ({
              value: a,
              label: AREA_LABELS[a],
            })),
          ]}
          value={area}
          onChange={(v) => setArea(v as AreaFilter)}
        />
        <div className="flex flex-wrap gap-2">
          <Toggle on={picksOnly} onClick={() => setPicksOnly((v) => !v)}>
            ◆ Picks only
          </Toggle>
          <Toggle on={freeOnly} onClick={() => setFreeOnly((v) => !v)}>
            Free
          </Toggle>
          <Toggle on={savedOnly} onClick={() => setSavedOnly((v) => !v)}>
            ★ Saved{saved.length > 0 ? ` (${saved.length})` : ''}
          </Toggle>
        </div>
      </div>

      <p className="mt-5 text-sm text-muted">
        {visible.length} coming up
        {hiddenCount > 0 && ` · ${hiddenCount} filtered out`} · list refreshed{' '}
        {shortDate(LAST_UPDATED)}
      </p>

      {/* ---- The list ---- */}
      {visible.length === 0 ? (
        <p className="mt-10 text-muted">
          Nothing matches those filters. Loosen one, or the list needs a refresh.
        </p>
      ) : (
        <>
          {onNow.length > 0 && (
            <Section title="On now">
              {onNow.map((e) => (
                <EventRow
                  key={e.id}
                  event={e}
                  today={today}
                  saved={saved.includes(e.id)}
                  onToggle={() => toggleSaved(e.id)}
                />
              ))}
            </Section>
          )}

          {months.map(([month, list]) => (
            <Section key={month} title={month}>
              {list.map((e) => (
                <EventRow
                  key={e.id}
                  event={e}
                  today={today}
                  saved={saved.includes(e.id)}
                  onToggle={() => toggleSaved(e.id)}
                />
              ))}
            </Section>
          ))}
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------
 * Pieces
 * ---------------------------------------------------------------------- */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">
        {title}
      </h2>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function EventRow({
  event,
  today,
  saved,
  onToggle,
}: {
  event: NycEvent;
  today: string;
  saved: boolean;
  onToggle: () => void;
}) {
  const soon = countdown(event, today);
  const closing = closingSoon(event, today);

  return (
    <article className="card">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="font-medium tabular-nums">{dateLabel(event, today)}</span>
            {soon && <Badge tone="accent">{soon}</Badge>}
            {closing && <Badge tone="warn">closing soon</Badge>}
            {event.approx && <Badge>date to confirm</Badge>}
          </div>

          <h3 className="mt-1.5 font-medium">
            {event.pick && <span aria-label="pick">◆ </span>}
            {event.url ? (
              <a
                href={event.url}
                target="_blank"
                rel="noreferrer"
                className="hover:text-accent"
              >
                {event.name}
              </a>
            ) : (
              event.name
            )}
          </h3>

          <p className="mt-1 text-sm text-muted">{event.where}</p>
          <p className="mt-2 text-sm">{event.note}</p>

          <p className="mt-2 text-xs uppercase tracking-wide text-muted">
            {CATEGORY_LABELS[event.category]} · {AREA_LABELS[event.area]}
            {event.cost ? ` · ${event.cost}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-pressed={saved}
          aria-label={saved ? `Unsave ${event.name}` : `Save ${event.name}`}
          className={`shrink-0 rounded-lg px-2 py-1 text-lg leading-none transition ${
            saved ? 'text-accent' : 'text-muted hover:text-ink'
          }`}
        >
          {saved ? '★' : '☆'}
        </button>
      </div>
    </article>
  );
}

function ChipRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-12 shrink-0 text-xs uppercase tracking-widest text-muted">
        {label}
      </span>
      {options.map((o) => (
        <Toggle key={o.value} on={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </Toggle>
      ))}
    </div>
  );
}

function Toggle({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-3 py-1 text-sm transition ${
        on
          ? 'border-accent bg-accent text-white'
          : 'border-line text-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

function Badge({
  children,
  tone = 'plain',
}: {
  children: React.ReactNode;
  tone?: 'plain' | 'accent' | 'warn';
}) {
  const styles =
    tone === 'accent'
      ? 'border-accent text-accent'
      : tone === 'warn'
        ? 'border-amber-500 text-amber-600 dark:text-amber-400'
        : 'border-line text-muted';
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[11px] uppercase tracking-wide ${styles}`}
    >
      {children}
    </span>
  );
}
