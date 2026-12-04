import { CalendarClock, XCircle } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { DatePicker } from '@/components/common/DatePicker';
import { ErrorState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { isoDay } from '@/components/data/dateRange';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMoney, toNumber } from '@/lib/format';

import type { BookingDetail, RefundQuote } from '../types';

const money = (v: string | number) => formatMoney(toNumber(v), true);

/** Cancel with the refund quote shown first (API #139 → #140). */
export function CancelBooking({ booking, onDone }: { booking: BookingDetail; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const quote = useVendorQuery<RefundQuote>('getVendorAdsBookingsByIdRefundQuote', { params: { id: booking.bookingId } }, open);
  const cancel = useVendorAction('postVendorAdsBookingsByIdCancel');
  const q = quote.data;
  return (
    <>
      <Button variant="outline" disabled={!booking.canCancel} onClick={() => setOpen(true)}>
        <XCircle /> Cancel booking
      </Button>
      <Modal open={open} onOpenChange={(o) => !cancel.busy && setOpen(o)} title={`Cancel ${booking.number}?`} description="The refund goes back to your ad wallet.">
        <div className="space-y-4">
          {quote.pending ? (
            <p className="text-sm text-muted-foreground">The refund quote waits for GET /vendor/ads/bookings/{'{id}'}/refund-quote (API #139).</p>
          ) : quote.error !== null ? (
            <ErrorState error={quote.error} onRetry={() => void quote.refetch()} />
          ) : q === undefined ? (
            <Skeleton className="h-24" />
          ) : (
            <dl className="space-y-1.5 rounded-xl border p-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Cancellation fee</dt>
                <dd className="num">{money(q.fee)}</dd>
              </div>
              <div className="flex justify-between font-semibold">
                <dt>Refund</dt>
                <dd className="num text-success">{money(q.refund)}</dd>
              </div>
              <p className="pt-1 text-xs text-muted-foreground">{q.policy}</p>
            </dl>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={cancel.busy} onClick={() => setOpen(false)}>
              Keep booking
            </Button>
            <ActionButton
              action={cancel}
              variant="danger"
              disabled={q === undefined}
              onClick={() =>
                void cancel
                  .run({ params: { id: booking.bookingId }, body: {} })
                  .then(() => {
                    cancel.reset();
                    setOpen(false);
                    toast.success('Booking cancelled; the refund is on its way to the wallet');
                    onDone();
                  })
                  .catch((e: unknown) => toast.error(errorMessage(e)))
              }
            >
              Cancel booking
            </ActionButton>
          </div>
        </div>
      </Modal>
    </>
  );
}

/** Move the run of days to a new start, 7+ days before the old start (API #141). */
export function ChangeDates({ booking, onDone }: { booking: BookingDetail; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState('');
  const change = useVendorAction('postVendorAdsBookingsByIdChangeDates');
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return (
    <>
      <Button variant="outline" disabled={!booking.canChangeDates} onClick={() => setOpen(true)}>
        <CalendarClock /> Change dates
      </Button>
      <Modal open={open} onOpenChange={(o) => !change.busy && setOpen(o)} title="Change dates" description={`${String(booking.days)} days move together; the fare difference is charged or refunded through the ad wallet.`}>
        {/* shortcut: a new start date only (same run of days); offer the seat-map picker once the change-dates contract names its body. */}
        <div className="space-y-4">
          <label className="block space-y-1.5 text-sm font-medium">
            New first day
            <DatePicker value={start} onChange={setStart} min={isoDay(tomorrow)} label="New first day" />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={change.busy} onClick={() => setOpen(false)}>
              Close
            </Button>
            <ActionButton
              action={change}
              disabled={start === ''}
              onClick={() =>
                void change
                  .run({ params: { id: booking.bookingId }, body: { startDate: start } })
                  .then(() => {
                    change.reset();
                    setOpen(false);
                    toast.success('Dates changed');
                    onDone();
                  })
                  .catch((e: unknown) => toast.error(errorMessage(e)))
              }
            >
              Change dates
            </ActionButton>
          </div>
        </div>
      </Modal>
    </>
  );
}
