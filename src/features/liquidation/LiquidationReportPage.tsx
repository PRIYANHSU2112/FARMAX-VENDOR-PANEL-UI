import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';

import { useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { DataTable, type Column } from '@/components/data/DataTable';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import { rangeOf, type DateRange } from '@/components/data/dateRange';
import { PendingBanner } from '@/components/data/PendingApi';
import { Section } from '@/components/data/Section';
import { StatTiles } from '@/components/data/StatTiles';
import { Trend } from '@/components/data/Trend';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { downloadCsv } from '@/lib/csv';
import { formatInrShort, formatMoney, formatNumber, toNumber } from '@/lib/format';

import { TOOL } from './parts/labels';
import { LiquidationTabs } from './parts/LiquidationTabs';
import type { LiquidationReport } from './types';

const SCREEN = 'V-26b';
type FeeRow = LiquidationReport['feeRows'][number];
const FEE_COLUMNS: Column<FeeRow>[] = [
  { key: 'type', label: 'Fee', cell: (r) => r.type },
  { key: 'amount', label: 'Amount', align: 'right', cell: (r) => <span className="num">{formatMoney(toNumber(r.amount), true)}</span> },
];

/** @screen V-26b Liquidation report (Design Book p29): five headline numbers, results by tool, fees charged. */
export function LiquidationReportPage() {
  const [range, setRange] = useState<DateRange>(() => rangeOf('fy'));
  const query = useMemo(() => ({ from: range.from, to: range.to }), [range]);
  const report = useVendorQuery<LiquidationReport>('getVendorLiquidationReport', { query });

  return (
    <div className="space-y-5">
      <PageHeader title="Liquidation report" description="What the toolkit cleared, what it saved and what it cost" actions={<DateRangeFilter value={range} onChange={setRange} disabled={report.pending} />} />
      <LiquidationTabs active="report" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Five headline numbers" label="Headlines" state={report}>
        {(r) => (
          <StatTiles
            cols={3}
            items={[
              { label: 'Units cleared', value: formatNumber(r.unitsCleared) },
              { label: 'Value cleared', value: formatInrShort(toNumber(r.valueCleared)), tone: 'success' },
              { label: 'Realised discount', value: `${r.realisedDiscountPct.toFixed(1)}%` },
              { label: 'Write-off avoided', value: formatInrShort(toNumber(r.writeOffAvoided)), tone: 'success' },
              { label: 'Fees', value: formatInrShort(toNumber(r.fees)), tone: 'warning' },
            ]}
          />
        )}
      </Section>

      <div className="grid gap-5 xl:grid-cols-2">
        <Section screen={SCREEN} title="Results by tool" label="Value cleared per tool" state={report}>
          {(r) =>
            r.byTool.length === 0 ? (
              <EmptyState compact title="Nothing cleared in these dates" />
            ) : (
              <Trend data={r.byTool.map((t) => ({ tool: TOOL[t.tool].label, value: toNumber(t.value) }))} x="tool" series={[{ key: 'value', label: 'Value cleared', color: 'var(--primary)', kind: 'bar' }]} format="money" height={260} />
            )
          }
        </Section>
        <Section
          screen={SCREEN}
          title="Fees charged"
          label="Fees"
          state={report}
          actions={
            <Button
              size="sm"
              variant="outline"
              disabled={report.data === undefined || report.data.feeRows.length === 0}
              onClick={() =>
                downloadCsv(
                  `farmx-liquidation-fees-${range.from}-${range.to}.csv`,
                  ['Fee', 'Amount (INR)'],
                  (report.data?.feeRows ?? []).map((f) => [f.type, toNumber(f.amount)]),
                )
              }
            >
              <Download /> CSV
            </Button>
          }
        >
          {(r) => <DataTable columns={FEE_COLUMNS} rows={r.feeRows} rowKey={(f) => f.type} empty={<EmptyState compact title="No fees in these dates" />} />}
        </Section>
      </div>
    </div>
  );
}
