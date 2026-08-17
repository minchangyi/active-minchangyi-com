'use client';

import { useMemo, useRef, useState } from 'react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import {
  comparePrices,
  evaluate,
  format,
  money,
  num,
  percentChange,
  roundedUp,
  tip,
  unitMoney,
  type UnitRow,
} from './calc';

const TABS = [
  { id: 'keypad', label: 'Calculator' },
  { id: 'tip', label: 'Tip & split' },
  { id: 'percent', label: 'Percentages' },
  { id: 'unit', label: 'Unit price' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function Calculator() {
  const [tab, setTab] = useLocalStorage<TabId>('calculator:tab', 'keypad');

  return (
    <div>
      <div role="tablist" aria-label="Calculator modes" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={
              tab === t.id
                ? 'btn btn-primary'
                : 'btn btn-ghost text-muted hover:text-ink'
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === 'keypad' && <Keypad />}
        {tab === 'tip' && <TipSplit />}
        {tab === 'percent' && <Percentages />}
        {tab === 'unit' && <UnitPrice />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Calculator
// ---------------------------------------------------------------------------

const KEYS: { label: string; insert?: string; action?: 'clear' | 'back' }[][] = [
  [
    { label: 'C', action: 'clear' },
    { label: '⌫', action: 'back' },
    { label: '(', insert: '(' },
    { label: ')', insert: ')' },
  ],
  [
    { label: '7', insert: '7' },
    { label: '8', insert: '8' },
    { label: '9', insert: '9' },
    { label: '÷', insert: ' ÷ ' },
  ],
  [
    { label: '4', insert: '4' },
    { label: '5', insert: '5' },
    { label: '6', insert: '6' },
    { label: '×', insert: ' × ' },
  ],
  [
    { label: '1', insert: '1' },
    { label: '2', insert: '2' },
    { label: '3', insert: '3' },
    { label: '−', insert: ' − ' },
  ],
  [
    { label: '0', insert: '0' },
    { label: '.', insert: '.' },
    { label: '%', insert: '%' },
    { label: '+', insert: ' + ' },
  ],
];

function Keypad() {
  const [expr, setExpr] = useLocalStorage('calculator:expr', '');
  const [history, setHistory] = useLocalStorage<{ expr: string; value: string }[]>(
    'calculator:history',
    [],
  );
  const inputRef = useRef<HTMLInputElement>(null);

  const result = useMemo(() => evaluate(expr), [expr]);

  function press(key: (typeof KEYS)[number][number]) {
    if (key.action === 'clear') setExpr('');
    // Backspace eats a whole " + " in one go, spaces and all — otherwise it
    // takes three presses to undo one operator.
    else if (key.action === 'back')
      setExpr((e) => e.replace(/\s+$/, '').slice(0, -1).replace(/\s+$/, ''));
    else if (key.insert) setExpr((e) => e + key.insert);
    inputRef.current?.focus();
  }

  // Keeps the answer, drops it into the box, and remembers the line.
  function commit() {
    if (!result.ok) return;
    const value = format(result.value);
    setHistory((h) => [{ expr: expr.trim(), value }, ...h].slice(0, 6));
    setExpr(value.replace(/,/g, ''));
    inputRef.current?.focus();
  }

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
      <div>
        <label htmlFor="expr" className="sr-only">
          Sum
        </label>
        <input
          id="expr"
          ref={inputRef}
          autoFocus
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
          }}
          placeholder="12 × (3 + 4)"
          className="input-field text-right text-2xl tabular-nums"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
        />

        <div className="mt-3 flex min-h-[2.25rem] items-baseline justify-end gap-3">
          {result.ok && (
            <>
              <span className="text-sm text-muted">=</span>
              <span className="text-3xl font-semibold tabular-nums">
                {format(result.value)}
              </span>
            </>
          )}
          {!result.ok && result.error && (
            <span className="text-sm text-muted">{result.error}</span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2">
          {KEYS.flat().map((key) => (
            <button
              key={key.label}
              onClick={() => press(key)}
              className="btn btn-ghost py-4 text-lg hover:border-accent"
            >
              {key.label}
            </button>
          ))}
        </div>

        <button
          onClick={commit}
          disabled={!result.ok}
          className="btn btn-primary mt-2 w-full py-4 text-lg disabled:opacity-40"
        >
          =
        </button>

        <p className="mt-3 text-xs text-muted">
          You can type straight into the box — brackets work, and a percentage
          after a + or a − is taken off the number in front of it, so 50 + 10% is 55.
        </p>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-medium text-muted">Recent</h2>
          {history.length > 0 && (
            <button
              onClick={() => setHistory([])}
              className="text-xs text-muted hover:text-ink"
            >
              clear
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            Press = and the line gets kept here.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {history.map((line, index) => (
              <li key={`${line.expr}-${index}`}>
                <button
                  onClick={() => setExpr(line.value.replace(/,/g, ''))}
                  className="card w-full px-4 py-3 text-left hover:border-accent"
                  title="Use this answer"
                >
                  <span className="block truncate text-xs text-muted">{line.expr}</span>
                  <span className="block truncate font-medium tabular-nums">
                    {line.value}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tip & split
// ---------------------------------------------------------------------------

const TIP_CHOICES = [15, 18, 20, 22, 25];

function TipSplit() {
  const [bill, setBill] = useLocalStorage('calculator:bill', '');
  const [percent, setPercent] = useLocalStorage('calculator:tip-percent', 20);
  const [people, setPeople] = useLocalStorage('calculator:people', 2);

  const amount = num(bill);
  const t = amount !== null ? tip(amount, percent, people) : null;
  const up = t && amount !== null ? roundedUp(t.perPerson, t.heads, amount) : null;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-6">
        <div>
          <label htmlFor="bill" className="block text-sm font-medium">
            Bill
          </label>
          <input
            id="bill"
            autoFocus
            value={bill}
            onChange={(e) => setBill(e.target.value)}
            placeholder="87.40"
            className="input-field mt-2 text-lg tabular-nums"
            inputMode="decimal"
            autoComplete="off"
          />
        </div>

        <div>
          <span className="block text-sm font-medium">Tip</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {TIP_CHOICES.map((choice) => (
              <button
                key={choice}
                onClick={() => setPercent(choice)}
                className={
                  percent === choice
                    ? 'btn btn-primary'
                    : 'btn btn-ghost text-muted hover:text-ink'
                }
              >
                {choice}%
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={30}
              step={1}
              value={percent}
              onChange={(e) => setPercent(Number(e.target.value))}
              aria-label="Tip percentage"
              className="flex-1 accent-accent"
            />
            <span className="w-14 text-right tabular-nums">{percent}%</span>
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium">Split between</span>
          <div className="mt-2 flex items-center gap-3">
            <button
              onClick={() => setPeople((n) => Math.max(1, n - 1))}
              className="btn btn-ghost px-4 py-2 text-lg"
              aria-label="One fewer person"
            >
              −
            </button>
            <span className="w-16 text-center text-lg tabular-nums">{people}</span>
            <button
              onClick={() => setPeople((n) => Math.min(50, n + 1))}
              className="btn btn-ghost px-4 py-2 text-lg"
              aria-label="One more person"
            >
              +
            </button>
            <span className="text-sm text-muted">{people === 1 ? 'person' : 'people'}</span>
          </div>
        </div>
      </div>

      <div className="card space-y-4">
        {t === null || amount === null ? (
          <p className="text-sm text-muted">Put the bill in and the split works itself out.</p>
        ) : (
          <>
            <Line label="Tip" value={money(t.tipAmount)} />
            <Line label="Total" value={money(t.total)} />
            <div className="border-t pt-4" style={{ borderColor: 'rgb(var(--border))' }}>
              <p className="text-sm text-muted">
                Each of {t.heads} {t.heads === 1 ? 'person' : 'people'} pays
              </p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">
                {money(t.perPerson)}
              </p>
            </div>
            {up && up.perPerson !== t.perPerson && (
              <p className="text-sm text-muted">
                Round up to {money(up.perPerson)} each — {money(up.total)} on the table,
                a {up.effectivePercent.toFixed(1)}% tip.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-lg font-medium tabular-nums">{value}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Percentages
// ---------------------------------------------------------------------------

function Percentages() {
  const [ofPct, setOfPct] = useState('15');
  const [ofNum, setOfNum] = useState('');
  const [partA, setPartA] = useState('');
  const [partB, setPartB] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const a1 = num(ofPct);
  const b1 = num(ofNum);
  const a2 = num(partA);
  const b2 = num(partB);
  const a3 = num(from);
  const b3 = num(to);

  const change = a3 !== null && b3 !== null ? percentChange(a3, b3) : null;

  return (
    <div className="space-y-4">
      <Row
        answer={a1 !== null && b1 !== null ? format((a1 / 100) * b1) : null}
        parts={[
          <Field key="a" value={ofPct} onChange={setOfPct} label="Percentage" width="w-24" autoFocus />,
          <span key="of" className="text-muted">% of</span>,
          <Field key="b" value={ofNum} onChange={setOfNum} label="Number" placeholder="240" />,
        ]}
      />

      <Row
        answer={
          a2 !== null && b2 !== null && b2 !== 0 ? `${format((a2 / b2) * 100)}%` : null
        }
        parts={[
          <Field key="a" value={partA} onChange={setPartA} label="Part" placeholder="36" />,
          <span key="is" className="text-muted">is what % of</span>,
          <Field key="b" value={partB} onChange={setPartB} label="Whole" placeholder="240" />,
        ]}
      />

      <Row
        answer={
          change === null
            ? null
            : `${change > 0 ? '+' : ''}${format(change)}%`
        }
        parts={[
          <span key="from" className="text-muted">From</span>,
          <Field key="a" value={from} onChange={setFrom} label="Old value" placeholder="80" />,
          <span key="to" className="text-muted">to</span>,
          <Field key="b" value={to} onChange={setTo} label="New value" placeholder="100" />,
          <span key="ch" className="text-muted">is a change of</span>,
        ]}
      />
    </div>
  );
}

function Row({ parts, answer }: { parts: React.ReactNode[]; answer: string | null }) {
  return (
    <div className="card flex flex-wrap items-center gap-3">
      {parts}
      <span className="ml-auto text-xl font-semibold tabular-nums">
        {answer ?? <span className="text-base font-normal text-muted">—</span>}
      </span>
    </div>
  );
}

function Field({
  value,
  onChange,
  label,
  placeholder,
  width = 'w-32',
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  placeholder?: string;
  width?: string;
  autoFocus?: boolean;
}) {
  return (
    <>
      <label className="sr-only" htmlFor={`f-${label}`}>
        {label}
      </label>
      <input
        id={`f-${label}`}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`input-field ${width} !py-2 tabular-nums`}
        inputMode="decimal"
        autoComplete="off"
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Unit price
// ---------------------------------------------------------------------------

const EMPTY_ROWS: UnitRow[] = [
  { id: 'a', label: '', price: '', size: '' },
  { id: 'b', label: '', price: '', size: '' },
];

function UnitPrice() {
  const [unit, setUnit] = useLocalStorage('calculator:unit-name', 'oz');
  const [rows, setRows] = useLocalStorage<UnitRow[]>('calculator:unit-rows', EMPTY_ROWS);

  const { rows: scored, bestId, saving } = comparePrices(rows);

  function update(id: string, field: keyof UnitRow, value: string) {
    setRows((current) => current.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="unit-name" className="text-sm text-muted">
          Compare by
        </label>
        <input
          id="unit-name"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className="input-field w-28 !py-2"
          placeholder="oz"
          autoComplete="off"
        />
        <span className="text-sm text-muted">
          — put the sizes in the same unit and the cheapest gets flagged.
        </span>
      </div>

      <ul className="mt-4 space-y-3">
        {scored.map((row) => (
          <li
            key={row.id}
            className={`card ${row.id === bestId ? 'border-accent' : ''}`}
            style={row.id === bestId ? { borderColor: 'rgb(var(--accent))' } : undefined}
          >
            <div className="flex flex-wrap items-center gap-3">
              <input
                value={row.label}
                onChange={(e) => update(row.id, 'label', e.target.value)}
                placeholder="Name (optional)"
                className="input-field w-40 !py-2"
                aria-label="Item name"
                autoComplete="off"
              />
              <input
                value={row.price}
                onChange={(e) => update(row.id, 'price', e.target.value)}
                placeholder="Price"
                className="input-field w-28 !py-2 tabular-nums"
                aria-label="Price"
                inputMode="decimal"
                autoComplete="off"
              />
              <span className="text-muted">for</span>
              <input
                value={row.size}
                onChange={(e) => update(row.id, 'size', e.target.value)}
                placeholder="Size"
                className="input-field w-24 !py-2 tabular-nums"
                aria-label="Size"
                inputMode="decimal"
                autoComplete="off"
              />
              <span className="text-muted">{unit || 'units'}</span>

              <span className="ml-auto text-right">
                {row.unit === null ? (
                  <span className="text-sm text-muted">—</span>
                ) : (
                  <>
                    <span className="text-lg font-semibold tabular-nums">
                      {unitMoney(row.unit)}
                    </span>
                    <span className="text-sm text-muted"> / {unit || 'unit'}</span>
                  </>
                )}
              </span>
            </div>

            {row.id === bestId && (
              <p className="mt-2 text-sm" style={{ color: 'rgb(var(--accent))' }}>
                Cheapest{saving !== null ? ` — ${saving.toFixed(0)}% better than the worst` : ''}
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex gap-2">
        <button
          onClick={() =>
            setRows((current) =>
              current.length >= 6
                ? current
                : [
                    ...current,
                    { id: `r${Date.now()}`, label: '', price: '', size: '' },
                  ],
            )
          }
          className="btn btn-ghost text-muted hover:text-ink"
        >
          Add another
        </button>
        <button
          onClick={() => setRows(EMPTY_ROWS)}
          className="btn btn-ghost text-muted hover:text-ink"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
