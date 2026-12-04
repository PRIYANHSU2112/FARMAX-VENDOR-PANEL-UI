import { Download } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import { rangeOf, type DateRange } from '@/components/data/dateRange';
import { PendingBanner } from '@/components/data/PendingApi';
import { PositionDonut } from '@/components/data/position';
import { Section } from '@/components/data/Section';
import { Trend } from '@/components/data/Trend';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { useAuth } from '@/features/auth/useAuth';
import { downloadCsv } from '@/lib/csv';
import { formatDateTime, toNumber } from '@/lib/format';

import { AdSlotCard, FlaggedList, LeadsList, LicenceList } from './parts/HomeLists';
import { SettlementStrip } from './parts/SettlementStrip';
import { ExpiryTrafficLight, StockByNode } from './parts/StockAndExpiry';
import type { DashboardView } from './types';

const SCREEN = 'V-03';

const greeting = (h: number) => (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');

/** No dashboard export endpoint is documented: the CSV holds what the screen shows. */
function exportDashboard(d: DashboardView, range: DateRange) {
  const rows: (string | number)[][] = [
    ...d.position.map((p) => ['Consignment position', p.state, toNumber(p.value), p.units]),
    ['Settlement', 'Settled today', toNumber(d.settlement.settledToday), ''],
    ['Settlement', "In today's run", toNumber(d.settlement.inTodaysRun), ''],
    ['Settlement', 'Deductions', toNumber(d.settlement.deductions), ''],
    ...d.stockByNode.map((n) => ['Stock by node', n.node, toNumber(n.value), n.units]),
    ...d.expiry.map((e) => ['Expiry', e.tier, toNumber(e.value), '']),
    ...d.offtake.map((o) => ['Off-take', o.month, o.thisYear, o.lastYear]),
  ];
  downloadCsv(`farmx-vendor-home-${range.from}-${range.to}`, ['Part', 'Item', 'Value (₹) / this year', 'Units / last year'], rows);
}

/** @screen V-03 ERP home (Design Book p6): one dashboard read (API #36) feeds every card. */
export function HomePage() {
  const { me } = useAuth();
  const navigate = useNavigate();
  const [range, setRange] = useState<DateRange>(() => rangeOf('30d'));
  const dash = useVendorQuery<DashboardView>('getVendorDashboard', { query: { from: range.from, to: range.to } });
  const now = new Date();
  const first = (me?.fullName ?? '').split(' ')[0] ?? '';
  const d = dash.data;
  const span = 'min-w-0';

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${greeting(now.getHours())}${first === '' ? '' : `, ${first}`}`}
        description={
          <>
            {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}
            {d !== undefined && <> · data live to {formatDateTime(d.asOf)}</>}
          </>
        }
        actions={
          <>
            <DateRangeFilter value={range} onChange={setRange} />
            {/* @part Export */}
            <Button variant="outline" disabled={d === undefined} onClick={() => d !== undefined && exportDashboard(d, range)}>
              <Download /> Export
            </Button>
          </>
        }
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
        <Section screen={SCREEN} title="Consignment position" state={dash} className={`${span} md:col-span-2 xl:col-span-5`}>
          {(v) => (
            <PositionDonut parts={v.position} onSelect={(s) => s !== null && void navigate(`/consignments?state=${s}`)} />
          )}
        </Section>
        {/* Settlements and the ad card stack beside the tall position panel, so no gap is left. */}
        <div className={`${span} flex flex-col gap-4 md:col-span-2 xl:col-span-7`}>
          <Section screen={SCREEN} title="Settlement strip" label="Settlements" state={dash}>
            {(v) => <SettlementStrip s={v.settlement} />}
          </Section>
          <Section screen={SCREEN} title="Book Ad Slot card" label="Book Ad Slot" state={dash} className="flex-1" bodyClassName="flex flex-col">
            {(v) => <AdSlotCard ads={v.ads} />}
          </Section>
        </div>

        <Section screen={SCREEN} title="Liquidation flagged list" label="Liquidation" state={dash} className={`${span} xl:col-span-6`}>
          {(v) => <FlaggedList rows={v.flagged} />}
        </Section>
        <Section screen={SCREEN} title="Leads with SLA timers" label="Leads" state={dash} className={`${span} xl:col-span-6`}>
          {(v) => <LeadsList rows={v.leads} now={now.getTime()} />}
        </Section>

        <Section screen={SCREEN} title="Off-take vs last year" state={dash} className={`${span} md:col-span-2 xl:col-span-8`}>
          {(v) => (
            <Trend
              data={v.offtake}
              x="month"
              series={[
                { key: 'thisYear', label: 'This year', color: 'var(--primary)', kind: 'area' },
                { key: 'lastYear', label: 'Last year', color: 'var(--muted-foreground)', dashed: true },
              ]}
            />
          )}
        </Section>
        <Section screen={SCREEN} title="Licences" state={dash} className={`${span} md:col-span-2 xl:col-span-4`}>
          {(v) => <LicenceList rows={v.licences} />}
        </Section>

        <Section screen={SCREEN} title="Live stock by node" state={dash} className={`${span} md:col-span-2 xl:col-span-7`}>
          {(v) => <StockByNode rows={v.stockByNode} />}
        </Section>
        <Section screen={SCREEN} title="Expiry traffic light" state={dash} className={`${span} md:col-span-2 xl:col-span-5`}>
          {(v) => <ExpiryTrafficLight rows={v.expiry} writeOff={v.projectedWriteOff} />}
        </Section>
      </div>
    </div>
  );
}
