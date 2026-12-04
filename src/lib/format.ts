const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const inr2 = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
});
const num = new Intl.NumberFormat('en-IN');
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTime = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export const formatMoney = (v: number, precise = false) => (precise ? inr2 : inr).format(v);
export const formatNumber = (v: number) => num.format(v);
export const formatCompact = (v: number) => compact.format(v);
export const formatDate = (iso: string) => (iso ? date.format(new Date(iso)) : '—');
export const formatDateTime = (iso: string) => (iso ? dateTime.format(new Date(iso)) : '—');
export const formatPercent = (v: number) => `${v.toFixed(1)}%`;

/** Lower case inside a sentence; abbreviations stay (FAQ, PIN code, KYC). */
export const inSentence = (text: string) =>
  text.replace(/\b(?![A-Z]{2})\w+/g, (w) => w.toLowerCase());
/** SNAKE_CASE / camelCase → "Title case". */
export const humanize = (value: string) =>
  value
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());

/** Indian short money: ₹950, ₹12.4K, ₹51.0L, ₹2.3Cr (Design Book style). */
export const formatInrShort = (v: number) => {
  const a = Math.abs(v);
  const sign = v < 0 ? '−' : '';
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(1)}Cr`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(1)}L`;
  if (a >= 1e3) return `${sign}₹${(a / 1e3).toFixed(1)}K`;
  return `${sign}₹${a.toFixed(0)}`;
};

/** Decimal text from the API → number for charts and sums (NaN → 0). */
export const toNumber = (d: string | number | null | undefined) => {
  const n = Number(d ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/** "Ravi Kumar Reddy" → "RK". */
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
