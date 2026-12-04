import type { ReactElement } from 'react';

import type { ChartKind, SectionKind } from '@/config/screens';
import { cn } from '@/lib/cn';

/**
 * The shape a part will have once its API exists: drawn in flat grey, never with numbers.
 * `pulse` = the same shape while real data loads.
 */
export function Ghost({
  kind,
  chart,
  pulse = false,
}: {
  kind: SectionKind;
  chart?: ChartKind | undefined;
  pulse?: boolean;
}) {
  const shape = chart === undefined ? KIND[kind] : CHART[chart];
  return (
    <div aria-hidden className={cn(pulse && 'animate-pulse')}>
      {shape()}
    </div>
  );
}

const W = ['92%', '74%', '84%', '64%', '80%', '70%'];
const BARS = [55, 82, 40, 94, 66, 76, 48, 88];

const bar = (className: string, width?: string) => (
  <span className={cn('ghost block', className)} style={width === undefined ? undefined : { width }} />
);

const lines = (n: number) => (
  <div className="space-y-2.5">
    {W.slice(0, n).map((w, i) => (
      <span key={i} className="ghost block h-3" style={{ width: w }} />
    ))}
  </div>
);

const donut = () => (
  <div className="flex flex-col items-center gap-5 sm:flex-row">
    <svg viewBox="0 0 120 120" className="size-32 shrink-0">
      <circle cx="60" cy="60" r="44" fill="none" stroke="var(--ghost)" strokeWidth="18" />
      <circle
        cx="60"
        cy="60"
        r="44"
        fill="none"
        stroke="var(--ghost-strong)"
        strokeWidth="18"
        strokeDasharray="120 277"
        transform="rotate(-90 60 60)"
      />
    </svg>
    <div className="w-full flex-1 space-y-3">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-2.5">
          {bar('size-2.5 shrink-0 rounded-full')}
          {bar('h-3 flex-1')}
          {bar('h-3 w-14')}
        </div>
      ))}
    </div>
  </div>
);

const columns = () => (
  <div className="flex h-36 items-end gap-2">
    {BARS.map((h, i) => (
      <span key={i} className="ghost block flex-1 rounded-b-none" style={{ height: `${String(h)}%` }} />
    ))}
  </div>
);

const rows = () => (
  <div className="space-y-3">
    {BARS.slice(0, 5).map((h, i) => (
      <div key={i} className="flex items-center gap-3">
        {bar('h-3 w-20 shrink-0')}
        {bar('h-3', `${String(h * 0.7)}%`)}
      </div>
    ))}
  </div>
);

const stacked = () => (
  <div className="space-y-3">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="flex items-center gap-3">
        {bar('h-3 w-24 shrink-0')}
        <div className="flex h-3 flex-1 gap-0.5 overflow-hidden rounded-full">
          {[40 - i * 4, 22, 18 + i * 3, 12].map((w, j) => (
            <span
              key={j}
              className="block h-full"
              style={{ width: `${String(w)}%`, background: j % 2 ? 'var(--ghost)' : 'var(--ghost-strong)' }}
            />
          ))}
        </div>
      </div>
    ))}
  </div>
);

const line = () => (
  <svg viewBox="0 0 300 120" preserveAspectRatio="none" className="h-36 w-full">
    {[30, 60, 90].map((y) => (
      <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="var(--ghost)" strokeWidth="1" />
    ))}
    <path
      d="M0 92 C40 80 60 52 100 58 S160 30 200 42 S260 20 300 28"
      fill="none"
      stroke="var(--ghost-strong)"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path
      d="M0 104 C40 96 70 82 110 84 S170 66 210 72 S260 58 300 62"
      fill="none"
      stroke="var(--ghost-strong)"
      strokeWidth="2"
      strokeDasharray="6 6"
    />
  </svg>
);

const traffic = () => (
  <div className="space-y-4">
    <div className="flex h-4 gap-1 overflow-hidden rounded-full">
      {[46, 24, 18, 12].map((w, i) => (
        <span
          key={i}
          className="block h-full"
          style={{ width: `${String(w)}%`, background: i % 2 ? 'var(--ghost)' : 'var(--ghost-strong)' }}
        />
      ))}
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="space-y-1.5">
          {bar('h-2.5 w-2/3')}
          {bar('h-4 w-1/2')}
        </div>
      ))}
    </div>
  </div>
);

const grid = () => (
  <div className="grid grid-cols-7 gap-1.5">
    {Array.from({ length: 28 }, (_, i) => (
      <span
        key={i}
        className="block aspect-square rounded-md"
        style={{ background: i % 5 === 0 ? 'var(--ghost-strong)' : 'var(--ghost)' }}
      />
    ))}
  </div>
);

const steps = () => (
  <div className="flex items-center">
    {[0, 1, 2, 3, 4].map((i) => (
      <div key={i} className="flex flex-1 items-center last:flex-none">
        <span className="ghost block size-6 shrink-0 rounded-full" />
        {i < 4 && <span className="ghost mx-1.5 block h-0.5 flex-1" />}
      </div>
    ))}
  </div>
);

const kpis = () => (
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="ghost-line space-y-2 rounded-xl p-3">
        {bar('h-2.5 w-2/3')}
        {bar('h-5 w-1/2')}
      </div>
    ))}
  </div>
);

const table = () => (
  <div className="divide-y divide-[var(--ghost)]">
    {[0, 1, 2, 3, 4].map((r) => (
      <div key={r} className="flex items-center gap-4 py-2.5">
        {bar(cn('h-3 w-28 shrink-0', r === 0 && 'h-2.5'))}
        {bar('h-3 flex-1')}
        {bar('hidden h-3 w-16 sm:block')}
        {bar('h-3 w-14')}
      </div>
    ))}
  </div>
);

const form = () => (
  <div className="space-y-4">
    {[0, 1, 2].map((i) => (
      <div key={i} className="space-y-1.5">
        {bar('h-2.5 w-24')}
        <span className="ghost-line block h-10 rounded-xl" />
      </div>
    ))}
  </div>
);

const action = () => (
  <div className="space-y-3">
    {lines(2)}
    <span className="ghost block h-10 w-40 rounded-xl" />
  </div>
);

const KIND: Record<SectionKind, () => ReactElement> = {
  kpi: kpis,
  chart: columns,
  table,
  form,
  action,
  viewer: () => lines(6),
  tracker: steps,
  card: () => lines(4),
  shell: () => lines(2),
};

const CHART: Record<ChartKind, () => ReactElement> = {
  donut,
  'stacked-bar': stacked,
  'row-bars': stacked,
  'forecast-band': line,
  'line-compare': line,
  bar: columns,
  funnel: rows,
  'heat-table': grid,
  sparkline: line,
  timeline: steps,
  'bin-map': grid,
  'fare-calendar': grid,
  'week-calendar': grid,
  'traffic-light': traffic,
  staircase: columns,
};
