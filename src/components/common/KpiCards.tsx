import * as m from 'framer-motion/m';
import { useEffect, useState } from 'react';

import { cn } from '@/lib/cn';

import { kpiIcon } from './visual';
import { STAT_GRID, StatCardSkeleton } from './skeletons';
import type { KpiSpec, Tone } from './types';

/** Per tone: card tint + border (same colour as the top line), icon tile, hint text, top line. */
const TONE: Record<Tone, { card: string; tile: string; text: string; bar: string }> = {
  orange: {
    card: 'from-[#ff3b1f]/10 to-[#ff3b1f]/[0.02] border-[#ff3b1f]/20 hover:border-[#ff3b1f]/40',
    tile: 'bg-[#ff3b1f]/10 dark:bg-[#ff3b1f]/18',
    text: 'text-[#e2361c] dark:text-[#ff7a5c]',
    bar: 'from-[#ff3b1f] to-[#ff7a1a]',
  },
  green: {
    card: 'from-emerald-500/10 to-emerald-500/[0.02] border-emerald-500/20 hover:border-emerald-500/40',
    tile: 'bg-emerald-500/12 dark:bg-emerald-500/18',
    text: 'text-emerald-700 dark:text-emerald-400',
    bar: 'from-emerald-500 to-emerald-300',
  },
  violet: {
    card: 'from-violet-500/10 to-violet-500/[0.02] border-violet-500/20 hover:border-violet-500/40',
    tile: 'bg-violet-500/12 dark:bg-violet-500/18',
    text: 'text-violet-700 dark:text-violet-400',
    bar: 'from-violet-500 to-violet-300',
  },
  blue: {
    card: 'from-sky-500/10 to-sky-500/[0.02] border-sky-500/20 hover:border-sky-500/40',
    tile: 'bg-sky-500/12 dark:bg-sky-500/18',
    text: 'text-sky-700 dark:text-sky-400',
    bar: 'from-sky-500 to-sky-300',
  },
  amber: {
    card: 'from-amber-500/12 to-amber-500/[0.02] border-amber-500/25 hover:border-amber-500/45',
    tile: 'bg-amber-500/14 dark:bg-amber-500/18',
    text: 'text-amber-700 dark:text-amber-400',
    bar: 'from-amber-500 to-amber-300',
  },
  rose: {
    card: 'from-rose-500/10 to-rose-500/[0.02] border-rose-500/20 hover:border-rose-500/40',
    tile: 'bg-rose-500/12 dark:bg-rose-500/18',
    text: 'text-rose-700 dark:text-rose-400',
    bar: 'from-rose-500 to-rose-300',
  },
};

/** Counts up from 0 when the number first renders. */
function AnimatedValue({ value }: { value: string }) {
  const match = /^([^\d-]*)(-?[\d,]+(?:\.\d+)?)(.*)$/.exec(value);
  const target = match === null ? NaN : Number(match[2]!.replace(/,/g, ''));
  const decimals = match?.[2]?.split('.')[1]?.length ?? 0;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (Number.isNaN(target)) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(target);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / 700);
      setShown(target * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  if (match === null) return <span>{value}</span>;
  const number = shown.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return (
    <span>
      <span className="sr-only">{value}</span>
      <span aria-hidden>
        {match[1]}
        {number}
        {match[3]}
      </span>
    </span>
  );
}

/** One number. */
export function KpiCard({ item, index = 0 }: { item: KpiSpec; index?: number }) {
  const tone = TONE[item.tone];
  const Icon = kpiIcon(item);
  // Outer layer animates in; the inner card owns the hover lift (framer's inline transform would win).
  return (
    <m.div
      initial={{ y: 12 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: index * 0.05 }}
      className="min-w-0"
    >
      <div
        className={cn(
          'group theme-fade card-hover relative h-full min-h-[92px] overflow-hidden rounded-card border bg-surface bg-gradient-to-br p-4 shadow-card',
          tone.card,
        )}
      >
        <span
          aria-hidden
          className={cn('absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r', tone.bar)}
        />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-muted-foreground" title={item.label}>
              {item.label}
            </div>
            <div
              className="mt-1.5 truncate text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl"
              title={item.value}
            >
              <AnimatedValue value={item.value} />
            </div>
          </div>
          <span
            aria-hidden
            className={cn(
              'grid size-9 shrink-0 place-items-center rounded-xl transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 sm:size-10',
              tone.tile,
              tone.text,
            )}
          >
            <Icon className="size-[18px] sm:size-5" strokeWidth={2} />
          </span>
        </div>
        {item.hint !== undefined && (
          <div className={cn('mt-1.5 truncate text-[11px] font-medium', tone.text)}>
            {item.hint}
          </div>
        )}
      </div>
    </m.div>
  );
}

export function KpiCards({
  items,
  loading,
  max = 4,
}: {
  items: KpiSpec[];
  loading: boolean;
  max?: number;
}) {
  if (loading) return <StatCardSkeleton count={max} />;
  return (
    <div className={STAT_GRID[max > 4 ? 6 : 4]}>
      {items.slice(0, max).map((k, i) => (
        <KpiCard key={k.label} item={k} index={i} />
      ))}
    </div>
  );
}
