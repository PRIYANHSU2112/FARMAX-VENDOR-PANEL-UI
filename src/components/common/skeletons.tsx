import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

const list = (n: number) => Array.from({ length: n }, (_, i) => i);

/** First load of a table (cards on phones). */
export function TableSkeleton({ rows = 8, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="hidden md:block">
        <div className="flex gap-4 border-b px-4 py-3">
          {list(columns).map((c) => (
            <Skeleton key={c} className={cn('h-3.5', c === 0 ? 'w-40 shrink-0' : 'flex-1')} />
          ))}
        </div>
        {list(rows).map((r) => (
          <div key={r} className="flex h-12 items-center gap-4 border-b px-4 last:border-b-0">
            {list(columns).map((c) => (
              <Skeleton
                key={c}
                className={cn(
                  'h-4',
                  c === 0 ? 'w-40 shrink-0' : (r + c) % 3 === 0 ? 'w-1/6 flex-auto' : 'flex-1',
                )}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="divide-y md:hidden">
        {list(Math.min(rows, 5)).map((r) => (
          <div key={r} className="space-y-2 px-4 py-3.5">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardSkeleton({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className={cn('space-y-3 rounded-card border bg-surface p-[var(--pad)]', className)}
    >
      <Skeleton className="h-5 w-1/3" />
      {list(lines).map((i) => (
        <Skeleton key={i} className={cn('h-4', i % 2 === 1 ? 'w-4/5' : 'w-full')} />
      ))}
    </div>
  );
}

/** Label + value pairs of a record or a settings card. */
export function FormSkeleton({ fields = 6 }: { fields?: number }) {
  return (
    <div className="form-grid" aria-busy="true" aria-label="Loading">
      {list(fields).map((i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

export const STAT_GRID = {
  4: 'grid grid-cols-2 gap-3 lg:grid-cols-4',
  6: 'grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6',
} as const;

export function StatCellSkeleton() {
  return (
    <div className="h-[92px] space-y-3 rounded-card border bg-surface p-4" aria-hidden>
      <Skeleton className="h-3 w-2/3" />
      <Skeleton className="h-7 w-1/2" />
    </div>
  );
}

export function StatCardSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className={STAT_GRID[count > 4 ? 6 : 4]} aria-busy="true" aria-label="Loading">
      {list(count).map((i) => (
        <StatCellSkeleton key={i} />
      ))}
    </div>
  );
}

export function ChartSkeleton({ height = 240 }: { height?: number }) {
  return (
    <div
      className="flex items-end gap-2"
      style={{ height }}
      aria-busy="true"
      aria-label="Loading chart"
    >
      {list(12).map((i) => (
        <Skeleton
          key={i}
          className="flex-1"
          style={{ height: `${String(25 + ((i * 37) % 65))}%` }}
        />
      ))}
    </div>
  );
}
