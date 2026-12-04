import { BadgeCheck, Flame, PhoneCall } from 'lucide-react';
import { Link } from 'react-router';

import { EmptyState } from '@/components/common/states';
import { cn } from '@/lib/cn';
import { formatDate, formatInrShort, formatNumber, toNumber } from '@/lib/format';

import type { DashboardView } from '../types';

/** Days left as a coloured pill: red ≤ 30, amber ≤ 60, else neutral. */
export function DaysPill({ days, unit = 'd' }: { days: number; unit?: string }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ring-1 ring-inset',
        days <= 30 ? 'bg-danger/12 text-danger ring-danger/25' : days <= 60 ? 'bg-warning/12 text-warning ring-warning/25' : 'bg-surface-muted text-muted-foreground ring-border',
      )}
    >
      {days}
      {unit}
    </span>
  );
}

export function FlaggedList({ rows }: { rows: DashboardView['flagged'] }) {
  if (rows.length === 0) return <EmptyState compact title="Nothing flagged" text="No batch is near expiry or past day 150." />;
  return (
    <ul className="-mx-2 divide-y">
      {rows.slice(0, 5).map((r) => (
        <li key={r.batchId} className="flex items-center gap-3 px-2 py-2.5">
          <Flame className="size-4 shrink-0 text-danger" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{r.sku}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {r.batch} · try {r.tool}
            </span>
          </span>
          <DaysPill days={r.daysToExpiry} />
        </li>
      ))}
    </ul>
  );
}

/** SLA of 2 working hours: red under 30 minutes left, amber under an hour. */
export function LeadsList({ rows, now }: { rows: DashboardView['leads']; now: number }) {
  if (rows.length === 0) return <EmptyState compact title="No new leads" text="Leads from farms in your territories land here." />;
  return (
    <ul className="-mx-2 divide-y">
      {rows.slice(0, 5).map((r) => {
        const left = Math.round((new Date(r.slaDueAt).getTime() - now) / 60_000);
        return (
          <li key={r.leadId} className="flex items-center gap-3 px-2 py-2.5">
            <span className="rounded-md bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold text-primary">{r.score}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{r.farm}</span>
              <span className="block truncate text-xs text-muted-foreground">{r.territory}</span>
            </span>
            <span
              className={cn(
                'flex items-center gap-1 text-xs font-semibold tabular-nums',
                left < 30 ? 'text-danger' : left < 60 ? 'text-warning' : 'text-muted-foreground',
              )}
            >
              <PhoneCall className="size-3.5" aria-hidden />
              {left <= 0 ? 'SLA missed' : left < 60 ? `${String(left)}m` : `${String(Math.floor(left / 60))}h ${String(left % 60)}m`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function LicenceList({ rows }: { rows: DashboardView['licences'] }) {
  if (rows.length === 0) return <EmptyState compact title="No licence expiring" text="Licences due in 90 days show here." />;
  return (
    <div className="space-y-3">
      <ul className="-mx-2 divide-y">
        {rows.slice(0, 4).map((r) => (
          <li key={r.licenceId} className="flex items-center gap-3 px-2 py-2.5">
            <BadgeCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{r.name}</span>
              <span className="block text-xs text-muted-foreground">Expires {formatDate(r.expiresOn)}</span>
            </span>
            <DaysPill days={r.daysLeft} />
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-muted-foreground">Listings and live ads pause automatically on expiry.</p>
    </div>
  );
}

export function AdSlotCard({ ads }: { ads: DashboardView['ads'] }) {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">Ad wallet</p>
          <p className="num text-2xl font-bold">{formatInrShort(toNumber(ads.walletBalance))}</p>
        </div>
        <p className="text-xs text-muted-foreground">{formatNumber(ads.liveBookings)} live {ads.liveBookings === 1 ? 'booking' : 'bookings'}</p>
      </div>
      {ads.nextPremium.length > 0 && (
        <div>
          <p className="mb-2 text-xs text-muted-foreground">Next premium dates · P1 Home hero</p>
          <div className="grid grid-cols-4 gap-1.5">
            {ads.nextPremium.slice(0, 4).map((d) => (
              <div
                key={d.date}
                className={cn('rounded-lg border p-2 text-center', d.free ? 'border-success/30 bg-success/8' : 'opacity-50')}
              >
                <p className="text-[11px] text-muted-foreground">{formatDate(d.date).slice(0, 6)}</p>
                <p className="num text-sm font-bold">{formatInrShort(toNumber(d.fare))}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      <Link
        to="/ads/book"
        className="mt-auto flex h-10 items-center justify-center rounded-xl bg-flame text-sm font-medium text-white transition hover:brightness-105"
      >
        + Book a slot
      </Link>
    </div>
  );
}
