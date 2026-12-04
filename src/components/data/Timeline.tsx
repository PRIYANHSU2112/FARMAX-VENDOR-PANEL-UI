import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';

import type { StatTone } from './StatTiles';

export interface TimelineItem {
  key: string;
  at: string | null;
  title: ReactNode;
  text?: ReactNode;
  tone?: StatTone;
}

const DOT: Record<StatTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  primary: 'bg-primary',
  muted: 'bg-muted-foreground/40',
};

/** Events top to bottom, newest first as the caller orders them. */
export function Timeline({ items }: { items: readonly TimelineItem[] }) {
  return (
    <ol className="relative space-y-4 pl-5 before:absolute before:inset-y-1 before:left-[5px] before:w-px before:bg-border">
      {items.map((i) => (
        <li key={i.key} className="relative">
          <span className={cn('absolute top-1.5 -left-5 size-2.5 rounded-full ring-4 ring-surface', DOT[i.tone ?? 'muted'])} aria-hidden />
          <p className="text-sm font-medium">{i.title}</p>
          {i.text !== undefined && <div className="text-xs text-muted-foreground">{i.text}</div>}
          {i.at !== null && <p className="text-[11px] text-muted-foreground">{formatDateTime(i.at)}</p>}
        </li>
      ))}
    </ol>
  );
}
