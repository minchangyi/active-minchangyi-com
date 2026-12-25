import type { Frame, RawBar, StrategyId } from './signals';
import type { Show } from './Chart';

export type Quote = {
  id: string; name: string; symbol: string; home?: string; currency: string;
  price: number; prev: number; changePct: number; asOf: string; open: boolean;
  ma100: number;
  kind?: 'index';
  /** Shares or coins in existence, in billions. Missing for indexes and funds. */
  shares?: number;
  /** The last few daily bars, so an open page can update without reloading the history. */
  tail: RawBar[];
};
export type Index = {
  generated: string; watch: Quote[]; indices: Quote[]; macro: Quote[];
  cryptoFearGreed: { value: number; label: string; date: string } | null; failed: string[];
};
/** The news summary Claude writes each morning (market/brief.mjs). `day` is the New York date. */
export type Brief = { day: string; lead: string; points: { theme: string; text: string }[]; sources: string[] };
export type Prefs = {
  /** Missing on settings saved before December 25, 2026. */
  v?: number;
  id: string; strategy: StrategyId; frame: Frame; show: Show;
  /** Months of history on the chart; 0 for all of it. */
  months: number;
  mood: string; account: string; risk: string;
};
