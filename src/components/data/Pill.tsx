import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

import type { StatTone } from './StatTiles';

const TONE: Record<StatTone, string> = {
  success: 'bg-success/12 text-success ring-success/25',
  warning: 'bg-warning/12 text-warning ring-warning/25',
  danger: 'bg-danger/12 text-danger ring-danger/25',
  info: 'bg-info/12 text-info ring-info/25',
  primary: 'bg-primary-soft text-primary ring-primary/25',
  muted: 'bg-surface-muted text-muted-foreground ring-border',
};

/** Small coloured label (state, tier, score). */
export function Pill({ tone = 'muted', children, className }: { tone?: StatTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ring-1 ring-inset',
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
