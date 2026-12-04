import { CreditCard, RotateCcw, Wallet as WalletIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { ActionButton } from '@/components/data/ActionButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Section } from '@/components/data/Section';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatDate, formatMoney, toNumber } from '@/lib/format';
import { PaymentCancelled, payWithRazorpay } from '@/lib/razorpay';
import { useNow } from '@/lib/useNow';

import { BookingStepper } from './parts/BookingStepper';
import { stepUrl } from './parts/labels';
import { NoDraft } from './parts/NoDraft';
import { useDraft } from './parts/useDraft';
import type { PayStart, ReviewSummary, Wallet } from './types';

const SCREEN = 'V-17b';
const money = (v: string | number) => formatMoney(toNumber(v), true);

/** @screen V-17b Book Ad Slot: review and pay (Design Book p22): GST split, wallet or Razorpay, verify. */
export function BookPayPage() {
  const navigate = useNavigate();
  const { bookingId, draft } = useDraft();
  const review = useVendorQuery<ReviewSummary>('getVendorAdsBookingsByIdReview', { params: { id: bookingId ?? '-' } }, bookingId !== null);
  const wallet = useVendorQuery<Wallet>('getVendorAdsWallet');
  const pay = useVendorAction<PayStart>('postVendorAdsBookingsByIdPay');
  const verify = useVendorAction('postVendorAdsBookingsByIdPayVerify');
  const [method, setMethod] = useState<'WALLET' | 'RAZORPAY'>('RAZORPAY');
  const [failed, setFailed] = useState<string | null>(null);
  const now = useNow(5000);

  if (bookingId === null) return <NoDraft />;
  const r = review.data;
  const total = r === undefined ? 0 : toNumber(r.total);
  const balance = toNumber(wallet.data?.balance ?? r?.walletBalance);
  const walletOk = balance >= total && total > 0;
  const holdEnd = r?.holdExpiresAt ?? draft.data?.holdExpiresAt ?? null;
  const expired = holdEnd !== null && new Date(holdEnd).getTime() <= now;

  const payNow = async () => {
    setFailed(null);
    try {
      const start = await pay.run({ params: { id: bookingId }, body: { method } });
      pay.reset();
      if (start.status === 'AWAITING_PAYMENT') {
        if (start.razorpay === null) throw new Error('The payment order is missing');
        const result = await payWithRazorpay(start.razorpay);
        await verify.run({ params: { id: bookingId }, body: result });
        verify.reset();
      }
      toast.success('Paid: the booking goes for authorization');
      void navigate(`/ads/bookings?booking=${encodeURIComponent(bookingId)}`);
    } catch (e) {
      if (e instanceof PaymentCancelled) toast.info('Payment cancelled: nothing was charged');
      else setFailed(errorMessage(e));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Book an ad slot" description="Check the fares and tax, then pay from the wallet or by Razorpay" />
      <BookingStepper step={3} bookingId={bookingId} holdExpiresAt={holdEnd} />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section screen={SCREEN} title="Booking summary" label="Summary" state={review}>
          {(s) => (
            <div className="space-y-4 text-sm">
              <ul className="divide-y rounded-xl border">
                {s.lines.map((l) => (
                  <li key={`${l.date}-${l.placement}`} className="flex justify-between gap-3 px-3 py-2">
                    <span>
                      {formatDate(l.date)} <span className="text-muted-foreground">· {l.placement}</span>
                    </span>
                    <span className="num">{money(l.fare)}</span>
                  </li>
                ))}
              </ul>
              <dl className="space-y-1.5">
                {s.discounts.map((d) => (
                  <div key={d.label} className="flex justify-between text-success">
                    <dt>{d.label}</dt>
                    <dd className="num">−{money(d.amount)}</dd>
                  </div>
                ))}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="num">{money(s.subtotal)}</dd>
                </div>
                {toNumber(s.igst) > 0 ? (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">IGST</dt>
                    <dd className="num">{money(s.igst)}</dd>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">CGST</dt>
                      <dd className="num">{money(s.cgst)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted-foreground">SGST</dt>
                      <dd className="num">{money(s.sgst)}</dd>
                    </div>
                  </>
                )}
                <div className="flex justify-between border-t pt-2 text-base font-bold">
                  <dt>Total</dt>
                  <dd className="num">{money(s.total)}</dd>
                </div>
              </dl>
              <p className="text-xs text-muted-foreground">A GST tax invoice is issued when the payment is captured.</p>
            </div>
          )}
        </Section>

        <Section screen={SCREEN} title="Wallet or Razorpay" label="Pay" state={review}>
          {() =>
            expired ? (
              <div className="space-y-3 text-sm">
                <p className="text-danger">The seat hold has ended: fares and seats must be quoted again.</p>
                <Button asChild variant="outline" className="w-full">
                  <Link to={stepUrl(1, bookingId)}>
                    <RotateCcw /> Quote again
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <label className={cn('flex items-start gap-3 rounded-xl border p-3 text-sm', method === 'WALLET' && 'border-primary bg-primary-soft/50', !walletOk && 'opacity-60')}>
                  <input type="radio" name="method" checked={method === 'WALLET'} disabled={!walletOk} onChange={() => setMethod('WALLET')} className="mt-1 accent-[var(--primary)]" />
                  <span className="flex-1">
                    <span className="flex items-center gap-1.5 font-medium">
                      <WalletIcon className="size-4" /> Ad wallet
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      Balance {money(balance)}
                      {walletOk ? ` · after payment ${money(balance - total)}` : ' · not enough: '}
                      {!walletOk && (
                        <Link to="/ads/wallet" className="text-primary underline">
                          top up
                        </Link>
                      )}
                    </span>
                  </span>
                </label>
                <label className={cn('flex items-start gap-3 rounded-xl border p-3 text-sm', method === 'RAZORPAY' && 'border-primary bg-primary-soft/50')}>
                  <input type="radio" name="method" checked={method === 'RAZORPAY'} onChange={() => setMethod('RAZORPAY')} className="mt-1 accent-[var(--primary)]" />
                  <span>
                    <span className="flex items-center gap-1.5 font-medium">
                      <CreditCard className="size-4" /> Razorpay
                    </span>
                    <span className="block text-xs text-muted-foreground">UPI, card or net banking</span>
                  </span>
                </label>
                {failed !== null && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{failed} · You can try again.</p>}
                <ActionButton
                  action={{ pending: pay.pending || verify.pending, busy: pay.busy || verify.busy, op: pay.pending ? pay.op : verify.op }}
                  className="w-full"
                  disabled={total <= 0}
                  onClick={() => void payNow()}
                >
                  Pay {total > 0 ? money(total) : ''}
                </ActionButton>
              </div>
            )
          }
        </Section>
      </div>
    </div>
  );
}
