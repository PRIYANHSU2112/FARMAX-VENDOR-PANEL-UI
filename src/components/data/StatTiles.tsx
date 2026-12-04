import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

export type StatTone = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'muted';

export interface Stat {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: StatTone;
  icon?: LucideIcon;
}

const TONE: Record<StatTone, string> = {
  success: 'text-success bg-success/12',
  warning: 'text-warning bg-warning/12',
  danger: 'text-danger bg-danger/12',
  info: 'text-info bg-info/12',
  primary: 'text-primary bg-primary-soft',
  muted: 'text-muted-foreground bg-surface-muted',
};

const COLS = { 2: 'grid-cols-2', 3: 'grid-cols-2 sm:grid-cols-3', 4: 'grid-cols-2 xl:grid-cols-4', 6: 'grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6' };

/** Number tiles (KPI rows): label, big value, hint; the tone says good / waiting / problem. */
export function StatTiles({ items, cols = 4 }: { items: readonly Stat[]; cols?: keyof typeof COLS }) {
  return (
    <div className={cn('grid gap-3', COLS[cols])}>
      {items.map((t) => (
        <div key={t.label} className="min-w-0 rounded-xl border bg-surface-muted/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs text-muted-foreground">{t.label}</p>
            {t.icon !== undefined && (
              <span className={cn('grid size-7 shrink-0 place-items-center rounded-lg', TONE[t.tone ?? 'muted'])}>
                <t.icon className="size-3.5" aria-hidden />
              </span>
            )}
          </div>
          <p className={cn('num mt-1 truncate text-xl font-bold', t.icon === undefined && t.tone !== undefined && TONE[t.tone].split(' ')[0])}>
            {t.value}
          </p>
          {t.hint !== undefined && <p className="truncate text-[11px] text-muted-foreground">{t.hint}</p>}
        </div>
      ))}
    </div>
  );
}
