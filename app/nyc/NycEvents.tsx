'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSyncedState } from '@/lib/sync';
import { EventMap } from './EventMap';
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
  const [view, setView] = useState<'list' | 'map'>('list');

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
        <div className="mb-6 border-l-2 border-l-amber-500 pl-4">
          <p className="text-sm text-muted">
            This list was last refreshed {staleDays} days ago, so treat the dates as a
            starting point. Ask Claude to <em>refresh the events in app/nyc/events.ts</em>.
          </p>
        </div>
      )}

      {/* ---- Filters. Sticky, because on a 183-item list the controls are
             useless if you have to scroll back up to reach them. ---- */}
      <div className="sticky top-0 z-20 -mx-5 space-y-3 border-b border-line bg-bg/85 px-5 pb-4 pt-3 backdrop-blur-md">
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

          {/* Same filters, two ways of looking at the result. */}
          <span className="mx-1 hidden w-px self-stretch bg-line sm:block" aria-hidden />
          <Toggle on={view === 'list'} onClick={() => setView('list')}>
            List
          </Toggle>
          <Toggle on={view === 'map'} onClick={() => setView('map')}>
            Map
          </Toggle>
        </div>

        <p className="text-xs text-muted">
          {visible.length} coming up
          {hiddenCount > 0 && ` · ${hiddenCount} filtered out`} · refreshed{' '}
          {shortDate(LAST_UPDATED)}
        </p>
      </div>

      {/* ---- The list, or the same events on a map ---- */}
      {visible.length === 0 ? (
        <p className="mt-10 text-muted">
          Nothing matches those filters. Loosen one, or the list needs a refresh.
        </p>
      ) : view === 'map' ? (
        <EventMap events={visible} />
      ) : (
        <>
          {onNow.length > 0 && (
            <Section title="On now" first>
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

          {months.map(([month, list], i) => (
            <Section key={month} title={month} first={i === 0 && onNow.length === 0}>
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

/**
 * The month heading is the only structural break in the list — no cards, no
 * boxes. A rule above it and a lot of air is enough to say "new section",
 * which leaves the event names as the strongest thing on the page.
 */
function Section({
  title,
  children,
  first,
}: {
  title: string;
  children: React.ReactNode;
  first?: boolean;
}) {
  return (
    <section
      className={
        first ? 'mt-6' : 'mt-14 border-t border-line pt-5'
      }
    >
      <h2 className="text-sm font-medium tracking-tight text-muted">{title}</h2>
      <div className="mt-1">{children}</div>
    </section>
  );
}

/**
 * One event, as a line of type rather than a card.
 *
 * The date sits in a fixed column so dates line up all the way down the page —
 * that alignment is what makes 183 rows scannable. Everything else is a single
 * measure of text capped at a readable line length. The only colour is the
 * accent on a link and on a genuinely urgent date.
 */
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
  const urgent = Boolean(soon) || closing;

  return (
    <article className="group grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 border-b border-line py-5 sm:grid-cols-[7.5rem_1fr_auto]">
      {/* Date column */}
      <div className="sm:text-right">
        <div
          className={`text-sm tabular-nums ${urgent ? 'text-accent' : 'text-muted'}`}
        >
          {dateLabel(event, today)}
        </div>
        {(soon || closing) && (
          <div className="text-xs text-accent sm:mt-0.5">
            {closing ? 'closing soon' : soon}
          </div>
        )}
        {event.approx && (
          <div className="text-xs text-muted sm:mt-0.5">date to confirm</div>
        )}
      </div>

      {/* The event itself */}
      <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1">
        <h3 className="text-[1.0625rem] font-medium leading-snug tracking-tight">
          {event.pick && (
            <span aria-label="pick" className="text-accent">
              ◆{' '}
            </span>
          )}
          {event.url ? (
            <a
              href={event.url}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-transparent underline-offset-2 transition hover:decoration-current"
            >
              {event.name}
            </a>
          ) : (
            event.name
          )}
        </h3>

        <p className="mt-1.5 max-w-[62ch] text-sm leading-relaxed text-muted">
          <span className="text-ink/70">{event.where}</span> — {event.note}
        </p>

        <p className="mt-1.5 text-[0.6875rem] uppercase tracking-[0.08em] text-muted">
          {CATEGORY_LABELS[event.category]} · {AREA_LABELS[event.area]}
          {event.cost ? ` · ${event.cost}` : ''}
        </p>
      </div>

      {/* Save. Faint until you hover the row or it's already saved. */}
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={saved}
        aria-label={saved ? `Unsave ${event.name}` : `Save ${event.name}`}
        className={`col-start-2 row-start-1 justify-self-end self-start pt-0.5 text-lg leading-none transition sm:col-start-3 ${
          saved
            ? 'text-accent'
            : 'text-muted/40 hover:text-ink group-hover:text-muted'
        }`}
      >
        {saved ? '★' : '☆'}
      </button>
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
