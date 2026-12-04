import { CalendarCheck } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import type { StatTone } from '@/components/data/StatTiles';
import { Input } from '@/components/ui/input';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatDate, formatInrShort, formatNumber, toNumber } from '@/lib/format';

import { LiquidationTabs } from './parts/LiquidationTabs';
import type { YearEndPeriod } from './types';

const SCREEN = 'V-25b';
const STATE: Record<YearEndPeriod['state'], { label: string; tone: StatTone }> = {
  BOOKED: { label: 'Booked', tone: 'success' },
  PENDING: { label: 'Pending approval', tone: 'warning' },
  OPEN: { label: 'Open to book', tone: 'info' },
};

/** @screen V-25b Year-end clearance calendar (Design Book p28): calendar and fiscal year-ends, plan-by dates, SKU booking under the stacking cap. */
export function YearEndPage() {
  const calendar = useVendorQuery<YearEndPeriod[]>('getVendorLiquidationYearEndCalendar');
  const book = useVendorAction('postVendorLiquidationYearEndSales');
  const [periodId, setPeriodId] = useState<string | null>(null);
  const [pcts, setPcts] = useState<Record<string, number>>({});
  const period = calendar.data?.find((p) => p.periodId === periodId);
  const chosen = period?.skus.filter((s) => (pcts[s.sku] ?? 0) > 0) ?? [];
  const overCap = chosen.some((s) => (pcts[s.sku] ?? 0) > s.stackingCapPct);

  return (
    <div className="space-y-5">
      <PageHeader title="Year-end clearance" description="Plan the March and December clearances before their plan-by dates" />
      <LiquidationTabs active="year-end" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Year-end timeline" label="Periods" state={calendar}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState compact title="No year-end periods ahead" />
          ) : (
            <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {list.map((p) => (
                <li key={p.periodId}>
                  <button
                    type="button"
                    aria-pressed={periodId === p.periodId}
                    onClick={() => {
                      setPeriodId(p.periodId);
                      setPcts({});
                    }}
                    className={cn('panel w-full space-y-2 p-4 text-left transition-shadow hover:ring-1 hover:ring-primary/40', periodId === p.periodId && 'ring-2 ring-primary')}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold">{p.label}</span>
                      <Pill tone={STATE[p.state].tone}>{STATE[p.state].label}</Pill>
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {p.kind === 'FISCAL' ? 'Fiscal' : 'Calendar'} year-end · {formatDate(p.from)} – {formatDate(p.to)}
                    </span>
                    <span className="block text-sm">Plan by {formatDate(p.planBy)}</span>
                    <span className="num block text-sm font-semibold">{formatInrShort(toNumber(p.flaggedStockValue))} flagged stock</span>
                  </button>
                </li>
              ))}
            </ol>
          )
        }
      </Section>

      <Section screen={SCREEN} title="SKU list and booking" label={period === undefined ? 'SKUs' : `SKUs · ${period.label}`} state={calendar} idle={period === undefined && 'Pick a period'}>
        {() =>
          period === undefined ? null : period.state !== 'OPEN' ? (
            <p className="text-sm text-muted-foreground">{STATE[period.state].label}: this period cannot be booked again.</p>
          ) : (
            <div className="space-y-4">
              <ul className="divide-y rounded-xl border">
                {period.skus.map((s) => {
                  const pct = pcts[s.sku] ?? 0;
                  return (
                    <li key={s.sku} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm">
                      <span className="min-w-0">
                        <span className="font-medium">{s.item}</span> <span className="text-xs text-muted-foreground">{s.pack}</span>
                        <span className="block text-xs text-muted-foreground">
                          {formatNumber(s.units)} units · cap {s.stackingCapPct}% with other offers
                        </span>
                      </span>
                      <label className="flex items-center gap-2 text-xs">
                        Discount %
                        <Input
                          inputMode="numeric"
                          aria-label={`${s.item} discount %`}
                          aria-invalid={pct > s.stackingCapPct}
                          value={pct === 0 ? '' : String(pct)}
                          onChange={(e) => setPcts((all) => ({ ...all, [s.sku]: Math.min(99, Number(e.target.value.replace(/\D/g, '')) || 0) }))}
                          className="w-20"
                        />
                      </label>
                    </li>
                  );
                })}
              </ul>
              {overCap && <p className="text-sm text-danger">A discount is above its stacking cap.</p>}
              <div className="flex justify-end">
                <ActionButton
                  action={book}
                  disabled={chosen.length === 0 || overCap}
                  onClick={() =>
                    void book
                      .run({ body: { periodId: period.periodId, skus: chosen.map((s) => ({ sku: s.sku, discountPct: pcts[s.sku] })) } })
                      .then(() => {
                        book.reset();
                        toast.success('Year-end clearance booked');
                        void calendar.refetch();
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <CalendarCheck /> Book {chosen.length > 0 ? `${String(chosen.length)} SKUs` : 'clearance'}
                </ActionButton>
              </div>
            </div>
          )
        }
      </Section>
    </div>
  );
}
