import { CalendarRange } from 'lucide-react';

import { cn } from '@/lib/cn';

export interface DateRange {
  from?: string;
  to?: string;
}

/**
 * One day (`YYYY-MM-DD`). The calendar is the one of the browser: it opens above everything, knows
 * the local date format and costs no download.
 */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  min?: string | undefined;
  max?: string | undefined;
  label: string;
  className?: string;
}) {
  return (
    <input
      type="date"
      value={value}
      min={min}
      max={max}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={cn('field-input', className)}
    />
  );
}

/** From – to (India days). */
export function DateRangePicker({
  range,
  onChange,
  className,
}: {
  range: DateRange;
  onChange: (range: DateRange) => void;
  className?: string;
}) {
  const set = (key: keyof DateRange, value: string) => {
    const next = { ...range, [key]: value };
    if (value === '') delete next[key];
    onChange(next);
  };
  const part = 'h-8 min-w-0 flex-1 border-0 bg-transparent px-1 pointer-coarse:h-10 sm:w-[8.6rem]';
  return (
    <div
      className={cn(
        'flex h-10 w-full min-w-0 items-center gap-1 rounded-xl border bg-surface px-2 text-sm pointer-coarse:h-[44px] sm:w-auto sm:pl-3',
        className,
      )}
    >
      <CalendarRange className="hidden size-4 shrink-0 text-muted-foreground sm:block" />
      <DatePicker
        label="From"
        value={range.from ?? ''}
        max={range.to}
        onChange={(v) => set('from', v)}
        className={part}
      />
      <span className="text-muted-foreground">–</span>
      <DatePicker
        label="To"
        value={range.to ?? ''}
        min={range.from}
        onChange={(v) => set('to', v)}
        className={part}
      />
    </div>
  );
}
