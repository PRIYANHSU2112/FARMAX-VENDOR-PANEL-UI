import { Snowflake } from 'lucide-react';

import { formatInrShort, formatNumber, toNumber } from '@/lib/format';

import type { DashboardView } from '../types';

export function StockByNode({ rows }: { rows: DashboardView['stockByNode'] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {rows.map((n) => (
        <div key={n.nodeId} className="rounded-xl border bg-surface-muted/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold">{n.node}</p>
            {n.cold && (
              <span className="flex items-center gap-1 rounded-full bg-info/12 px-2 py-0.5 text-[10px] font-semibold text-info">
                <Snowflake className="size-3" aria-hidden /> 2–8 °C
              </span>
            )}
          </div>
          <p className="num mt-1 text-xl font-bold">{formatNumber(n.units)} <span className="text-xs font-medium text-muted-foreground">units</span></p>
          <p className="text-xs text-muted-foreground">{formatInrShort(toNumber(n.value))} on hand</p>
          {n.fillPercent !== null && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-muted" role="img" aria-label={`${String(n.fillPercent)}% of allotted bins used`}>
              <span className="block h-full rounded-full bg-flame" style={{ width: `${String(Math.min(100, n.fillPercent))}%` }} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

const TIERS = [
  { key: 'safe', label: '> 90 days', color: 'var(--success)' },
  { key: 'tier1', label: 'Tier 1', color: 'var(--warning)' },
  { key: 'tier2', label: 'Tier 2', color: 'var(--primary-2)' },
  { key: 'tier3', label: 'Tier 3', color: 'var(--danger)' },
] as const;

/** Expiry traffic light: value by tier as one bar + projected write-off. */
export function ExpiryTrafficLight({ rows, writeOff }: { rows: DashboardView['expiry']; writeOff: string | null }) {
  const parts = TIERS.map((t) => ({ ...t, value: toNumber(rows.find((r) => r.tier === t.key)?.value) }));
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <div className="space-y-4">
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-full bg-surface-muted">
        {parts.map((p) =>
          p.value <= 0 ? null : (
            <span key={p.key} title={`${p.label}: ${formatInrShort(p.value)}`} className="block h-full" style={{ width: `${String((p.value / total) * 100)}%`, background: p.color }} />
          ),
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {parts.map((p) => (
          <div key={p.key}>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-2 rounded-full" style={{ background: p.color }} /> {p.label}
            </p>
            <p className="num text-base font-bold">{formatInrShort(p.value)}</p>
          </div>
        ))}
      </div>
      {writeOff !== null && (
        <p className="rounded-xl bg-danger/8 px-3 py-2 text-xs">
          Projected write-off <span className="num font-bold text-danger">{formatInrShort(toNumber(writeOff))}</span>
        </p>
      )}
    </div>
  );
}
