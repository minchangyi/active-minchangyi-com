'use client';

import { useMemo } from 'react';
import { day } from './format';
import { fearGreed, moodLabel, type Bar, type MacroRead } from './signals';
import type { Index, Quote } from './types';
import { Badge, Card, Change, Meter, Pick } from './ui';

const MOODS: [string, string][] = [
  ['kospi', 'KOSPI'], ['kosdaq', 'KOSDAQ'], ['nasdaq', 'Nasdaq'], ['sp500', 'S&P 500'], ['dow', 'Dow'], ['btc', 'Bitcoin'],
];

/** Half-circle dial, 0 to 100. */
function Dial({ value }: { value: number }) {
  const point = (v: number, r: number) => {
    const a = Math.PI * (1 - v / 100);
    return `${(100 + r * Math.cos(a)).toFixed(1)} ${(96 - r * Math.sin(a)).toFixed(1)}`;
  };
  // Blue (fear) to orange (greed) through gray: the same scale as the daily bars below it.
  const zones: [number, number, string][] = [[0, 25, MOOD[0]], [25, 45, MOOD[1]], [45, 55, MOOD[2]], [55, 75, MOOD[3]], [75, 100, MOOD[4]]];
  return (
    <svg viewBox="0 0 200 112" className="w-full max-w-[15rem]" role="img" aria-label={`${value} out of 100, ${moodLabel(value)}`}>
      {zones.map(([a, b, cls]) => (
        <path key={a} d={`M${point(a + 0.6, 82)}A82 82 0 0 1 ${point(b - 0.6, 82)}`} fill="none" strokeWidth={13} className={cls.split(' ').map((c) => c.replace('fill-', 'stroke-')).join(' ')} />
      ))}
      <circle cx={point(value, 82).split(' ')[0]} cy={point(value, 82).split(' ')[1]} r={8} strokeWidth={3} className="fill-ink stroke-surface" />
      <text x={100} y={88} textAnchor="middle" className="fill-ink text-[38px] font-semibold tabular-nums">{value}</text>
      <text x={18} y={110} textAnchor="middle" className="fill-muted text-[10px]">Fear</text>
      <text x={182} y={110} textAnchor="middle" className="fill-muted text-[10px]">Greed</text>
    </svg>
  );
}
// Full class names, with fill- and stroke- both listed so Tailwind generates them:
// stroke-[#2563c4] stroke-[#86b0ea] stroke-[#b8b5b0] stroke-[#f0a585] stroke-[#d9531e]
// dark:stroke-[#4b8fe8] dark:stroke-[#2f5688] dark:stroke-[#5a5a60] dark:stroke-[#8a4a30] dark:stroke-[#e76624]
const MOOD = [
  'fill-[#2563c4] dark:fill-[#4b8fe8]', 'fill-[#86b0ea] dark:fill-[#2f5688]', 'fill-[#b8b5b0] dark:fill-[#5a5a60]',
  'fill-[#f0a585] dark:fill-[#8a4a30]', 'fill-[#d9531e] dark:fill-[#e76624]',
];
const moodClass = (v: number) => MOOD[v < 25 ? 0 : v < 45 ? 1 : v <= 55 ? 2 : v <= 75 ? 3 : 4];

export function Market({ index, macro, moodId, moodBars, moodFailed, onMood }: {
  index: Index; macro: { q: Quote; value: string; read: MacroRead }[];
  moodId: string; moodBars: Bar[] | undefined; moodFailed: boolean; onMood: (id: string) => void;
}) {
  const mood = useMemo(() => (moodBars ? fearGreed(moodBars) : null), [moodBars]);
  return (
    <>
      <Card title="Market backdrop" aside={index.macro.length ? 'Same for every stock' : undefined}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {macro.map(({ q, value, read }) => (
            <div key={q.id} className="rounded-lg border border-line p-3">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted">{q.name}</span><Badge tone={read.tone}>{read.tag}</Badge>
              </div>
              <p className="mt-1 text-xl font-semibold tabular-nums">{value} <span className="text-xs font-normal"><Change value={q.changePct} /></span></p>
              <p className="mt-1 text-xs text-muted">{read.note}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(5.25rem,1fr))] gap-2 sm:gap-3">
          {/* Skip any index that already has its own row in the list. */}
          {[...index.indices.filter((q) => !index.watch.some((w) => w.symbol === q.symbol)), ...index.macro.filter((m) => m.id === 'usdkrw')].map((q) => (
            <div key={q.id} className="rounded-lg border border-line p-2 sm:p-3">
              <p className="text-sm text-muted">{q.name}</p>
              <p className="text-sm font-semibold tabular-nums sm:text-base">{q.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              <p className="text-xs"><Change value={q.changePct} /></p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Fear and greed" aside={mood?.length ? `Through ${day(mood[mood.length - 1].d, true)}` : undefined}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Market">
          {MOODS.map(([id, name]) => <Pick key={id} on={id === moodId} onClick={() => onMood(id)}>{name}</Pick>)}
        </div>
        {!mood?.length ? (
          <p className="mt-4 text-sm text-muted">{moodFailed ? 'Couldn’t load this market. Press Refresh to try again.' : 'Loading…'}</p>
        ) : (
          <MoodView mood={mood} crypto={moodId === 'btc' ? index.cryptoFearGreed : null} />
        )}
      </Card>

    </>
  );
}

function MoodView({ mood, crypto }: { mood: ReturnType<typeof fearGreed>; crypto: Index['cryptoFearGreed'] }) {
  const t = mood[mood.length - 1];
  const past = (n: number) => mood[mood.length - 1 - n];
  const month = mood.slice(-30);
  const marks: [string, number][] = [['Day before', 1], ['Week ago', 5], ['Month ago', 21], ['Year ago', 251]];
  return (
    <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Dial value={t.value} />
          <p className="text-xl font-semibold">{moodLabel(t.value)}</p>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {marks.map(([name, n]) => past(n) && (
            <div key={name} className="rounded-lg border border-line p-2.5">
              <dt className="text-xs text-muted">{name}</dt>
              <dd className="font-semibold tabular-nums">{past(n).value}</dd>
              <dd className="text-xs text-muted">{moodLabel(past(n).value)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div>
        <ul className="space-y-2.5 text-sm">
          {t.parts.map((x) => (
            <li key={x.name}>
              <div className="flex justify-between"><span className="text-muted">{x.name}</span><span className="tabular-nums">{x.value}</span></div>
              <div className="mt-1"><Meter value={x.value} /></div>
            </li>
          ))}
        </ul>
      </div>
      <div className="lg:col-span-2">
        <p className="mb-2 text-sm text-muted">Last 30 sessions</p>
        <div className="flex h-24 items-end gap-0.5">
          {month.map((m) => (
            <svg key={m.d} className="h-full min-w-0 flex-1" preserveAspectRatio="none" viewBox="0 0 10 100" role="img" aria-label={`${day(m.d)}: ${m.value}, ${moodLabel(m.value)}`}>
              <title>{`${day(m.d)}: ${m.value}, ${moodLabel(m.value)}`}</title>
              <rect width="10" height="100" fill="transparent" />
              <rect width="10" height={Math.max(2, m.value)} y={100 - Math.max(2, m.value)} className={moodClass(m.value)} />
            </svg>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span>{day(month[0].d)}</span>
          <span className="tabular-nums">Low {Math.min(...month.map((m) => m.value))}, high {Math.max(...month.map((m) => m.value))}</span>
          <span>{day(t.d)}</span>
        </div>
        <p className="mt-4 text-xs text-muted">
          My own version, worked out from prices alone, so it won&rsquo;t match CNN&rsquo;s index. Each part is scored 0 (fear) to 100
          (greed), mostly against its own past five years, then averaged.
          {crypto && ` The published crypto index reads ${crypto.value} (${crypto.label.toLowerCase()}).`}
        </p>
      </div>
    </div>
  );
}
