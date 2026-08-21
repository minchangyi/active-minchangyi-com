/**
 * The cleaning brain for Paste Cleaner.
 *
 * Plain functions, no React, so it can be read and tested on its own.
 *
 * The rule that keeps this tool honest: anything that repairs damage runs by
 * default, anything that is a judgment call starts switched off. An em dash is
 * usually there because someone meant it — a non-breaking space never is.
 *
 * Invisible characters are written as \u escapes throughout. Pasting the real
 * character into the source would make this file lie about itself.
 */

export type FixId =
  | 'invisibles'
  | 'spaces'
  | 'quotes'
  | 'dehyphenate'
  | 'unwrap'
  | 'doubleSpaces'
  | 'trailing'
  | 'blankLines'
  | 'bullets'
  | 'dashes'
  | 'ellipsis';

export type Fix = {
  id: FixId;
  label: string;
  /** One line explaining what it touches, shown next to the switch. */
  hint: string;
  /** Whether it starts switched on. */
  on: boolean;
  run: (text: string) => Change;
};

export type Change = { text: string; count: number };

/** A replace that also counts how many times it fired. */
function sub(text: string, pattern: RegExp, replacer: (...groups: string[]) => string): Change {
  let count = 0;
  const out = text.replace(pattern, (...args) => {
    count += 1;
    // replace() hands us: match, ...groups, offset, whole string.
    return replacer(...(args.slice(0, -2) as string[]));
  });
  return { text: out, count };
}

/** Characters that take up no width and break layouts you cannot see. */
const INVISIBLE = /[\u200B\u200C\u200D\u2060\uFEFF\u00AD\u180E]/g;

/** Every space that is not a plain space. */
const ODD_SPACE = /[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g;

const QUOTES: Record<string, string> = {
  '“': '"', '”': '"', '„': '"', '‟': '"',
  '«': '"', '»': '"', '″': '"',
  '‘': "'", '’': "'", '‚': "'", '‛': "'", '′': "'",
};
const QUOTE_RE = new RegExp(`[${Object.keys(QUOTES).join('')}]`, 'g');

export const FIXES: Fix[] = [
  {
    id: 'invisibles',
    label: 'Remove invisible characters',
    hint: 'Zero-width spaces, soft hyphens, byte-order marks.',
    on: true,
    run: (t) => sub(t, INVISIBLE, () => ''),
  },
  {
    id: 'spaces',
    label: 'Normalise odd spaces',
    hint: 'Non-breaking, thin and full-width spaces become ordinary ones.',
    on: true,
    run: (t) => sub(t, ODD_SPACE, () => ' '),
  },
  {
    id: 'quotes',
    label: 'Straighten quotes',
    hint: 'Curly quotes, guillemets and primes become straight ones.',
    on: true,
    run: (t) => sub(t, QUOTE_RE, (m) => QUOTES[m]),
  },
  {
    id: 'dehyphenate',
    label: 'Rejoin hyphenated line breaks',
    hint: 'The "manage- / ment" split that PDF columns leave behind.',
    on: true,
    run: (t) => sub(t, /(\p{Ll})-\n(\p{Ll})/gu, (_m, a, b) => `${a}${b}`),
  },
  {
    id: 'doubleSpaces',
    label: 'Collapse repeated spaces',
    hint: 'Two or more spaces mid-line become one. Indentation is left alone.',
    on: true,
    run: (t) => sub(t, /(\S) {2,}/g, (_m, a) => `${a} `),
  },
  {
    id: 'trailing',
    label: 'Trim trailing spaces',
    hint: 'Whitespace hanging off the end of a line.',
    on: true,
    run: (t) => sub(t, /[ \t]+$/gm, () => ''),
  },
  {
    id: 'blankLines',
    label: 'Collapse runs of blank lines',
    hint: 'Three or more line breaks in a row become one blank line.',
    on: true,
    run: (t) => sub(t, /\n{3,}/g, () => '\n\n'),
  },
  {
    id: 'unwrap',
    label: 'Unwrap mid-sentence line breaks',
    hint: 'Judgment call: joins a line that clearly continues the one above.',
    on: false,
    run: (t) =>
      sub(
        t,
        /([^\n.!?:;"'’)\]])[ \t]*\n(?![ \t]*\n)[ \t]*(\p{Ll})/gu,
        (_m, a, b) => `${a} ${b}`,
      ),
  },
  {
    id: 'bullets',
    label: 'Turn bullet glyphs into dashes',
    hint: 'Judgment call: a bullet at the start of a line becomes "- ".',
    on: false,
    run: (t) => sub(t, /^[ \t]*[•▪●◦·‣⁃][ \t]*/gm, () => '- '),
  },
  {
    id: 'dashes',
    label: 'Flatten dashes',
    hint: 'Judgment call: em and en dashes become hyphens. Usually intentional.',
    on: false,
    run: (t) => sub(t, /[—–‒−]/g, () => '-'),
  },
  {
    id: 'ellipsis',
    label: 'Split the ellipsis character',
    hint: 'Judgment call: a single … becomes three full stops.',
    on: false,
    run: (t) => sub(t, /…/g, () => '...'),
  },
];

export const DEFAULT_ENABLED: Record<FixId, boolean> = FIXES.reduce(
  (acc, fix) => ({ ...acc, [fix.id]: fix.on }),
  {} as Record<FixId, boolean>,
);

export type CleanResult = {
  output: string;
  /** How many times each enabled fix fired. */
  counts: Record<string, number>;
  total: number;
};

/**
 * Runs the enabled fixes in order. Windows line endings are always squared
 * away first — nobody has ever wanted a stray carriage return.
 */
export function clean(input: string, enabled: Record<string, boolean>): CleanResult {
  let text = input.replace(/\r\n?/g, '\n');
  const counts: Record<string, number> = {};
  let total = 0;

  for (const fix of FIXES) {
    if (!enabled[fix.id]) {
      counts[fix.id] = 0;
      continue;
    }
    const result = fix.run(text);
    text = result.text;
    counts[fix.id] = result.count;
    total += result.count;
  }

  return { output: text.trim(), counts, total };
}

// ---------------------------------------------------------------------------
// Showing the invisible characters, which is the part worth the whole tool.
// ---------------------------------------------------------------------------

const NAMES: Record<string, string> = {
  '\u00A0': 'NBSP', '\u202F': 'NNBSP', '\u2007': 'FIGSP', '\u2009': 'THINSP',
  '\u2002': 'ENSP', '\u2003': 'EMSP', '\u3000': 'IDSP', '\u1680': 'OGSP',
  '\u2000': 'ENQ', '\u2001': 'EMQ', '\u2004': 'SP/3', '\u2005': 'SP/4',
  '\u2006': 'SP/6', '\u2008': 'PUNCSP', '\u200A': 'HAIRSP', '\u205F': 'MMSP',
  '\u200B': 'ZWSP', '\u200C': 'ZWNJ', '\u200D': 'ZWJ', '\u2060': 'WJ',
  '\uFEFF': 'BOM', '\u00AD': 'SHY', '\u180E': 'MVS', '\t': 'TAB',
};
const NAMED_RE = new RegExp(`([${Object.keys(NAMES).join('')}])`, 'g');

export type Segment = { text: string; label: string | null };

/** Splits text into ordinary runs and individually labelled invisible characters. */
export function reveal(text: string): Segment[] {
  return text
    .split(NAMED_RE)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, label: NAMES[part] ?? null }));
}

/** How many genuinely invisible characters are hiding in there (tabs don't count). */
export function countHidden(text: string): number {
  return (text.match(NAMED_RE) ?? []).filter((c) => c !== '\t').length;
}

/** A deliberately grubby sample: every default fix has something to do here. */
export const SAMPLE =
  'The \u201Cquarterly\u201D report \u2014 which the manage-\nment team signed off on \u2014 is\u00A0 ready. \n\n\n' +
  '\u2022 It\u2019s\u200B late by two weeks.   \n\u2022 Nobody\u2019s happy about\nthat.\n';
