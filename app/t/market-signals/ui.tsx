/** Small shared pieces for Market Signals. */
import { pct } from './format';
import type { CallKind, Tone } from './signals';

export const GREEN = 'text-emerald-700 dark:text-emerald-400';
export const RED = 'text-red-700 dark:text-red-400';

export function Change({ value }: { value: number }) {
  return (
    <span className={`whitespace-nowrap tabular-nums ${value > 0 ? GREEN : value < 0 ? RED : 'text-muted'}`}>
      {value > 0 ? '▲' : value < 0 ? '▼' : ''} {pct(value, 2)}
    </span>
  );
}

export function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-[2.25rem] rounded-lg border px-3 py-1.5 text-sm transition ${
        on ? 'border-accent bg-accent/10 font-medium text-ink' : 'border-line text-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

export const TONES: Record<Tone, string> = {
  good: `${GREEN} bg-emerald-500/10`, mixed: 'text-ink bg-ink/5', bad: `${RED} bg-red-500/10`,
};
export const Badge = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => (
  <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>
);

export function Card({ title, aside, children, className = '' }: {
  title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`card min-w-0 ${className}`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="font-semibold">{title}</h2>
        {aside && <span className="text-xs text-muted">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

export const Meter = ({ value }: { value: number }) => (
  <div className="h-1.5 w-full rounded-full bg-ink/10">
    <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
);

/** How each call looks. The shape changes with the color, so color is never the only cue. */
export const CALLS: Record<CallKind, { mark: string; text: string; tone: Tone; order: number }> = {
  buy: { mark: '▲', text: 'Buy', tone: 'good', order: 0 },
  sell: { mark: '▼', text: 'Sell', tone: 'bad', order: 1 },
  leanBuy: { mark: '△', text: 'Leaning buy', tone: 'good', order: 2 },
  wait: { mark: '●', text: 'Wait', tone: 'mixed', order: 3 },
  avoid: { mark: '✕', text: 'Avoid', tone: 'bad', order: 4 },
};
export const inkOf = (tone: Tone) => (tone === 'good' ? GREEN : tone === 'bad' ? RED : 'text-ink');

export function CallBadge({ kind, big }: { kind: CallKind; big?: boolean }) {
  const c = CALLS[kind];
  // Fresh signals are solid; everything softer is tinted.
  const solid = kind === 'buy' ? 'bg-emerald-700 text-white' : kind === 'sell' ? 'bg-red-700 text-white' : TONES[c.tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md font-semibold ${solid} ${big ? 'px-3 py-1.5 text-lg' : 'px-2 py-0.5 text-sm'}`}>
      <span aria-hidden>{c.mark}</span>{c.text}
    </span>
  );
}
