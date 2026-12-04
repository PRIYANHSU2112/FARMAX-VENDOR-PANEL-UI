import { cn } from '@/lib/cn';
import { formatInrShort, formatNumber, toNumber } from '@/lib/format';

import { Donut } from './Donut';

import { POSITION, type PositionPart, type PositionState } from './positionStates';

const partsOf = (parts: readonly PositionPart[]) =>
  POSITION.map((p) => {
    const hit = parts.find((x) => x.state === p.key);
    return { ...p, value: toNumber(hit?.value), units: hit?.units ?? 0 };
  });

/** Donut with the value, share and units of each state; an arc or a legend row picks a state. */
export function PositionDonut({
  parts,
  selected = null,
  onSelect,
  centerLabel = 'consigned',
}: {
  parts: readonly PositionPart[];
  selected?: PositionState | null;
  onSelect?: (state: PositionState | null) => void;
  centerLabel?: string;
}) {
  const rows = partsOf(parts);
  const total = rows.reduce((a, r) => a + r.value, 0);
  const pick = onSelect as ((key: string | null) => void) | undefined;
  return (
    <div className="@container">
      <div className="flex flex-col items-center gap-5 @md:flex-row @md:items-center @md:gap-7">
        <Donut
          parts={rows.map((r) => ({ key: r.key, label: r.label, value: r.value, color: r.color }))}
          label="Consignment position"
          selected={selected}
          {...(pick === undefined ? {} : { onSelect: pick })}
          center={
            <>
              <span className="num text-2xl font-bold">{formatInrShort(total)}</span>
              <span className="text-[11px] text-muted-foreground">{centerLabel}</span>
            </>
          }
        />
        <ul className="grid w-full flex-1 grid-cols-1 gap-1.5 @sm:grid-cols-2 @md:grid-cols-1 @xl:grid-cols-2">
          {rows.map((r) => {
            const share = total === 0 ? 0 : (r.value / total) * 100;
            const on = selected === r.key;
            return (
              <li key={r.key}>
                <button
                  type="button"
                  disabled={onSelect === undefined}
                  onClick={() => onSelect?.(on ? null : r.key)}
                  aria-pressed={onSelect === undefined ? undefined : on}
                  className={cn(
                    'flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors enabled:hover:bg-surface-muted',
                    on && 'bg-surface-muted',
                    selected !== null && !on && 'opacity-50',
                  )}
                >
                  <span className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs text-muted-foreground">{r.label}</span>
                    <span className="num block text-base font-bold">{formatInrShort(r.value)}</span>
                    <span className="block text-[11px] text-muted-foreground tabular-nums">
                      {share.toFixed(0)}% · {formatNumber(r.units)} units
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** One row's position as a 4-state stacked bar (V-07a list). */
export function PositionBar({ parts, className }: { parts: readonly PositionPart[]; className?: string }) {
  const rows = partsOf(parts);
  const total = rows.reduce((a, r) => a + r.value, 0);
  return (
    <div
      role="img"
      aria-label={rows
        .map((r) => `${r.label} ${total === 0 ? 0 : Math.round((r.value / total) * 100)}%`)
        .join(', ')}
      className={cn('flex h-2.5 w-full min-w-24 gap-px overflow-hidden rounded-full bg-surface-muted', className)}
    >
      {rows.map((r) =>
        r.value <= 0 ? null : (
          <span
            key={r.key}
            title={`${r.label}: ${formatInrShort(r.value)}`}
            className="block h-full"
            style={{ width: `${String((r.value / total) * 100)}%`, background: r.color }}
          />
        ),
      )}
    </div>
  );
}
