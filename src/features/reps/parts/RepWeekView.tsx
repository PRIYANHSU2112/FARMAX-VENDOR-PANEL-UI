import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { WeekCalendar } from '@/components/data/WeekCalendar';
import { formatDate } from '@/lib/format';

import type { RepWeek } from '../types';
import { bookableDays, shiftWeek, workWeek } from './week';

/** Week navigation for the rep calendars. */
export function WeekNav({ weekStart, onChange }: { weekStart: string; onChange: (monday: string) => void }) {
  const days = workWeek(weekStart);
  return (
    <span className="inline-flex items-center gap-1">
      <Button size="icon-sm" variant="ghost" aria-label="Previous week" onClick={() => onChange(shiftWeek(weekStart, -1))}>
        <ChevronLeft />
      </Button>
      <span className="text-sm font-medium">
        {formatDate(days[0] ?? weekStart)} – {formatDate(days.at(-1) ?? weekStart)}
      </span>
      <Button size="icon-sm" variant="ghost" aria-label="Next week" onClick={() => onChange(shiftWeek(weekStart, 1))}>
        <ChevronRight />
      </Button>
    </span>
  );
}

/** One calendar per rep: booked, open, visit and blocked slots; the first three working days are bookable. */
export function RepWeekView({ week, weekStart, onEdit }: { week: RepWeek; weekStart: string; onEdit?: (repId: string) => void }) {
  const days = workWeek(weekStart);
  const bookable = bookableDays(new Date());
  if (week.reps.length === 0) return <p className="text-sm text-muted-foreground">No reps set up yet.</p>;
  return (
    <div className="space-y-6">
      {week.reps.map((r) => (
        <div key={r.repId} className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display font-semibold">{r.name}</p>
            <span className="text-xs text-muted-foreground">
              cap {r.dailyCap} calls a day · {r.callTypes.map((c) => c.replace('_', ' ').toLowerCase()).join(', ')}
              {r.backupRep !== null && ` · back-up ${r.backupRep}`}
            </span>
            {onEdit !== undefined && (
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => onEdit(r.repId)}>
                <Pencil /> Availability
              </Button>
            )}
          </div>
          <WeekCalendar
            days={days}
            bookable={bookable}
            slots={r.slots.map((s) => ({ key: s.slotId, date: s.date, start: s.start, end: s.end, state: s.state, ...(s.label === null ? {} : { label: s.label }) }))}
          />
        </div>
      ))}
    </div>
  );
}
