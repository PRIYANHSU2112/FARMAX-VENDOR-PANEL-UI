import { StatCardSkeleton, TableSkeleton } from '@/components/common/skeletons';
import { Skeleton } from '@/components/ui/skeleton';

/** Generic page placeholder: header, numbers, table. */
export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <ScreenSkeleton />
    </div>
  );
}

/** Below the title: numbers, toolbar, table. */
export function ScreenSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <StatCardSkeleton />
      <div className="overflow-hidden rounded-card border bg-surface">
        <div className="flex gap-2 border-b p-4">
          <Skeleton className="h-10 max-w-sm flex-1 rounded-xl" />
          <Skeleton className="h-10 w-24 rounded-xl" />
        </div>
        <TableSkeleton />
      </div>
    </div>
  );
}
