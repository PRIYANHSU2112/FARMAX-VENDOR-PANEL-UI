import { Check, Pause, X } from 'lucide-react';

import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';

export type StepState = 'done' | 'current' | 'todo' | 'paused' | 'failed';

export interface Step {
  label: string;
  state: StepState;
  at?: string | null;
  note?: string | null;
}

const DOT: Record<StepState, string> = {
  done: 'bg-success text-white',
  current: 'bg-flame text-white ring-4 ring-primary/20',
  todo: 'bg-surface-muted text-muted-foreground',
  paused: 'bg-warning text-white ring-4 ring-warning/20',
  failed: 'bg-danger text-white ring-4 ring-danger/20',
};

/** Stages left to right (top to bottom on phones): done, current, paused, failed, to do. */
export function StepTracker({ steps, className }: { steps: readonly Step[]; className?: string }) {
  return (
    <ol className={cn('grid gap-4 sm:flex sm:gap-0', className)}>
      {steps.map((s, i) => (
        <li key={s.label} className="relative flex gap-3 sm:flex-1 sm:flex-col sm:items-center sm:text-center" aria-current={s.state === 'current' ? 'step' : undefined}>
          {i < steps.length - 1 && (
            <span
              aria-hidden
              className={cn(
                'absolute top-8 left-3.5 h-[calc(100%-1rem)] w-0.5 sm:top-3.5 sm:left-[calc(50%+1rem)] sm:h-0.5 sm:w-[calc(100%-2rem)]',
                s.state === 'done' ? 'bg-success' : 'bg-surface-muted',
              )}
            />
          )}
          <span className={cn('relative z-[1] grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold', DOT[s.state])}>
            {s.state === 'done' ? <Check className="size-4" /> : s.state === 'paused' ? <Pause className="size-3.5" /> : s.state === 'failed' ? <X className="size-4" /> : i + 1}
          </span>
          <span className="min-w-0 sm:mt-2 sm:px-1">
            <span className={cn('block text-sm font-medium', s.state === 'todo' && 'text-muted-foreground')}>{s.label}</span>
            {s.at !== undefined && s.at !== null && <span className="block text-[11px] text-muted-foreground">{formatDate(s.at)}</span>}
            {s.note !== undefined && s.note !== null && <span className="block text-[11px] text-muted-foreground">{s.note}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
