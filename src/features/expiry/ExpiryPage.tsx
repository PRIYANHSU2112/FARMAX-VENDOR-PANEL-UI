import { Lock, TrendingDown } from 'lucide-react';
import { useMemo, useState } from 'react';

import { listSection, useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { FilterSelect, SearchBox } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { StackBar } from '@/components/data/StackBar';
import { StatTiles } from '@/components/data/StatTiles';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatInrShort, formatNumber, toNumber } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { ExpiryTabs } from './parts/ExpiryTabs';
import { TIER } from './parts/tiers';
import type { ExpiryBatch, ExpirySummary, Tier } from './types';

const SCREEN = 'V-10a';

const COLUMNS: Column<ExpiryBatch>[] = [
  {
    key: 'batch',
    label: 'Item · batch',
    cell: (r) => (
      <span className={cn(r.tier === 'EXPIRED' && 'opacity-60')}>
        <span className="flex items-center gap-1 font-medium">
          {r.tier === 'EXPIRED' && <Lock className="size-3.5" aria-label="Blocked from sale" />} {r.item}
        </span>
        <span className="block font-mono text-xs text-muted-foreground">{r.batch}</span>
      </span>
    ),
  },
  { key: 'node', label: 'Node', cell: (r) => r.node },
  {
    key: 'life',
    label: 'Shelf life left',
    minWidth: 150,
    cell: (r) => (
      <span className="flex items-center gap-2">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: TIER[r.tier].color }} aria-label={TIER[r.tier].label} />
        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-muted">
          <span className="block h-full" style={{ width: `${String(Math.max(0, Math.min(100, r.shelfLifeLeftPct)))}%`, background: TIER[r.tier].color }} />
        </span>
        <span className="num text-xs">{r.daysLeft > 0 ? `${formatNumber(r.daysLeft)} d` : 'Expired'}</span>
      </span>
    ),
  },
  { key: 'ladder', label: 'Ladder', cell: (r) => (r.ladderStep === null ? '—' : <Pill tone="info">{`Step ${String(r.ladderStep)} · ${String(r.discountPct ?? 0)}% off`}</Pill>) },
  { key: 'offtake', label: 'Weekly off-take', align: 'right', cell: (r) => <span className="num">{formatNumber(r.weeklyOfftake)}</span> },
  { key: 'writeoff', label: 'Projected write-off', align: 'right', cell: (r) => <span className="num font-semibold text-danger">{formatInrShort(toNumber(r.projectedWriteOff))}</span> },
];

/** @screen V-10a Expiry panel (Design Book p11): value at risk by tier, ladder, traffic-light batches. */
export function ExpiryPage() {
  const [tier, setTier] = useState<Tier | ''>('');
  const [node, setNode] = useState('');
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const summary = useVendorQuery<ExpirySummary>('getVendorExpirySummary');
  const nodes = useVendorQuery<{ nodeId: string; name: string }[]>('getNodes');
  const query = useMemo(() => ({ tier: tier === '' ? undefined : tier, node: node === '' ? undefined : node, q: q === '' ? undefined : q }), [tier, node, q]);
  const list = useVendorList<ExpiryBatch>('getVendorExpiryBatches', query);

  // Ladder steps of the batches listed (one line per step).
  const steps = [...new Map(list.rows.filter((r) => r.ladderStep !== null).map((r) => [r.ladderStep, r])).values()].sort((a, b) => (a.ladderStep ?? 0) - (b.ladderStep ?? 0));

  return (
    <div className="space-y-5">
      <PageHeader title="Expiry" description="Shelf life left on your stock, the discount ladder and what may be written off" actions={<ExpiryTabs active="shelf" />} />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Section screen={SCREEN} title="Value at risk by tier" state={summary}>
          {(s) => (
            <div className="space-y-5">
              <StackBar
                parts={s.tiers.map((t) => ({ key: t.tier, label: TIER[t.tier].label.split(' · ')[0] ?? t.tier, value: toNumber(t.value), color: TIER[t.tier].color }))}
                format={formatInrShort}
              />
              <StatTiles
                cols={4}
                items={[
                  ...s.tiers.map((t) => ({ label: TIER[t.tier].label, value: formatNumber(t.batches), hint: `${formatNumber(t.units)} units`, tone: TIER[t.tier].tone })),
                ]}
              />
              <p className="flex items-center gap-2 rounded-xl bg-danger/8 px-3 py-2 text-sm">
                <TrendingDown className="size-4 text-danger" /> Projected write-off in {s.quarter}:
                <span className="num font-bold text-danger">{formatInrShort(toNumber(s.projectedWriteOff))}</span>
              </p>
            </div>
          )}
        </Section>
        <Section screen={SCREEN} title="Vendor ladder" label="Your discount ladder" hint="Steps of the batches listed below" state={listSection(list)}>
          {() =>
            steps.length === 0 ? (
              <EmptyState compact title="No batch on the ladder" text="Discounts start when a batch turns amber." />
            ) : (
              <ol className="space-y-2">
                {steps.map((r, i) => (
                  <li key={r.ladderStep} className="flex items-center gap-3" style={{ paddingLeft: `${String(i * 12)}px` }}>
                    <span className="grid size-8 place-items-center rounded-lg bg-primary-soft text-xs font-bold text-primary">{r.ladderStep}</span>
                    <span className="text-sm">{r.discountPct ?? 0}% off</span>
                    <span className="ml-auto text-xs text-muted-foreground">{formatNumber(list.rows.filter((x) => x.ladderStep === r.ladderStep).length)} batches</span>
                  </li>
                ))}
              </ol>
            )
          }
        </Section>
      </div>

      <ListPanel
        screen={SCREEN}
        title="Batch table"
        label="Batches"
        source={list}
        columns={COLUMNS}
        rowKey={(r) => r.batchId}
        toolbar={
          <>
            <FilterSelect
              label="Tier"
              value={tier}
              onChange={setTier}
              disabled={list.pending}
              options={[{ value: '', label: 'All tiers' }, ...(['GREEN', 'AMBER', 'RED', 'EXPIRED'] as const).map((t) => ({ value: t, label: TIER[t].label.split(' · ')[0] ?? t }))]}
            />
            <FilterSelect label="Node" value={node} onChange={setNode} disabled={list.pending} options={[{ value: '', label: 'All nodes' }, ...(nodes.data ?? []).map((n) => ({ value: n.nodeId, label: n.name }))]} />
            <SearchBox value={text} onChange={setText} label="Search batches" placeholder="Item or batch" disabled={list.pending} />
          </>
        }
        empty={<EmptyState compact title="No batches match" />}
      />
    </div>
  );
}
