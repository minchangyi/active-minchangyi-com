/**
 * The conversion brain for Unit Scratchpad.
 *
 * Kept in its own file (not inside the page) so it is plain logic with no
 * React in it. That makes it easy to read, easy to fix, and easy to test.
 */

type Dimension = 'length' | 'mass' | 'volume' | 'temperature';

type UnitDef = {
  /** All the ways someone might type this unit. */
  names: string[];
  /** Nice label shown in the results. */
  label: string;
  dimension: Dimension;
  /** How many base units one of these is. Base: metre, gram, litre. */
  perBase?: number;
};

const UNITS: UnitDef[] = [
  // length — base: metre
  { names: ['mm', 'millimeter', 'millimeters', 'millimetre'], label: 'millimeters', dimension: 'length', perBase: 0.001 },
  { names: ['cm', 'centimeter', 'centimeters', 'centimetre'], label: 'centimeters', dimension: 'length', perBase: 0.01 },
  { names: ['m', 'meter', 'meters', 'metre', 'metres'], label: 'meters', dimension: 'length', perBase: 1 },
  { names: ['km', 'kilometer', 'kilometers', 'kilometre'], label: 'kilometers', dimension: 'length', perBase: 1000 },
  { names: ['in', 'inch', 'inches', '"'], label: 'inches', dimension: 'length', perBase: 0.0254 },
  { names: ['ft', 'foot', 'feet', "'"], label: 'feet', dimension: 'length', perBase: 0.3048 },
  { names: ['yd', 'yard', 'yards'], label: 'yards', dimension: 'length', perBase: 0.9144 },
  { names: ['mi', 'mile', 'miles'], label: 'miles', dimension: 'length', perBase: 1609.344 },

  // mass — base: gram
  { names: ['mg', 'milligram', 'milligrams'], label: 'milligrams', dimension: 'mass', perBase: 0.001 },
  { names: ['g', 'gram', 'grams'], label: 'grams', dimension: 'mass', perBase: 1 },
  { names: ['kg', 'kilo', 'kilos', 'kilogram', 'kilograms'], label: 'kilograms', dimension: 'mass', perBase: 1000 },
  { names: ['oz', 'ounce', 'ounces'], label: 'ounces', dimension: 'mass', perBase: 28.349523125 },
  { names: ['lb', 'lbs', 'pound', 'pounds'], label: 'pounds', dimension: 'mass', perBase: 453.59237 },
  { names: ['st', 'stone', 'stones'], label: 'stone', dimension: 'mass', perBase: 6350.29318 },

  // volume — base: litre
  { names: ['ml', 'milliliter', 'milliliters', 'millilitre'], label: 'milliliters', dimension: 'volume', perBase: 0.001 },
  { names: ['l', 'liter', 'liters', 'litre', 'litres'], label: 'liters', dimension: 'volume', perBase: 1 },
  { names: ['tsp', 'teaspoon', 'teaspoons'], label: 'teaspoons', dimension: 'volume', perBase: 0.00492892159375 },
  { names: ['tbsp', 'tablespoon', 'tablespoons'], label: 'tablespoons', dimension: 'volume', perBase: 0.01478676478125 },
  { names: ['floz', 'fl oz', 'fluid ounce', 'fluid ounces'], label: 'fluid ounces', dimension: 'volume', perBase: 0.0295735295625 },
  { names: ['cup', 'cups'], label: 'cups', dimension: 'volume', perBase: 0.2365882365 },
  { names: ['pt', 'pint', 'pints'], label: 'pints', dimension: 'volume', perBase: 0.473176473 },
  { names: ['qt', 'quart', 'quarts'], label: 'quarts', dimension: 'volume', perBase: 0.946352946 },
  { names: ['gal', 'gallon', 'gallons'], label: 'gallons', dimension: 'volume', perBase: 3.785411784 },

  // temperature — handled separately because it has offsets, not just ratios
  { names: ['c', 'celsius', 'centigrade', '°c'], label: 'Celsius', dimension: 'temperature' },
  { names: ['f', 'fahrenheit', '°f'], label: 'Fahrenheit', dimension: 'temperature' },
  { names: ['k', 'kelvin'], label: 'Kelvin', dimension: 'temperature' },
];

export type Conversion = { label: string; value: number };

export type ParseResult =
  | { ok: true; amount: number; from: UnitDef; results: Conversion[] }
  | { ok: false; reason: string };

/** Finds a unit by any of the spellings someone might type. */
function findUnit(raw: string): UnitDef | undefined {
  const needle = raw.trim().toLowerCase().replace(/\.$/, '');
  return UNITS.find((u) => u.names.includes(needle));
}

/**
 * Pulls a number and a unit out of free text like "180 lb", "3cups", "72f".
 */
export function parse(input: string): ParseResult {
  const text = input.trim();
  if (!text) return { ok: false, reason: '' };

  const match = text.match(/^(-?\d+(?:[.,]\d+)?)\s*(.+)$/);
  if (!match) {
    // Distinguish "you forgot the unit" from "that isn't a number at all",
    // because those need different fixes.
    const reason = /^-?\d+(?:[.,]\d+)?$/.test(text)
      ? 'Add a unit after the number, like "5 kg".'
      : 'Start with a number, like "12 in" or "3 cups".';
    return { ok: false, reason };
  }

  const amount = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(amount)) {
    return { ok: false, reason: 'That number did not make sense.' };
  }

  const from = findUnit(match[2]);
  if (!from) {
    return { ok: false, reason: `I do not know the unit “${match[2].trim()}”.` };
  }

  const results = convertAll(amount, from)
    // Drop results that are technically right but useless to read, like
    // "81,646,626 milligrams" for a body weight. Temperature keeps everything
    // since all three scales are always worth seeing.
    .filter(
      (r) =>
        from.dimension === 'temperature' ||
        r.value === 0 ||
        (Math.abs(r.value) >= 0.001 && Math.abs(r.value) < 1e7)
    );

  return { ok: true, amount, from, results };
}

function convertAll(amount: number, from: UnitDef): Conversion[] {
  const peers = UNITS.filter((u) => u.dimension === from.dimension && u !== from);

  if (from.dimension === 'temperature') {
    const celsius =
      from.label === 'Celsius' ? amount
      : from.label === 'Fahrenheit' ? (amount - 32) * (5 / 9)
      : amount - 273.15;

    return peers.map((u) => ({
      label: u.label,
      value:
        u.label === 'Celsius' ? celsius
        : u.label === 'Fahrenheit' ? celsius * (9 / 5) + 32
        : celsius + 273.15,
    }));
  }

  const inBase = amount * (from.perBase ?? 1);
  return peers.map((u) => ({ label: u.label, value: inBase / (u.perBase ?? 1) }));
}

/** Trims trailing zeros and avoids scientific notation for everyday sizes. */
export function format(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 0.0001 || abs >= 1e9)) return value.toExponential(4);
  const decimals = abs >= 100 ? 2 : abs >= 1 ? 3 : 5;
  return Number(value.toFixed(decimals)).toLocaleString('en-US');
}

export const EXAMPLES = ['180 lb', '72 f', '3 cups', '26.2 miles', '1.8 m'];
