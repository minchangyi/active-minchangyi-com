/**
 * Shapes and storage keys shared between tools.
 *
 * Keeping them here means the Start Page can read the Decision Log's data
 * without either tool reaching into the other's folder.
 *
 * The keys become Firestore document names. Don't rename one after you've
 * used it or the old data becomes unreachable.
 */

export const KEYS = {
  decisions: 'decisions',
  prompts: 'prompts',
  weekFocus: 'week-focus',
} as const;

// --- Decision Log ----------------------------------------------------------

export type Decision = {
  id: string;
  /** When it was made (milliseconds). */
  createdAt: number;
  /** Short label: "Named the math app Math with Newt" */
  title: string;
  /** Why — the reasoning you'll have forgotten in six months. */
  because: string;
  /** What you considered and didn't pick. */
  rejected: string;
  /** What you expect to happen. This is what makes the review meaningful. */
  expecting: string;
  /** Filled in later, when it comes back around. */
  outcome?: string;
  reviewedAt?: number;
};

// --- Prompt Library --------------------------------------------------------

export type Prompt = {
  id: string;
  title: string;
  /** Body text. Anything in {{double braces}} becomes a fill-in box. */
  body: string;
  tags: string[];
  createdAt: number;
  lastUsedAt?: number;
  useCount: number;
};

// --- Start Page ------------------------------------------------------------

export type FocusItem = {
  id: string;
  text: string;
  done: boolean;
};

// --- Small shared helpers --------------------------------------------------

/** Good-enough unique id. No library needed. */
export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/** "3 days ago", "in 2 months" — friendlier than a raw date. */
export function relativeTime(ms: number): string {
  const diff = ms - Date.now();
  const abs = Math.abs(diff);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000000],
    ['month', 2592000000],
    ['week', 604800000],
    ['day', 86400000],
    ['hour', 3600000],
    ['minute', 60000],
  ];
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, size] of units) {
    if (abs >= size) return rtf.format(Math.round(diff / size), unit);
  }
  return 'just now';
}

export function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
