/** Number formatting shared by the page and the chart. */

export function money(n: number, currency?: string): string {
  const digits = currency === 'KRW' ? 0 : Math.abs(n) >= 10000 ? 0 : 2;
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const sign = n < 0 ? '−' : '';
  return sign + (currency === 'KRW' ? '₩' : currency === 'USD' ? '$' : '') + s;
}

export function pct(n: number, digits = 1): string {
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${Number(s.replace(/,/g, '')) === 0 ? '' : n < 0 ? '−' : '+'}${s}%`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function day(d: string, year = false): string {
  const [y, m, dd] = d.split('-');
  return `${MONTHS[Number(m) - 1]} ${Number(dd)}${year ? `, ${y}` : ''}`;
}
