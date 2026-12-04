import { isoDay } from '@/components/data/dateRange';
import { cn } from '@/lib/cn';
import { formatInrShort, toNumber } from '@/lib/format';

import type { CalendarDay } from '../types';

const BUCKET: Record<CalendarDay['bucket'], { label: string; tint: string }> = {
  LOW: { label: 'Low fare', tint: 'bg-success/10' },
  MID: { label: 'Mid', tint: 'bg-info/10' },
  HIGH: { label: 'High', tint: 'bg-warning/12' },
  PEAK: { label: 'Peak', tint: 'bg-danger/12' },
};
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A month of slot-days like a seat map: live fare, fare bucket, seats sold; sold-out and past days cannot be picked. */
export function SeatCalendar({ month, days, selected, onToggle }: { month: string; days: readonly CalendarDay[]; selected: readonly string[]; onToggle: (date: string) => void }) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y ?? 0, (m ?? 1) - 1, 1);
  const count = new Date(y ?? 0, m ?? 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const tomorrow = isoDay(new Date(Date.now() + 864e5));
  const byDate = new Map(days.map((d) => [d.date, d]));

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted-foreground">
        {WEEK.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${String(i)}`} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const date = isoDay(new Date(first.getFullYear(), first.getMonth(), i + 1));
          const d = byDate.get(date);
          const on = selected.includes(date);
          const blocked = d === undefined || d.soldOut || date < tomorrow;
          return (
            <button
              key={date}
              type="button"
              disabled={blocked}
              aria-pressed={on}
              aria-label={d === undefined ? `${date}: not on sale` : `${date}: ${formatInrShort(toNumber(d.fare))}, ${String(d.sold)} of ${String(d.capacity)} seats sold${d.soldOut ? ', sold out' : ''}`}
              onClick={() => onToggle(date)}
              className={cn(
                'relative flex min-h-16 flex-col rounded-lg border p-1.5 text-left transition-colors',
                d !== undefined && BUCKET[d.bucket].tint,
                on && 'border-primary ring-2 ring-primary',
                blocked && 'cursor-not-allowed opacity-45',
                !blocked && !on && 'hover:border-primary/50',
              )}
            >
              <span className="text-xs font-semibold">{i + 1}</span>
              {d !== undefined && (
                <>
                  <span className={cn('num text-[11px] font-medium', d.soldOut && 'line-through')}>{formatInrShort(toNumber(d.fare))}</span>
                  <span className="mt-auto h-1 overflow-hidden rounded-full bg-surface-muted">
                    <span className="block h-full bg-primary" style={{ width: `${String(Math.min(100, (d.sold / Math.max(d.capacity, 1)) * 100))}%` }} />
                  </span>
                  {d.soldOut && <span className="absolute top-1 right-1 text-[9px] font-bold text-danger">FULL</span>}
                </>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3 text-xs">
        {(Object.keys(BUCKET) as CalendarDay['bucket'][]).map((b) => (
          <span key={b} className="flex items-center gap-1.5">
            <span className={cn('size-3 rounded border', BUCKET[b].tint)} /> {BUCKET[b].label}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-1 w-4 rounded-full bg-primary" /> Seats sold
        </span>
      </div>
    </div>
  );
}
