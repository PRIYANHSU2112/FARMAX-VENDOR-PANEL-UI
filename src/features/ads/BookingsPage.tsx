import { CalendarPlus, FileText, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { type Column } from '@/components/data/DataTable';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import { rangeOf, type DateRange } from '@/components/data/dateRange';
import { DownloadButton } from '@/components/data/DownloadButton';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { FilterSelect, SearchBox } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { StatTiles } from '@/components/data/StatTiles';
import { Timeline } from '@/components/data/Timeline';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { formatDate, formatMoney, formatNumber, toNumber } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { AdsTabs } from './parts/AdsTabs';
import { CancelBooking, ChangeDates } from './parts/BookingChanges';
import { BOOKING } from './parts/labels';
import type { AdsOverview, BookingDetail, BookingRow, BookingStatus, Placement } from './types';

const SCREEN = 'V-18';
const money = (v: string | number) => formatMoney(toNumber(v), true);
const FINAL: readonly BookingStatus[] = ['LIVE', 'COMPLETED', 'CANCELLED'];

const COLUMNS: Column<BookingRow>[] = [
  { key: 'no', label: 'Booking', cell: (r) => <span className="font-mono text-[13px] font-semibold">{r.number}</span> },
  { key: 'placement', label: 'Placement', cell: (r) => r.placement ?? '—' },
  {
    key: 'dates',
    label: 'Dates',
    cell: (r) =>
      r.from === null ? (
        '—'
      ) : (
        <span>
          {formatDate(r.from)} – {formatDate(r.to ?? r.from)}
          <span className="block text-xs text-muted-foreground">{r.days} days</span>
        </span>
      ),
  },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={BOOKING[r.status].tone}>{BOOKING[r.status].label}</Pill> },
  { key: 'paid', label: 'Paid', align: 'right', cell: (r) => <span className="num">{money(r.paid)}</span> },
  { key: 'next', label: 'Next step', minWidth: 160, cell: (r) => <span className="text-xs">{r.nextStep ?? '—'}</span> },
];

/** @screen V-18 Bookings & status tracker (Design Book p21): every booking state, return reasons, refund, date change, GST invoice. */
export function BookingsPage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('booking');
  const [status, setStatus] = useState('');
  const [placement, setPlacement] = useState('');
  const [range, setRange] = useState<DateRange>(() => rangeOf('90d'));
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const overview = useVendorQuery<AdsOverview>('getVendorAdsOverview');
  const placements = useVendorQuery<Placement[]>('getVendorAdsPlacements');
  const query = useMemo(
    () => ({ status: status === '' ? undefined : status, placementId: placement === '' ? undefined : placement, from: range.from, to: range.to, q: q === '' ? undefined : q }),
    [status, placement, range, q],
  );
  const list = useVendorList<BookingRow>('getVendorAdsBookings', query);
  const detail = useVendorQuery<BookingDetail>('getVendorAdsBookingsById', { params: { id: selected ?? '-' } }, selected !== null);
  const resubmit = useVendorAction('postVendorAdsBookingsByIdResubmit');
  const done = () => {
    void detail.refetch();
    void list.refetch();
    void overview.refetch();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ad bookings"
        description="Every booking from authorization to the last live day"
        actions={
          <Button asChild>
            <Link to="/ads/book">
              <CalendarPlus /> Book an ad slot
            </Link>
          </Button>
        }
      />
      <AdsTabs active="bookings" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Ads overview" label="Overview" state={overview}>
        {(o) => (
          <StatTiles
            items={[
              { label: 'Ad spend', value: money(o.spend) },
              { label: 'Bookings', value: formatNumber(o.bookings) },
              { label: 'Live now', value: formatNumber(o.live), tone: o.live > 0 ? 'success' : 'muted' },
              { label: 'Ad wallet', value: money(o.wallet), hint: <Link to="/ads/wallet" className="text-primary hover:underline">Top up</Link> },
            ]}
          />
        )}
      </Section>

      <ListPanel
        screen={SCREEN}
        title="Bookings table"
        label="Bookings"
        source={list}
        columns={COLUMNS}
        rowKey={(r) => r.bookingId}
        onOpen={(r) => setParams({ booking: r.bookingId }, { replace: true })}
        toolbar={
          <>
            <FilterSelect
              label="Status"
              value={status}
              onChange={setStatus}
              disabled={list.pending}
              options={[{ value: '', label: 'All statuses' }, ...Object.entries(BOOKING).map(([value, s]) => ({ value, label: s.label }))]}
            />
            <FilterSelect
              label="Placement"
              value={placement}
              onChange={setPlacement}
              disabled={list.pending}
              options={[{ value: '', label: 'All placements' }, ...(placements.data ?? []).map((p) => ({ value: p.placementId, label: `${p.code} ${p.name}` }))]}
            />
            <DateRangeFilter value={range} onChange={setRange} disabled={list.pending} />
            <SearchBox value={text} onChange={setText} label="Search bookings" placeholder="Booking number" disabled={list.pending} />
          </>
        }
        empty={<EmptyState compact title="No bookings match" text="Change the filters, or book a new slot." />}
      />

      {(detail.pending || selected !== null) && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Section screen={SCREEN} title="Status timeline" label={detail.data === undefined ? 'Status' : `Status · ${detail.data.number}`} state={detail}>
            {(d) => (
              <div className="space-y-4">
                {d.status === 'RETURNED' && (
                  <div className="space-y-2 rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm">
                    <p className="font-medium text-danger">
                      Returned{d.returnReason === null ? '' : `: ${d.returnReason.label}`}
                      {d.returnReason !== null && <span className="ml-1 font-mono text-xs">({d.returnReason.code})</span>}
                    </p>
                    <p className="text-muted-foreground">Fix the creative, pass the checks, then send the booking back for validation.</p>
                    <div className="flex flex-wrap gap-2">
                      {d.creativeId !== null && (
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/ads/studio?creative=${encodeURIComponent(d.creativeId)}`}>Open the creative</Link>
                        </Button>
                      )}
                      <ActionButton
                        action={resubmit}
                        size="sm"
                        onClick={() =>
                          void resubmit
                            .run({ params: { id: d.bookingId }, body: { creativeId: d.creativeId } })
                            .then(() => {
                              resubmit.reset();
                              toast.success('Sent back for validation');
                              done();
                            })
                            .catch((e: unknown) => toast.error(errorMessage(e)))
                        }
                      >
                        <RotateCcw /> Resubmit
                      </ActionButton>
                    </div>
                  </div>
                )}
                {d.timeline.length === 0 ? (
                  <EmptyState compact title="No status changes yet" />
                ) : (
                  <Timeline
                    items={d.timeline.map((t) => ({
                      key: `${t.state}-${t.at}`,
                      at: t.at,
                      title: BOOKING[t.state].label,
                      text: [t.by === null ? null : `by ${t.by}`, t.note].filter((v) => v !== null).join(' · '),
                      tone: BOOKING[t.state].tone,
                    }))}
                  />
                )}
              </div>
            )}
          </Section>

          <div className="space-y-5">
            <Section screen={SCREEN} title="Cancellation policy" label="Cancel or change" state={detail}>
              {(d) =>
                FINAL.includes(d.status) ? (
                  <p className="text-sm text-muted-foreground">{BOOKING[d.status].label}: this booking can no longer be changed.</p>
                ) : (
                  <div className="space-y-3 text-sm">
                    <p className="text-muted-foreground">You see the refund before you confirm. Dates can move until 7 days before the start; the fare difference applies.</p>
                    <div className="flex flex-wrap gap-2">
                      <CancelBooking booking={d} onDone={done} />
                      <ChangeDates booking={d} onDone={done} />
                    </div>
                    {!d.canChangeDates && <p className="text-xs text-muted-foreground">Date changes have closed for this booking.</p>}
                  </div>
                )
              }
            </Section>
            <Section screen={SCREEN} title="Invoice" label="GST invoice" state={detail}>
              {(d) =>
                d.invoiceId === null ? (
                  <p className="text-sm text-muted-foreground">The ad GST invoice appears once the payment is captured.</p>
                ) : (
                  <DownloadButton op="getVendorAdsInvoicesById" input={{ params: { id: d.invoiceId } }} name={`farmx-ad-invoice-${d.number}.pdf`} variant="outline">
                    <FileText /> Download invoice
                  </DownloadButton>
                )
              }
            </Section>
          </div>
        </div>
      )}
    </div>
  );
}
