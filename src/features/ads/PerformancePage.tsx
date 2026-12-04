import { CalendarClock, EyeOff, FileSpreadsheet, FileText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import type { MasterItem } from '@/api/master';
import { isServed, useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import { rangeOf, type DateRange } from '@/components/data/dateRange';
import { DownloadButton } from '@/components/data/DownloadButton';
import { Funnel } from '@/components/data/Funnel';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { FilterSelect } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { StatTiles } from '@/components/data/StatTiles';
import { Trend } from '@/components/data/Trend';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { formatInrShort, formatMoney, formatNumber, toNumber } from '@/lib/format';

import { AdsTabs } from './parts/AdsTabs';
import { PRODUCTION } from './parts/labels';
import type { PerfFunnel, PerfSummary, Placement, TerritoryPerf } from './types';

const SCREEN = 'V-21';

/** Fewer than 25 farms: the backend sends null so no farm can be singled out. */
function Small<T extends number | string>({ value, show }: { value: T | null; show: (v: T) => string }) {
  if (value === null)
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" title="Hidden: fewer than 25 farms">
        <EyeOff className="size-3" /> &lt;25
      </span>
    );
  return <span className="num">{show(value)}</span>;
}

const COLUMNS: Column<TerritoryPerf>[] = [
  { key: 'mandal', label: 'Mandal', cell: (r) => <span className="font-medium">{r.mandal}</span> },
  { key: 'type', label: 'Production type', cell: (r) => r.productionType },
  { key: 'farms', label: 'Farms', align: 'right', cell: (r) => <Small value={r.farms} show={formatNumber} /> },
  { key: 'impressions', label: 'Impressions', align: 'right', cell: (r) => <Small value={r.impressions} show={formatNumber} /> },
  { key: 'clicks', label: 'Clicks', align: 'right', cell: (r) => <Small value={r.clicks} show={formatNumber} /> },
  { key: 'orders', label: 'Orders', align: 'right', cell: (r) => <Small value={r.orders} show={formatNumber} /> },
  { key: 'gmv', label: 'GMV', align: 'right', cell: (r) => <Small value={r.gmv} show={(v) => formatMoney(toNumber(v), true)} /> },
];

/** @screen V-21 Ad performance report (Design Book p24): KPI row, funnel, GMV vs spend, territory table, export. */
export function PerformancePage() {
  const [range, setRange] = useState<DateRange>(() => rangeOf('30d'));
  const [placement, setPlacement] = useState('');
  const [territory, setTerritory] = useState('');
  const [production, setProduction] = useState('');
  const placements = useVendorQuery<Placement[]>('getVendorAdsPlacements');
  const territories = useVendorQuery<MasterItem[]>('getMasterTerritories');
  const query = useMemo(
    () => ({
      from: range.from,
      to: range.to,
      placementId: placement === '' ? undefined : placement,
      territory: territory === '' ? undefined : territory,
      productionType: production === '' ? undefined : production,
    }),
    [range, placement, territory, production],
  );
  const summary = useVendorQuery<PerfSummary>('getVendorAdsPerformanceSummary', { query });
  const funnel = useVendorQuery<PerfFunnel>('getVendorAdsPerformanceFunnel', { query });
  const rows = useVendorList<TerritoryPerf>('getVendorAdsPerformanceByTerritory', query);

  return (
    <div className="space-y-5">
      <PageHeader title="Ad performance" description="Reach, clicks and the sales your ads brought in; small groups stay hidden" />
      <AdsTabs active="performance" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="panel flex flex-wrap items-center gap-2 p-3">
        <DateRangeFilter value={range} onChange={setRange} disabled={summary.pending} />
        <FilterSelect
          label="Placement"
          value={placement}
          onChange={setPlacement}
          disabled={summary.pending}
          options={[{ value: '', label: 'All placements' }, ...(placements.data ?? []).map((p) => ({ value: p.placementId, label: `${p.code} ${p.name}` }))]}
        />
        <FilterSelect
          label="Territory"
          value={territory}
          onChange={setTerritory}
          disabled={summary.pending}
          options={[{ value: '', label: 'All territories' }, ...(territories.data ?? []).map((t) => ({ value: t.code, label: t.label }))]}
        />
        <FilterSelect label="Production type" value={production} onChange={setProduction} disabled={summary.pending} options={[{ value: '', label: 'All production types' }, ...PRODUCTION.map((p) => ({ value: p, label: p }))]} />
      </div>

      <Section screen={SCREEN} title="KPI row" label="Results" state={summary}>
        {(s) => (
          <StatTiles
            items={[
              { label: 'Impressions', value: formatNumber(s.impressions) },
              { label: 'Unique farms', value: formatNumber(s.uniqueFarms) },
              { label: 'Clicks', value: formatNumber(s.clicks) },
              { label: 'Sales-call bookings', value: formatNumber(s.salesCalls) },
              { label: 'Attributed GMV', value: formatInrShort(toNumber(s.gmv)), tone: 'success' },
              { label: 'Ad spend', value: formatInrShort(toNumber(s.spend)) },
              { label: 'ROAS', value: `${s.roas.toFixed(1)}×`, tone: s.roas >= 1 ? 'success' : 'warning' },
              { label: 'CTR', value: `${(s.ctr * 100).toFixed(2)}%` },
            ]}
          />
        )}
      </Section>

      <div className="grid gap-5 xl:grid-cols-2">
        <Section screen={SCREEN} title="Funnel" label="Impression to order" state={funnel}>
          {(f) => (f.steps.length === 0 ? <EmptyState compact title="No activity in these dates" /> : <Funnel steps={f.steps} />)}
        </Section>
        <Section screen={SCREEN} title="GMV vs spend" label="GMV vs spend by week" state={funnel}>
          {(f) =>
            f.weeks.length === 0 ? (
              <EmptyState compact title="No weeks in these dates" />
            ) : (
              <Trend
                data={f.weeks}
                x="week"
                series={[
                  { key: 'gmv', label: 'Attributed GMV', color: 'var(--primary)' },
                  { key: 'spend', label: 'Spend', color: 'var(--flame, var(--warning))', dashed: true },
                ]}
                format="money"
                height={260}
              />
            )
          }
        </Section>
      </div>

      <ListPanel
        screen={SCREEN}
        title="Territory table"
        label="By mandal and production type"
        hint="Cells with fewer than 25 farms are hidden"
        source={rows}
        columns={COLUMNS}
        rowKey={(r) => r.rowId}
        empty={<EmptyState compact title="No territory rows in these dates" />}
      />

      <Section screen={SCREEN} title="Export" label="Export" state={{ data: true, pending: !isServed('getVendorAdsPerformanceExport'), error: null, refetch: () => undefined }}>
        {() => (
          <div className="flex flex-wrap items-center gap-2">
            <DownloadButton op="getVendorAdsPerformanceExport" input={{ query: { ...query, format: 'XLSX' } }} name="farmx-ad-performance.xlsx" variant="outline">
              <FileSpreadsheet /> XLSX
            </DownloadButton>
            <DownloadButton op="getVendorAdsPerformanceExport" input={{ query: { ...query, format: 'PDF' } }} name="farmx-ad-performance.pdf" variant="outline">
              <FileText /> PDF
            </DownloadButton>
            <Button asChild variant="ghost">
              <Link to="/reports">
                <CalendarClock /> Weekly schedule in Reports
              </Link>
            </Button>
          </div>
        )}
      </Section>
    </div>
  );
}
