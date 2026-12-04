import { useState, type KeyboardEvent, type ReactNode } from 'react';

import { cn } from '@/lib/cn';

import { C, R, arcs, type DonutPart } from './donutArcs';

/**
 * Parts of a whole as a ring. With `onSelect` an arc is a button: a click or Enter picks that part
 * (again = all), the other arcs dim. Pure SVG: no chart library on the first screen.
 */
export function Donut({
  parts,
  label,
  center,
  selected = null,
  onSelect,
  size = 172,
}: {
  parts: readonly DonutPart[];
  label: string;
  center: ReactNode;
  selected?: string | null;
  onSelect?: (key: string | null) => void;
  size?: number;
}) {
  const [hot, setHot] = useState<string | null>(null);
  const pick = (key: string) => onSelect?.(selected === key ? null : key);
  const onKey = (e: KeyboardEvent, key: string) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    pick(key);
  };
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="group" aria-label={label}>
        <circle cx="50" cy="50" r={R} fill="none" stroke="var(--surface-muted)" strokeWidth="12" />
        {arcs(parts).map((a) =>
          a.dash === 0 ? null : (
            <circle
              key={a.key}
              cx="50"
              cy="50"
              r={R}
              fill="none"
              stroke={a.color}
              strokeWidth={hot === a.key || selected === a.key ? 15 : 12}
              strokeDasharray={`${String(a.dash)} ${String(C - a.dash)}`}
              strokeDashoffset={-a.start}
              className={cn(
                'transition-[stroke-width,opacity] duration-300 ease-out',
                selected !== null && selected !== a.key && 'opacity-30',
                onSelect !== undefined && 'cursor-pointer outline-none',
              )}
              role={onSelect === undefined ? undefined : 'button'}
              tabIndex={onSelect === undefined ? undefined : 0}
              aria-pressed={onSelect === undefined ? undefined : selected === a.key}
              aria-label={`${a.label}: ${(a.share * 100).toFixed(0)}%`}
              onClick={onSelect === undefined ? undefined : () => pick(a.key)}
              onKeyDown={onSelect === undefined ? undefined : (e) => onKey(e, a.key)}
              onMouseEnter={() => setHot(a.key)}
              onMouseLeave={() => setHot(null)}
              onFocus={() => setHot(a.key)}
              onBlur={() => setHot(null)}
            />
          ),
        )}
      </svg>
      <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
        {center}
      </div>
    </div>
  );
}
