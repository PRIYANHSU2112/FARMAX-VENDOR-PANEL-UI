import { FileText, Gift, Wallet as WalletIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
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
import { FilterSelect } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import type { StatTone } from '@/components/data/StatTiles';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatDateTime, formatMoney, toNumber } from '@/lib/format';
import { PaymentCancelled, payWithRazorpay } from '@/lib/razorpay';

import { AdsTabs } from './parts/AdsTabs';
import { bonusOf } from './parts/bonus';
import type { LedgerRow, PayStart, Wallet } from './types';

const SCREEN = 'V-20b';
const money = (v: string | number) => formatMoney(toNumber(v), true);
const ENTRY: Record<LedgerRow['type'], { label: string; tone: StatTone }> = {
  TOP_UP: { label: 'Top-up', tone: 'success' },
  BONUS: { label: 'Bonus', tone: 'primary' },
  BOOKING: { label: 'Booking', tone: 'info' },
  REFUND: { label: 'Refund', tone: 'success' },
  CREDIT: { label: 'Credit', tone: 'primary' },
};

const COLUMNS: Column<LedgerRow>[] = [
  { key: 'at', label: 'Date', cell: (r) => formatDateTime(r.at) },
  { key: 'type', label: 'Type', cell: (r) => <Pill tone={ENTRY[r.type].tone}>{ENTRY[r.type].label}</Pill> },
  { key: 'desc', label: 'Description', minWidth: 200, cell: (r) => <span className="text-sm">{r.description}</span> },
  {
    key: 'amount',
    label: 'Amount',
    align: 'right',
    cell: (r) => <span className={cn('num font-semibold', toNumber(r.amount) < 0 ? 'text-danger' : 'text-success')}>{toNumber(r.amount) > 0 ? `+${money(r.amount)}` : money(r.amount)}</span>,
  },
  { key: 'balance', label: 'Balance', align: 'right', cell: (r) => <span className="num">{money(r.balance)}</span> },
  {
    key: 'invoice',
    label: 'Invoice',
    cell: (r) =>
      r.invoiceId === null ? (
        '—'
      ) : (
        <DownloadButton op="getVendorAdsInvoicesById" input={{ params: { id: r.invoiceId } }} name={`farmx-ad-invoice-${r.entryId}.pdf`} size="sm" variant="ghost">
          <FileText /> PDF
        </DownloadButton>
      ),
  },
];

/** @screen V-20b Ad wallet ledger (Design Book p23): balance, bonus rules, Razorpay top-up, ledger with invoices. */
export function WalletPage() {
  const wallet = useVendorQuery<Wallet>('getVendorAdsWallet');
  const topup = useVendorAction<PayStart>('postVendorAdsWalletTopups');
  const verify = useVendorAction('postVendorAdsWalletTopupsVerify');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('');
  const [range, setRange] = useState<DateRange>(() => rangeOf('90d'));
  const query = useMemo(() => ({ type: type === '' ? undefined : type, from: range.from, to: range.to }), [type, range]);
  const ledger = useVendorList<LedgerRow>('getVendorAdsWalletLedger', query);
  const rules = wallet.data?.bonusRules ?? [];
  const rupees = /^\d{1,7}$/.test(amount) ? Number(amount) : 0;
  const { pct, bonus } = bonusOf(rupees, rules);
  const next = rules.map((r) => ({ min: toNumber(r.minAmount), pct: r.bonusPct })).filter((r) => r.min > rupees && r.pct > pct).sort((a, b) => a.min - b.min)[0];
  const presets = [...new Set([5000, ...rules.map((r) => toNumber(r.minAmount))])].sort((a, b) => a - b).slice(0, 5);

  const pay = async () => {
    try {
      const start = await topup.run({ body: { amount: rupees.toFixed(2) } });
      topup.reset();
      if (start.status === 'AWAITING_PAYMENT') {
        if (start.razorpay === null) throw new Error('The payment order is missing');
        const result = await payWithRazorpay(start.razorpay);
        await verify.run({ body: result });
        verify.reset();
      }
      toast.success('Wallet topped up');
      setAmount('');
      void wallet.refetch();
      void ledger.refetch();
    } catch (e) {
      if (e instanceof PaymentCancelled) toast.info('Payment cancelled: nothing was charged');
      else toast.error(errorMessage(e));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Ad wallet" description="Prepaid balance for ad bookings; bigger top-ups earn a bonus" />
      <AdsTabs active="wallet" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Section screen={SCREEN} title="Balance and bonus rules" label="Balance" state={wallet}>
          {(w) => (
            <div className="space-y-4">
              <p className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary">
                  <WalletIcon className="size-5" />
                </span>
                <span>
                  <span className="block text-xs text-muted-foreground">Available</span>
                  <span className="num font-display text-3xl font-bold">{money(w.balance)}</span>
                </span>
              </p>
              {w.bonusRules.length === 0 ? (
                <p className="text-sm text-muted-foreground">No top-up bonus runs right now.</p>
              ) : (
                <ul className="divide-y rounded-xl border text-sm">
                  {w.bonusRules.map((r) => (
                    <li key={r.minAmount} className="flex justify-between px-3 py-2">
                      <span>Top up {money(r.minAmount)} or more</span>
                      <span className="font-semibold text-success">+{r.bonusPct}% bonus</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Section>

        <Section screen={SCREEN} title="Top-up" label="Add money" state={wallet}>
          {() => (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {presets.map((p) => (
                  <Button key={p} size="sm" variant={rupees === p ? 'primary' : 'outline'} onClick={() => setAmount(String(p))}>
                    {money(p)}
                  </Button>
                ))}
              </div>
              <label className="block space-y-1.5 text-sm font-medium">
                Amount in rupees
                <Input inputMode="numeric" value={amount} maxLength={7} placeholder="Whole rupees" onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
              </label>
              <p className={cn('flex items-center gap-2 rounded-xl px-3 py-2 text-sm', bonus > 0 ? 'bg-success/10 text-success' : 'bg-surface-muted text-muted-foreground')}>
                <Gift className="size-4 shrink-0" />
                {bonus > 0
                  ? `You get ${money(bonus)} bonus (${String(pct)}%): ${money(rupees + bonus)} lands in the wallet`
                  : next === undefined
                    ? 'No bonus on this amount'
                    : `Add ${money(next.min - rupees)} more for a ${String(next.pct)}% bonus`}
              </p>
              <ActionButton
                action={{ pending: topup.pending || verify.pending, busy: topup.busy || verify.busy, op: topup.pending ? topup.op : verify.op }}
                className="w-full"
                disabled={rupees <= 0}
                onClick={() => void pay()}
              >
                Pay {rupees > 0 ? money(rupees) : ''} by Razorpay
              </ActionButton>
            </div>
          )}
        </Section>
      </div>

      <ListPanel
        screen={SCREEN}
        title="Ledger"
        label="Wallet ledger"
        source={ledger}
        columns={COLUMNS}
        rowKey={(r) => r.entryId}
        toolbar={
          <>
            <FilterSelect
              label="Type"
              value={type}
              onChange={setType}
              disabled={ledger.pending}
              options={[{ value: '', label: 'All entries' }, ...Object.entries(ENTRY).map(([value, e]) => ({ value, label: e.label }))]}
            />
            <DateRangeFilter value={range} onChange={setRange} disabled={ledger.pending} />
          </>
        }
        empty={<EmptyState compact title="No wallet entries in these dates" />}
      />
    </div>
  );
}
