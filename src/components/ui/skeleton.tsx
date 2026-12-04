import type { HTMLAttributes } from 'react';

import { cn } from '@/lib/cn';

/** Shimmering placeholder while data loads. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-lg bg-surface-muted', className)}
      {...props}
    />
  );
}
