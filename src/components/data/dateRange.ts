/** A date filter: days as `YYYY-MM-DD` (local calendar), sent as `from` / `to`. */
export interface DateRange {
  from: string;
  to: string;
  preset: Preset | 'custom';
}

export type Preset = '7d' | '30d' | '90d' | 'fy';

export const PRESETS: readonly { key: Preset; label: string }[] = [
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: '90d', label: 'Last 90 days' },
  { key: 'fy', label: 'This financial year' },
];

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) =>
  `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Range of a preset ending today; the Indian financial year starts on 1 April. */
export function rangeOf(preset: Preset, today = new Date()): DateRange {
  const to = isoDay(today);
  if (preset === 'fy') {
    const year = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
    return { from: `${String(year)}-04-01`, to, preset };
  }
  const days = { '7d': 7, '30d': 30, '90d': 90 }[preset];
  const from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1));
  return { from: isoDay(from), to, preset };
}
