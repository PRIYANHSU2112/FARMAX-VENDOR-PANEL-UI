import { humanize } from '@/lib/format';
import { cn } from '@/lib/cn';

import { statusTone, type StatusTone } from './visual';

const PILL: Record<StatusTone, string> = {
  success: 'bg-success/12 text-success ring-success/25',
  warning: 'bg-warning/12 text-warning ring-warning/25',
  info: 'bg-info/12 text-info ring-info/25',
  danger: 'bg-danger/12 text-danger ring-danger/25',
};

/** Coloured status pill: green = good, amber = waiting, blue = moving, red = problem. */
export function StatusBadge({ value, className }: { value: string; className?: string }) {
  const tone = statusTone(value);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        tone === undefined ? 'bg-surface-muted text-muted-foreground ring-border' : PILL[tone],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {humanize(value)}
    </span>
  );
}
