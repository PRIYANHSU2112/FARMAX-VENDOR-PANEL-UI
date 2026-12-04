import { cn } from '@/lib/cn';

import type { ConsignmentRow, FlagKind } from '../types';

const TONE: Record<FlagKind, string> = {
  new: 'bg-info/12 text-info ring-info/25',
  expiry: 'bg-danger/12 text-danger ring-danger/25',
  damaged: 'bg-warning/12 text-warning ring-warning/25',
  day150: 'bg-danger/12 text-danger ring-danger/25',
};

export function Flags({ flags }: { flags: ConsignmentRow['flags'] }) {
  if (flags.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <span
          key={`${f.kind}-${f.label}`}
          className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ring-1 ring-inset', TONE[f.kind])}
        >
          {f.label}
        </span>
      ))}
    </span>
  );
}
