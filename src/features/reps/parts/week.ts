import { isoDay } from '@/components/data/dateRange';

/** Monday of the week of `d`, as YYYY-MM-DD. */
export function mondayOf(d: Date): string {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return isoDay(m);
}

/** Monday to Saturday of the week starting `monday`. */
export function workWeek(monday: string): string[] {
  const [y, m, d] = monday.split('-').map(Number);
  return Array.from({ length: 6 }, (_, i) => isoDay(new Date(y ?? 0, (m ?? 1) - 1, (d ?? 1) + i)));
}

/** Week start moved by `weeks`. */
export function shiftWeek(monday: string, weeks: number): string {
  const [y, m, d] = monday.split('-').map(Number);
  return isoDay(new Date(y ?? 0, (m ?? 1) - 1, (d ?? 1) + weeks * 7));
}

/** Farmers can book the first three working days (Monday–Saturday) from today. */
export function bookableDays(today: Date, count = 3): Set<string> {
  const out = new Set<string>();
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  while (out.size < count) {
    if (d.getDay() !== 0) out.add(isoDay(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/** HH:mm on a 30-minute step. */
export const isHalfHour = (t: string) => /^([01]\d|2[0-3]):(00|30)$/.test(t);
