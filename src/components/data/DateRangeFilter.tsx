import { CalendarRange, ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { DatePicker } from '@/components/common/DatePicker';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';

import { PRESETS, rangeOf, type DateRange } from './dateRange';

/** "Last 30 days" button: presets, or two days picked in the browser's own calendar. */
export function DateRangeFilter({
  value,
  onChange,
  disabled = false,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(value.from);
  const [to, setTo] = useState(value.to);
  const label =
    PRESETS.find((p) => p.key === value.preset)?.label ??
    `${formatDate(value.from)} – ${formatDate(value.to)}`;
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setFrom(value.from);
          setTo(value.to);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          <CalendarRange /> {label} <ChevronDown className="opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-h-none p-2">
        <div className="grid gap-0.5">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => {
                onChange(rangeOf(p.key));
                setOpen(false);
              }}
              className={cn(
                'rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-muted pointer-coarse:py-3',
                value.preset === p.key && 'bg-primary-soft font-medium text-primary',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-2 space-y-2 border-t px-1 pt-3">
          <p className="text-xs font-medium text-muted-foreground">Custom range</p>
          <div className="grid grid-cols-2 gap-2">
            <DatePicker label="From" value={from} max={to} onChange={setFrom} className="px-2 text-xs" />
            <DatePicker label="To" value={to} min={from} onChange={setTo} className="px-2 text-xs" />
          </div>
          <Button
            size="sm"
            className="w-full"
            disabled={from === '' || to === '' || from > to}
            onClick={() => {
              onChange({ from, to, preset: 'custom' });
              setOpen(false);
            }}
          >
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
