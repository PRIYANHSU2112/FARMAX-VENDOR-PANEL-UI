import { CalendarClock, CircleMinus, Hourglass, Wallet } from 'lucide-react';

import { cn } from '@/lib/cn';
import { formatDate, formatInrShort, toNumber } from '@/lib/format';

import type { DashboardView } from '../types';

/** Four settlement tiles of the home board: settled today, in today's run, deductions, next payout. */
export function SettlementStrip({ s }: { s: DashboardView['settlement'] }) {
  const tiles = [
    { label: 'Settled today', value: formatInrShort(toNumber(s.settledToday)), icon: Wallet, tone: 'text-success bg-success/12' },
    { label: "In today's run", value: formatInrShort(toNumber(s.inTodaysRun)), icon: Hourglass, tone: 'text-primary-2 bg-primary-soft' },
    { label: 'Deductions', value: formatInrShort(toNumber(s.deductions)), hint: 'Ads, fees', icon: CircleMinus, tone: 'text-danger bg-danger/12' },
    {
      label: 'Next payout',
      value: s.nextPayout === null ? '—' : formatInrShort(toNumber(s.nextPayout.amount)),
      hint: s.nextPayout === null ? undefined : `${formatDate(s.nextPayout.at)}${s.nextPayout.account === null ? '' : ` · ${s.nextPayout.account}`}`,
      icon: CalendarClock,
      tone: 'text-info bg-info/12',
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-xl border bg-surface-muted/40 p-3">
          <span className={cn('grid size-8 place-items-center rounded-lg', t.tone)}>
            <t.icon className="size-4" aria-hidden />
          </span>
          <p className="mt-2.5 text-xs text-muted-foreground">{t.label}</p>
          <p className="num text-xl font-bold">{t.value}</p>
          {t.hint !== undefined && <p className="truncate text-[11px] text-muted-foreground">{t.hint}</p>}
        </div>
      ))}
    </div>
  );
}
