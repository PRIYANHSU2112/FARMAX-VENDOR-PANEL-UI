import { EmptyState } from '@/components/common/states';
import { cn } from '@/lib/cn';

import type { Rendition } from '../types';

/** Placement sizes as farmers see them, with the Sponsored tag (API #152). */
export function Renditions({ list, className }: { list: readonly Rendition[]; className?: string }) {
  if (list.length === 0) return <EmptyState compact title="No sizes yet" text="Sizes are made after the master is saved." />;
  return (
    <div className={cn('grid gap-3', className)}>
      {list.map((r) => (
        <figure key={`${r.placement}-${String(r.width)}x${String(r.height)}`} className="space-y-1">
          <div className="relative overflow-hidden rounded-xl border bg-surface-muted" style={{ aspectRatio: `${String(r.width)} / ${String(r.height)}` }}>
            <img src={r.url} alt={`${r.placement} preview`} className="size-full object-cover" loading="lazy" />
            <span className="absolute top-2 left-2 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white">Sponsored</span>
          </div>
          <figcaption className="text-xs text-muted-foreground">
            {r.placement} · {r.width}×{r.height}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
