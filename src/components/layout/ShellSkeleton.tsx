import { Skeleton } from '@/components/ui/skeleton';

/** Frame of the panel while the session and the shell load (instead of a full-page spinner). */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh bg-background" aria-busy="true" aria-label="Loading">
      <div className="hidden w-[264px] shrink-0 bg-sidebar p-4 lg:block">
        <div className="mb-8 h-8 w-32 animate-pulse rounded-lg bg-white/10" />
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="mb-3 h-8 animate-pulse rounded-xl bg-white/5" />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-between border-b px-4 sm:px-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="size-9 rounded-xl" />
        </div>
        <div className="space-y-6 px-4 py-5 sm:px-6 lg:py-7">
          <Skeleton className="h-7 w-56" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-[92px] rounded-card" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-card" />
        </div>
      </div>
    </div>
  );
}
