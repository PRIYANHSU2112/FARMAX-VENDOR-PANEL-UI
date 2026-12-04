import { cn } from '@/lib/cn';

export type SlotState = 'BOOKED' | 'OPEN' | 'VISIT' | 'BLOCKED';

export interface CalendarSlot {
  key: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm */
  start: string;
  end: string;
  state: SlotState;
  label?: string;
}

const STYLE: Record<SlotState, string> = {
  BOOKED: 'bg-primary text-primary-foreground',
  OPEN: 'border border-success/40 bg-success/10 text-success',
  VISIT: 'bg-info/15 text-info',
  BLOCKED: 'bg-surface-muted text-muted-foreground line-through',
};

const LEGEND: { state: SlotState; label: string }[] = [
  { state: 'OPEN', label: 'Open' },
  { state: 'BOOKED', label: 'Booked call' },
  { state: 'VISIT', label: 'Farm visit' },
  { state: 'BLOCKED', label: 'Blocked / leave' },
];

const day = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** A week of time slots, one column per day; `bookable` days are marked (farmers can book them). */
export function WeekCalendar({ days, slots, bookable }: { days: readonly string[]; slots: readonly CalendarSlot[]; bookable?: ReadonlySet<string> }) {
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[720px] gap-2" style={{ gridTemplateColumns: `repeat(${String(days.length)}, minmax(0, 1fr))` }}>
          {days.map((d) => {
            const inDay = slots.filter((s) => s.date === d).sort((a, b) => a.start.localeCompare(b.start));
            const open = bookable?.has(d) === true;
            return (
              <div key={d} className={cn('space-y-1.5 rounded-xl p-1.5', open && 'bg-primary-soft/50')}>
                <p className="text-xs font-semibold">
                  {day.format(new Date(`${d}T00:00:00`))}
                  {open && <span className="block text-[10px] font-medium text-primary">Bookable</span>}
                </p>
                {inDay.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">No slots</p>
                ) : (
                  inDay.map((s) => (
                    <div key={s.key} className={cn('rounded-lg px-2 py-1.5 text-[11px]', STYLE[s.state])}>
                      <span className="num font-semibold">
                        {s.start}–{s.end}
                      </span>
                      {s.label !== undefined && <span className="block truncate">{s.label}</span>}
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap gap-3 text-xs">
        {LEGEND.map((l) => (
          <span key={l.state} className="flex items-center gap-1.5">
            <span className={cn('size-3 rounded', STYLE[l.state])} /> {l.label}
          </span>
        ))}
      </div>
    </div>
  );
}
