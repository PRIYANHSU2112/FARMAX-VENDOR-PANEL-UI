import { ArrowRight, Lock, TrendingDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { FilterSelect, SearchBox } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { Segmented } from '@/components/data/Segmented';
import { screenOf } from '@/config/lookup';
import { formatDate, formatInrShort, formatNumber, toNumber } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { LADDER_TIER, TOOL } from './parts/labels';
import { LadderEditor } from './parts/LadderEditor';
import { LiquidationTabs } from './parts/LiquidationTabs';
import type { FlaggedBatch, LadderCategory, LiqTool } from './types';

const SCREEN = 'V-22';
const THIS_WEEK = { nextTierWithinDays: 7 };

const COLUMNS: Column<FlaggedBatch>[] = [
  {
    key: 'batch',
    label: 'Batch',
    cell: (r) => (
      <span>
        <span className="font-medium">{r.item}</span> <span className="text-xs text-muted-foreground">{r.pack}</span>
        <span className="block font-mono text-xs text-muted-foreground">{r.batch}</span>
      </span>
    ),
  },
  {
    key: 'clocks',
    label: 'Expiry · in stock',
    cell: (r) => (
      <span className="num text-sm">
        <span className={r.daysToExpiry <= 30 ? 'font-semibold text-danger' : ''}>{r.daysToExpiry} d left</span>
        <span className="block text-xs text-muted-foreground">{r.daysSinceReceipt} d since receipt</span>
      </span>
    ),
  },
  { key: 'offtake', label: 'Off-take / week', align: 'right', cell: (r) => <span className="num">{formatNumber(r.offtakePerWeek)}</span> },
  { key: 'units', label: 'Units', align: 'right', cell: (r) => <span className="num">{formatNumber(r.units)}</span> },
  { key: 'tier', label: 'Tier', cell: (r) => <Pill tone={LADDER_TIER[r.tier].tone}>{LADDER_TIER[r.tier].label}</Pill> },
  { key: 'writeoff', label: 'Projected write-off', align: 'right', cell: (r) => <span className="num font-semibold text-danger">{formatInrShort(toNumber(r.projectedWriteOff))}</span> },
  {
    key: 'tool',
    label: 'Recommended',
    cell: (r) =>
      r.locked !== null ? (
        <Pill tone="muted">
          <Lock className="size-3" /> {r.locked === 'EXPIRED' ? 'Expired' : 'Quarantined'}
        </Pill>
      ) : r.recommendedTool === null ? (
        '—'
      ) : (
        <Link to={`${TOOL[r.recommendedTool].to}?batch=${encodeURIComponent(r.batchId)}`} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          {TOOL[r.recommendedTool].label} <ArrowRight className="size-3.5" />
        </Link>
      ),
  },
];

/** @screen V-22 Liquidation toolkit: batches (Design Book p25): two clocks, ladder tiers, recommended tool, ladder editor, alerts. */
export function LiquidationPage() {
  const [tool, setTool] = useState('');
  const [tier, setTier] = useState<'ALL' | '1' | '2' | '3'>('ALL');
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const query = useMemo(() => ({ tool: tool === '' ? undefined : tool, tier: tier === 'ALL' ? undefined : tier, q: q === '' ? undefined : q }), [tool, tier, q]);
  const list = useVendorList<FlaggedBatch>('getVendorLiquidationBatches', query);
  const alerts = useVendorList<FlaggedBatch>('getVendorLiquidationBatches', THIS_WEEK, 10);
  const ladder = useVendorQuery<LadderCategory[]>('getVendorLiquidationLadder');

  return (
    <div className="space-y-5">
      <PageHeader title="Liquidation" description="Batches at risk, with the tool most likely to clear each one before it expires" />
      <LiquidationTabs active="batches" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <ListPanel
        screen={SCREEN}
        title="Flagged batch table"
        label="Flagged batches"
        hint="Expired and quarantined rows are locked"
        source={list}
        columns={COLUMNS}
        rowKey={(r) => r.batchId}
        toolbar={
          <>
            <Segmented
              label="Tier"
              value={tier}
              onChange={setTier}
              options={[
                { value: 'ALL', label: 'All' },
                { value: '1', label: 'Tier 1' },
                { value: '2', label: 'Tier 2' },
                { value: '3', label: 'Tier 3' },
              ]}
            />
            <FilterSelect
              label="Recommended tool"
              value={tool}
              onChange={setTool}
              disabled={list.pending}
              options={[{ value: '', label: 'Any tool' }, ...(Object.keys(TOOL) as LiqTool[]).map((t) => ({ value: t, label: TOOL[t].label }))]}
            />
            <SearchBox value={text} onChange={setText} label="Search batches" placeholder="Item or batch" disabled={list.pending} />
          </>
        }
        empty={<EmptyState compact title="No flagged batches" text="Nothing is close to expiry or slow to sell." />}
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section screen={SCREEN} title="Expiry discount ladder editor" label="Discount ladder" hint="Per category, inside the guardrails of your agreement" state={ladder}>
          {(l) => (l.length === 0 ? <EmptyState compact title="No ladder yet" /> : <LadderEditor ladder={l} onSaved={() => void ladder.refetch()} />)}
        </Section>
        <Section screen={SCREEN} title="Alerts" label="Moving tier this week" state={{ ...alerts, data: alerts.isLoading ? undefined : alerts.rows }}>
          {(rows) =>
            rows.length === 0 ? (
              <EmptyState compact title="No batch moves tier this week" />
            ) : (
              <ul className="space-y-2">
                {rows.map((b) => (
                  <li key={b.batchId} className="flex items-start gap-2.5 rounded-xl border px-3 py-2 text-sm">
                    <TrendingDown className="mt-0.5 size-4 shrink-0 text-warning" />
                    <span className="min-w-0">
                      <span className="font-medium">{b.item}</span> <span className="font-mono text-xs">{b.batch}</span>
                      <span className="block text-xs text-muted-foreground">
                        {b.tier < 3 ? `Tier ${String(b.tier + 1)}` : 'Write-off'} from {b.nextTierOn === null ? 'this week' : formatDate(b.nextTierOn)} · {formatNumber(b.units)} units
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )
          }
        </Section>
      </div>
    </div>
  );
}
