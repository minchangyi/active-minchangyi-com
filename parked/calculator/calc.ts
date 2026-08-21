/**
 * The maths behind the calculator. Plain functions, no React — so this file
 * can be read (and checked) on its own.
 *
 * No `eval()` anywhere. The expression is read character by character by the
 * little parser below, which only understands numbers and + - x / ( ) %.
 * That means a typo can produce a wrong answer, but never runs code.
 */

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

/**
 * Turns a number into something worth reading: thousands separators, no long
 * float tail (0.1 + 0.2 shows as 0.3, not 0.30000000000000004), and a fallback
 * to scientific notation for the very large and very small.
 */
export function format(n: number): string {
  if (!isFinite(n)) return n > 0 ? '∞' : n < 0 ? '-∞' : 'not a number';
  if (n === 0) return '0';

  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-9) return n.toExponential(6).replace(/e\+?/, 'e');

  // 12 significant digits is well inside what a double can be trusted for,
  // and it is what clears up the 0.30000000000000004 problem.
  const rounded = Number(n.toPrecision(12));
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 10 });
}

/** Money. Always two decimals, always grouped. */
export function money(n: number): string {
  if (!isFinite(n)) return '—';
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
}

/**
 * Per-unit prices get small fast — 42 cents a pound, but a fifth of a cent a
 * millilitre. Two decimals would round that to $0.00, so show more when the
 * number is small.
 */
export function unitMoney(n: number): string {
  if (!isFinite(n)) return '\u2014';
  const size = Math.abs(n);
  const digits = size >= 0.1 ? 2 : size >= 0.001 ? 4 : 6;
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Reads a number out of a text field, tolerating $ signs, commas and spaces. */
export function num(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const value = Number(cleaned);
  return isFinite(value) ? value : null;
}

// ---------------------------------------------------------------------------
// The expression parser
// ---------------------------------------------------------------------------

export type Result =
  | { ok: true; value: number }
  | { ok: false; error: string | null };

type Node = { value: number; isPercent: boolean };

/**
 * Works out what an expression comes to.
 *
 *   evaluate('12 * (3 + 4)')  ->  { ok: true, value: 84 }
 *   evaluate('50 + 10%')      ->  { ok: true, value: 55 }
 *
 * A percent on its own is just "divide by 100", so `10%` is 0.1. But written
 * after a + or a −, it means "of the thing on the left" — so `50 + 10%` is
 * 55, not 50.1. That is how a till receipt reads it, and how the calculator
 * on a phone reads it.
 *
 * An unfinished expression (`12 +`) returns ok: false with error: null —
 * nothing is wrong, you are just still typing, so the page shows nothing
 * rather than an angry message.
 */
export function evaluate(input: string): Result {
  // Accept the pretty symbols as well as the typed ones.
  const src = input
    .replace(/[×✕]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/,/g, '');

  if (src.trim() === '') return { ok: false, error: null };

  let i = 0;

  function skip() {
    while (i < src.length && /\s/.test(src[i])) i++;
  }

  function peek(): string {
    skip();
    return i < src.length ? src[i] : '';
  }

  // number | ( ... )
  function primary(): Node {
    skip();
    if (i >= src.length) throw new Incomplete();

    if (src[i] === '(') {
      i++;
      const inner = additive();
      skip();
      if (src[i] !== ')') throw new Incomplete();
      i++;
      return { value: inner.value, isPercent: false };
    }

    const start = i;
    while (i < src.length && /[0-9]/.test(src[i])) i++;
    if (src[i] === '.') {
      i++;
      while (i < src.length && /[0-9]/.test(src[i])) i++;
    }
    if (i === start) {
      // Not a number and not a bracket — a stray character.
      throw new Bad(`I don't understand "${src[i]}"`);
    }
    const value = Number(src.slice(start, i));
    if (!isFinite(value)) throw new Bad('That number is too big to work with');
    return { value, isPercent: false };
  }

  // trailing % turns 10 into 0.1
  function postfix(): Node {
    const node = primary();
    while (peek() === '%') {
      i++;
      node.value = node.value / 100;
      node.isPercent = true;
    }
    return node;
  }

  // leading - or +
  function unary(): Node {
    skip();
    if (src[i] === '-') {
      i++;
      const node = unary();
      return { value: -node.value, isPercent: node.isPercent };
    }
    if (src[i] === '+') {
      i++;
      return unary();
    }
    return postfix();
  }

  function multiplicative(): Node {
    let left = unary();
    for (;;) {
      const op = peek();
      if (op !== '*' && op !== '/') return left;
      i++;
      const right = unary();
      if (op === '/' && right.value === 0) throw new Bad("You can't divide by zero");
      left = {
        value: op === '*' ? left.value * right.value : left.value / right.value,
        isPercent: false,
      };
    }
  }

  function additive(): Node {
    let left = multiplicative();
    for (;;) {
      const op = peek();
      if (op !== '+' && op !== '-') return left;
      i++;
      const right = multiplicative();
      // "50 + 10%" means 10% *of 50*. right.value is already 0.1 here.
      const amount = right.isPercent ? left.value * right.value : right.value;
      left = {
        value: op === '+' ? left.value + amount : left.value - amount,
        isPercent: false,
      };
    }
  }

  try {
    const result = additive();
    skip();
    if (i < src.length) throw new Bad(`I don't understand "${src.slice(i)}"`);
    if (!isFinite(result.value)) return { ok: false, error: 'That is too big to work out' };
    return { ok: true, value: result.value };
  } catch (err) {
    if (err instanceof Incomplete) return { ok: false, error: null };
    if (err instanceof Bad) return { ok: false, error: err.message };
    return { ok: false, error: 'That expression did not work out' };
  }
}

/** Thrown when the expression just stops early — you are still typing. */
class Incomplete extends Error {}
/** Thrown when something is actually wrong and worth saying out loud. */
class Bad extends Error {}

// ---------------------------------------------------------------------------
// The everyday sums
// ---------------------------------------------------------------------------

export function tip(bill: number, percent: number, people: number) {
  const heads = Math.max(1, Math.round(people));
  const tipAmount = bill * (percent / 100);
  const total = bill + tipAmount;
  return {
    tipAmount,
    total,
    perPerson: total / heads,
    tipPerPerson: tipAmount / heads,
    heads,
  };
}

/** What a per-person total rounds up to, and what that makes the real tip. */
export function roundedUp(perPerson: number, heads: number, bill: number) {
  const rounded = Math.ceil(perPerson);
  const total = rounded * heads;
  return {
    perPerson: rounded,
    total,
    effectivePercent: bill > 0 ? ((total - bill) / bill) * 100 : 0,
  };
}

export function percentChange(from: number, to: number): number | null {
  if (from === 0) return null; // Nothing can be a percentage of nothing.
  return ((to - from) / Math.abs(from)) * 100;
}

export type UnitRow = { id: string; label: string; price: string; size: string };

/**
 * Price per unit for each row, with the cheapest flagged. Rows that are not
 * filled in yet come back with unit: null and are simply skipped.
 */
export function comparePrices(rows: UnitRow[]) {
  const scored = rows.map((row) => {
    const price = num(row.price);
    const size = num(row.size);
    const unit = price !== null && size !== null && size > 0 ? price / size : null;
    return { ...row, unit };
  });

  const priced = scored.filter((r) => r.unit !== null) as (UnitRow & { unit: number })[];
  if (priced.length === 0) return { rows: scored, bestId: null as string | null, saving: null };

  const best = priced.reduce((a, b) => (b.unit < a.unit ? b : a));
  const worst = priced.reduce((a, b) => (b.unit > a.unit ? b : a));

  return {
    rows: scored,
    // Only call something the winner once there is something to beat.
    bestId: priced.length > 1 && best.unit !== worst.unit ? best.id : null,
    saving:
      priced.length > 1 && worst.unit > 0 && best.unit !== worst.unit
        ? ((worst.unit - best.unit) / worst.unit) * 100
        : null,
  };
}
