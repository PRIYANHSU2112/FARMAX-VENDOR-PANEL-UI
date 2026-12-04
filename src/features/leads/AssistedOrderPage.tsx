import { ArrowLeft, Calculator, CheckCircle2, MessageSquareText, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { ActionButton } from '@/components/data/ActionButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Section } from '@/components/data/Section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatMoney, formatNumber, toNumber } from '@/lib/format';
import { useNow } from '@/lib/useNow';

import { tierFor } from './parts/labels';
import type { AssistedOrder, LeadDetail } from './types';

const SCREEN = 'V-28b';
const RESEND_MS = 30_000;
const money = (v: string | number) => formatMoney(toNumber(v), true);

/** @screen V-28b Assisted order (Design Book p31): quantity at the locked tier price, Rx and delivery check, customer OTP confirms; prepaid only. */
export function AssistedOrderPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const lead = useVendorQuery<LeadDetail>('getVendorLeadsById', { params: { id } });
  const build = useVendorAction<AssistedOrder>('postVendorLeadsByIdAssistedOrders');
  const sendOtp = useVendorAction('postVendorAssistedOrdersByIdOtp');
  const confirm = useVendorAction('postVendorAssistedOrdersByIdConfirm');
  const [qty, setQty] = useState('');
  const [order, setOrder] = useState<AssistedOrder | null>(null);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [otp, setOtp] = useState('');
  const now = useNow(1000);
  const quantity = Number(qty) || 0;
  const tiers = lead.data?.priceTiers ?? [];
  const tier = tierFor(quantity, tiers);
  const wait = sentAt === null ? 0 : Math.max(0, Math.ceil((sentAt + RESEND_MS - now) / 1000));

  const otpSend = () => {
    if (order === null) return;
    void sendOtp
      .run({ params: { id: order.assistedOrderId }, body: {} })
      .then(() => {
        sendOtp.reset();
        setSentAt(Date.now());
        toast.success('OTP sent to the farmer');
      })
      .catch((e: unknown) => toast.error(errorMessage(e)));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Assisted order"
        description="Order for the farmer at the locked tier price; the farmer confirms with an OTP and pays by UPI"
        actions={
          <Button asChild variant="ghost">
            <Link to={`/leads?lead=${encodeURIComponent(id)}`}>
              <ArrowLeft /> Lead card
            </Link>
          </Button>
        }
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Section screen={SCREEN} title="Quantity with tier staircase" label={lead.data === undefined ? 'Quantity' : `${lead.data.product} ${lead.data.pack}`} hint="No price or discount field: the tier sets the price" state={lead}>
          {(l) => (
            <div className="space-y-5">
              <div className="flex items-end gap-1.5" role="list" aria-label="Price tiers">
                {[...l.priceTiers]
                  .sort((a, b) => a.minQty - b.minQty)
                  .map((t, i, all) => {
                    const on = tier?.minQty === t.minQty;
                    return (
                      <div key={t.minQty} role="listitem" className="flex-1 text-center">
                        <div className={cn('rounded-t-lg border px-1 py-2 transition-colors', on ? 'border-primary bg-primary text-primary-foreground' : 'bg-surface-muted')} style={{ height: `${String(48 + (all.length - i) * 16)}px` }}>
                          <span className="num block text-sm font-bold">{money(t.price)}</span>
                        </div>
                        <span className="mt-1 block text-[11px] text-muted-foreground">{formatNumber(t.minQty)}+</span>
                      </div>
                    );
                  })}
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <FormField id="ao-qty" label="Quantity" required>
                  <Input id="ao-qty" inputMode="numeric" value={qty} maxLength={5} disabled={order !== null} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} className="w-32" />
                </FormField>
                <p className="pb-2 text-sm">
                  {tier === null ? (
                    <span className="text-muted-foreground">{quantity > 0 ? 'Below the first tier' : 'Enter a quantity'}</span>
                  ) : (
                    <>
                      {money(tier.price)} each · <span className="num font-semibold">{money(tier.price * quantity)}</span>
                    </>
                  )}
                </p>
              </div>
              {order === null ? (
                <ActionButton
                  action={build}
                  disabled={tier === null}
                  onClick={() =>
                    void build
                      .run({ params: { id: l.leadId }, body: { quantity } })
                      .then((o) => {
                        build.reset();
                        setOrder(o);
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <Calculator /> Check price, Rx and delivery
                </ActionButton>
              ) : (
                <dl className="space-y-1.5 rounded-xl border p-3 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Price</dt>
                    <dd className="num">
                      {formatNumber(order.quantity)} × {money(order.unitPrice)} = <span className="font-semibold">{money(order.total)}</span>
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Prescription</dt>
                    <dd className={cn('flex items-center gap-1', order.rxCovered ? 'text-success' : 'text-danger')}>
                      {order.rxCovered ? <ShieldCheck className="size-4" /> : <ShieldAlert className="size-4" />}
                      {order.rxNote ?? (order.rxCovered ? 'Covered' : 'Not covered')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Delivery</dt>
                    <dd>
                      {order.node} · {order.deliveryWindow}
                    </dd>
                  </div>
                  <p className="pt-1 text-xs text-muted-foreground">Prepaid only: the farmer gets a UPI link after confirming.</p>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setOrder(null);
                      setSentAt(null);
                      setOtp('');
                    }}
                  >
                    Change quantity
                  </Button>
                </dl>
              )}
            </div>
          )}
        </Section>

        <Section screen={SCREEN} title="Customer OTP" label="Farmer confirms" state={lead} idle={order === null && 'Check the order first'}>
          {() =>
            order === null ? null : (
              <div className="space-y-4">
                <ActionButton action={sendOtp} variant="outline" className="w-full" disabled={!order.rxCovered || wait > 0} onClick={otpSend}>
                  <MessageSquareText /> {sentAt === null ? 'Send OTP to the farmer' : wait > 0 ? `Resend in ${String(wait)} s` : 'Resend OTP'}
                </ActionButton>
                <FormField id="ao-otp" label="OTP from the farmer" required>
                  <Input id="ao-otp" inputMode="numeric" autoComplete="one-time-code" value={otp} maxLength={6} disabled={sentAt === null} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} className="num tracking-[0.4em]" />
                </FormField>
                <ActionButton
                  action={confirm}
                  className="w-full"
                  disabled={otp.length !== 6 || !order.rxCovered}
                  onClick={() =>
                    void confirm
                      .run({ params: { id: order.assistedOrderId }, body: { otp } })
                      .then(() => {
                        confirm.reset();
                        toast.success('Order placed; the UPI link is on its way and the lead is converted');
                        void navigate(`/leads?lead=${encodeURIComponent(id)}`);
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <CheckCircle2 /> Confirm order
                </ActionButton>
              </div>
            )
          }
        </Section>
      </div>
    </div>
  );
}
