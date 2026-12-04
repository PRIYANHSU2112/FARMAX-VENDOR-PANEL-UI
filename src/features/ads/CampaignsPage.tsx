import { CheckCircle2, PauseCircle, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import { rangeOf, type DateRange } from '@/components/data/dateRange';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { Segmented } from '@/components/data/Segmented';
import type { StatTone } from '@/components/data/StatTiles';
import { StatTiles } from '@/components/data/StatTiles';
import { screenOf } from '@/config/lookup';
import { formatMoney, formatNumber, toNumber } from '@/lib/format';

import { AdsTabs } from './parts/AdsTabs';
import type { Campaign, CampaignDetail } from './types';

const SCREEN = 'V-20a';
const STATUS: Record<Campaign['status'], { label: string; tone: StatTone }> = {
  LIVE: { label: 'Live', tone: 'success' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  ENDED: { label: 'Ended', tone: 'muted' },
};

const COLUMNS: Column<Campaign>[] = [
  { key: 'name', label: 'Campaign', cell: (r) => <span className="font-medium">{r.name}</span> },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Pill> },
  { key: 'bookings', label: 'Bookings', align: 'right', cell: (r) => <span className="num">{formatNumber(r.bookings)}</span> },
  { key: 'spend', label: 'Spend', align: 'right', cell: (r) => <span className="num">{formatMoney(toNumber(r.spend), true)}</span> },
  { key: 'impressions', label: 'Impressions', align: 'right', cell: (r) => <span className="num">{formatNumber(r.impressions)}</span> },
  { key: 'orders', label: 'Orders', align: 'right', cell: (r) => <span className="num">{formatNumber(r.orders)}</span> },
  { key: 'roas', label: 'ROAS', align: 'right', cell: (r) => <span className="num font-semibold">{r.roas.toFixed(1)}×</span> },
];

/** @screen V-20a Campaigns (Design Book p23): results per campaign and the eight serving conditions. */
export function CampaignsPage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('campaign');
  const [status, setStatus] = useState<Campaign['status'] | 'ALL'>('ALL');
  const [range, setRange] = useState<DateRange>(() => rangeOf('90d'));
  const query = useMemo(() => ({ status: status === 'ALL' ? undefined : status, from: range.from, to: range.to }), [status, range]);
  const list = useVendorList<Campaign>('getVendorAdsCampaigns', query);
  const detail = useVendorQuery<CampaignDetail>('getVendorAdsCampaignsById', { params: { id: selected ?? '-' } }, selected !== null);

  return (
    <div className="space-y-5">
      <PageHeader title="Campaigns" description="What each campaign spent and sold, and why a paused one is not serving" />
      <AdsTabs active="campaigns" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <ListPanel
        screen={SCREEN}
        title="Campaign rows"
        label="Campaigns"
        source={list}
        columns={COLUMNS}
        rowKey={(r) => r.campaignId}
        onOpen={(r) => setParams({ campaign: r.campaignId }, { replace: true })}
        toolbar={
          <>
            <Segmented
              label="Status"
              value={status}
              onChange={setStatus}
              options={[{ value: 'ALL', label: 'All' }, ...Object.entries(STATUS).map(([value, s]) => ({ value: value as Campaign['status'], label: s.label }))]}
            />
            <DateRangeFilter value={range} onChange={setRange} disabled={list.pending} />
          </>
        }
        empty={<EmptyState compact title="No campaigns in these dates" />}
      />

      {(detail.pending || selected !== null) && (
        <Section screen={SCREEN} title="Serving conditions" label={detail.data === undefined ? 'Serving conditions' : `Serving conditions · ${detail.data.name}`} state={detail}>
          {(c) => (
            <div className="space-y-4">
              {c.status === 'PAUSED' && (
                <p className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm">
                  <PauseCircle className="mt-0.5 size-4 shrink-0 text-warning" />
                  <span>
                    Paused{c.pauseReason === null ? '' : `: ${c.pauseReason}`}. Paused days are credited back as slot-days.
                  </span>
                </p>
              )}
              <StatTiles
                cols={3}
                items={[
                  { label: 'Conditions met', value: `${String(c.conditions.filter((x) => x.ok).length)} / ${String(c.conditions.length)}`, tone: c.conditions.every((x) => x.ok) ? 'success' : 'warning' },
                  { label: 'Credited slot-days', value: formatNumber(c.creditedSlotDays) },
                  { label: 'ROAS', value: `${c.roas.toFixed(1)}×` },
                ]}
              />
              <ul className="grid gap-2 sm:grid-cols-2">
                {c.conditions.map((x) => (
                  <li key={x.key} className="flex items-start gap-2 rounded-xl border px-3 py-2 text-sm">
                    {x.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-danger" />}
                    <span>
                      <span className="font-medium">{x.label}</span>
                      {x.detail !== null && <span className="block text-xs text-muted-foreground">{x.detail}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>
      )}
    </div>
  );
}
