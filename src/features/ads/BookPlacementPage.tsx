import { ChevronLeft, ChevronRight, Timer } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatDate, formatInrShort, formatMoney, toNumber } from '@/lib/format';

import { BookingStepper } from './parts/BookingStepper';
import { stepUrl } from './parts/labels';
import { NoDraft } from './parts/NoDraft';
import { SeatCalendar } from './parts/SeatCalendar';
import { useDraft } from './parts/useDraft';
import type { CalendarDay, FareQuote, Placement } from './types';

const SCREEN = 'V-16';
const monthOf = (d: Date) => `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const shiftMonth = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number);
  return monthOf(new Date(y ?? 0, (m ?? 1) - 1 + by, 1));
};
const monthName = (month: string) => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(`${month}-01T00:00:00`));
const x = (v: number) => `×${v.toFixed(2)}`;

/** @screen V-16 Book Ad Slot: placement and dates (Design Book p20): P1–P7 tiles, seat-map fares, fare breakdown, 15-minute hold. */
export function BookPlacementPage() {
  const navigate = useNavigate();
  const { bookingId, draft } = useDraft();
  const placements = useVendorQuery<Placement[]>('getVendorAdsPlacements');
  const [placementId, setPlacementId] = useState<string | null>(null);
  const [dates, setDates] = useState<string[]>([]);
  const [month, setMonth] = useState(() => monthOf(new Date()));
  const [seeded, setSeeded] = useState(false);
  if (draft.data !== undefined && !seeded) {
    setSeeded(true);
    setPlacementId(draft.data.placementId);
    setDates(draft.data.dates);
  }
  const calendar = useVendorQuery<CalendarDay[]>('getVendorAdsPlacementsByIdCalendar', { params: { id: placementId ?? '-' }, query: { month } }, placementId !== null);
  const quote = useVendorQuery<FareQuote>('postVendorAdsFareQuote', { body: { bookingId, placementId, dates } }, placementId !== null && dates.length > 0);
  const save = useVendorAction('patchVendorAdsBookingsById');
  const hold = useVendorAction<{ holdExpiresAt: string }>('postVendorAdsBookingsByIdHold');

  if (bookingId === null) return <NoDraft />;
  const picked = placements.data?.find((p) => p.placementId === placementId);

  const holdSeats = async () => {
    try {
      await save.run({ params: { id: bookingId }, body: { placementId, dates } });
      save.reset();
      await hold.run({ params: { id: bookingId }, body: { placementId, dates } });
      hold.reset();
      void navigate(stepUrl(2, bookingId));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Book an ad slot" description="Pick where the ad shows and on which days; fares move with demand like seats" />
      <BookingStepper step={1} bookingId={bookingId} holdExpiresAt={draft.data?.holdExpiresAt} />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Placement tiles P1-P7" label="Placement" state={placements}>
        {(list) => (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {list.map((p) => (
              <button
                key={p.placementId}
                type="button"
                aria-pressed={placementId === p.placementId}
                onClick={() => {
                  setPlacementId(p.placementId);
                  setDates([]);
                }}
                className={cn('panel space-y-2 p-4 text-left transition-shadow hover:ring-1 hover:ring-primary/40', placementId === p.placementId && 'ring-2 ring-primary')}
              >
                <p className="flex items-center gap-2">
                  <Pill tone="primary">{p.code}</Pill>
                  <span className="font-display font-semibold">{p.name}</span>
                </p>
                <p className="text-xs text-muted-foreground">{p.description}</p>
                <p className="text-xs">
                  {p.capacityPerDay} seats a day · {p.formats.join(', ')}
                </p>
                <p className="num text-sm font-semibold">from {formatInrShort(toNumber(p.baseFare))} / day</p>
              </button>
            ))}
          </div>
        )}
      </Section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section
          screen={SCREEN}
          title="Seat-map calendar"
          label={picked === undefined ? 'Days' : `Days · ${picked.code} ${picked.name}`}
          state={calendar}
          idle={placementId === null && 'Pick a placement first'}
          actions={
            <span className="inline-flex items-center gap-1">
              <Button size="icon-sm" variant="ghost" aria-label="Previous month" disabled={month <= monthOf(new Date())} onClick={() => setMonth((m) => shiftMonth(m, -1))}>
                <ChevronLeft />
              </Button>
              <span className="w-36 text-center text-sm font-medium">{monthName(month)}</span>
              <Button size="icon-sm" variant="ghost" aria-label="Next month" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
                <ChevronRight />
              </Button>
            </span>
          }
        >
          {(days) => <SeatCalendar month={month} days={days} selected={dates} onToggle={(d) => setDates((s) => (s.includes(d) ? s.filter((v) => v !== d) : [...s, d].sort()))} />}
        </Section>

        <div className="space-y-5">
          <Section screen={SCREEN} title="Fare breakdown" label="Fare" hint="Base × reach × season × fill × lead time, kept between floor and ceiling" state={quote} idle={dates.length === 0 && 'Pick days on the calendar'}>
            {(fq) => (
              <div className="space-y-3 text-sm">
                <ul className="max-h-64 space-y-1.5 overflow-y-auto">
                  {fq.lines.map((l) => (
                    <li key={l.date} className="rounded-lg bg-surface-muted/60 px-2.5 py-1.5">
                      <p className="flex justify-between font-medium">
                        <span>{formatDate(l.date)}</span>
                        <span className="num">{formatMoney(toNumber(l.fare))}</span>
                      </p>
                      <p className="num text-[11px] text-muted-foreground">
                        {formatMoney(toNumber(l.base))} {x(l.reach)} {x(l.season)} {x(l.fill)} {x(l.leadTime)}
                        {l.clamped !== null && <span className="ml-1 font-semibold text-warning">{l.clamped === 'FLOOR' ? 'floor' : 'ceiling'}</span>}
                      </p>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted-foreground">
                  Floor {formatMoney(toNumber(fq.floor))} · ceiling {formatMoney(toNumber(fq.ceiling))} a day
                </p>
              </div>
            )}
          </Section>
          <Section screen={SCREEN} title="Selection summary and hold" label="Your selection" state={quote} idle={dates.length === 0 && 'No days picked yet'}>
            {(fq) => (
              <div className="space-y-3">
                <p className="flex items-baseline justify-between">
                  <span className="text-sm text-muted-foreground">{dates.length} slot-days</span>
                  <span className="num font-display text-2xl font-bold">{formatMoney(toNumber(fq.total))}</span>
                </p>
                <p className="text-xs text-muted-foreground">Before GST. Seats are held for 15 minutes while you add the creative and pay.</p>
                <ActionButton
                  action={{ pending: save.pending || hold.pending, busy: save.busy || hold.busy, op: save.pending ? save.op : hold.op }}
                  className="w-full" disabled={dates.length === 0} onClick={() => void holdSeats()}>
                  <Timer /> Hold seats for 15 minutes
                </ActionButton>
              </div>
            )}
          </Section>
        </div>
      </div>
      {placements.data?.length === 0 && <EmptyState title="No placements on sale" />}
    </div>
  );
}
