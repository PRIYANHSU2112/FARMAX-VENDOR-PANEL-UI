import { ArrowDownRight, CalendarClock, FileText, Hourglass, Landmark, Receipt, Truck, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import { rangeOf, type DateRange } from '@/components/data/dateRange';
import { FilePickButton } from '@/components/data/FilePickButton';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { FilterSelect } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { StatTiles, type StatTone } from '@/components/data/StatTiles';
import { Timeline } from '@/components/data/Timeline';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { screenOf } from '@/config/lookup';
import { DOC_ACCEPT, fileForm } from '@/lib/files';
import { formatDate, formatDateTime, formatInrShort, formatMoney, formatNumber, toNumber } from '@/lib/format';

import type { PayoutRun, PayoutRunDetail, Rail, RunStatus, SettlementSummary, TaxInvoice } from './types';

const SCREEN = 'V-09a';
const money = (d: string | number) => formatMoney(toNumber(d), true);

const RUN: Record<RunStatus, { label: string; tone: StatTone }> = {
  SCHEDULED: { label: 'Scheduled', tone: 'muted' },
  PROCESSING: { label: 'Processing', tone: 'info' },
  PAID: { label: 'Paid', tone: 'success' },
  FAILED: { label: 'Failed · retrying', tone: 'danger' },
  HELD: { label: 'Held', tone: 'warning' },
};

const RUNS: Column<PayoutRun>[] = [
  { key: 'date', label: 'Run date', cell: (r) => <span className="font-medium">{formatDate(r.runDate)}</span> },
  { key: 'orders', label: 'Orders · units', align: 'right', cell: (r) => <span className="num">{`${formatNumber(r.orders)} · ${formatNumber(r.units)}`}</span> },
  { key: 'gross', label: 'Gross', align: 'right', cell: (r) => <span className="num">{money(r.gross)}</span> },
  { key: 'ded', label: 'Deductions', align: 'right', cell: (r) => <span className="num text-danger">{`−${money(r.deductions)}`}</span> },
  { key: 'tax', label: 'TDS / TCS', align: 'right', hideOnCard: true, cell: (r) => <span className="num text-xs">{`${money(r.tds)} / ${money(r.tcs)}`}</span> },
  { key: 'net', label: 'Net', align: 'right', cell: (r) => <span className="num font-bold">{money(r.net)}</span> },
  { key: 'rail', label: 'Rail', cell: (r) => r.rail },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={RUN[r.status].tone}>{RUN[r.status].label}</Pill> },
];

const INVOICES: Column<TaxInvoice>[] = [
  { key: 'no', label: 'Invoice', cell: (r) => <span className="font-mono text-[13px] font-semibold">{r.number}</span> },
  { key: 'amount', label: 'Amount', align: 'right', cell: (r) => <span className="num">{money(r.amount)}</span> },
  { key: 'at', label: 'Uploaded', cell: (r) => formatDateTime(r.uploadedAt) },
  {
    key: 'status',
    label: 'Check',
    minWidth: 200,
    cell: (r) => (
      <span className="space-y-1">
        <Pill tone={r.status === 'MATCHED' ? 'success' : r.status === 'MISMATCH' ? 'danger' : 'info'}>
          {r.status === 'MATCHED' ? 'Matched' : r.status === 'MISMATCH' ? 'Mismatch' : 'Checking'}
        </Pill>
        {r.mismatch !== null && <span className="block text-xs text-danger">{r.mismatch}</span>}
        {r.heldRuns.length > 0 && <span className="block text-xs text-warning">Holds run {r.heldRuns.join(', ')}</span>}
      </span>
    ),
  },
];

const AMOUNT = /^\d{1,10}(\.\d{1,2})?$/;

function InvoiceForm({ onDone }: { onDone: () => void }) {
  const upload = useVendorAction('postVendorSettlementsInvoices');
  const [number, setNumber] = useState('');
  const [amount, setAmount] = useState('');
  const ok = number.trim().length >= 3 && AMOUNT.test(amount.trim());
  return (
    <div className="grid gap-3 rounded-xl border border-dashed p-3 sm:grid-cols-[minmax(0,1fr)_160px_auto] sm:items-end">
      <FormField id="inv-no" label="Invoice number" required>
        <Input id="inv-no" value={number} onChange={(e) => setNumber(e.target.value)} className="font-mono" />
      </FormField>
      <FormField id="inv-amt" label="Amount (₹)" required help="Incl. GST">
        <Input id="inv-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </FormField>
      <FilePickButton
        action={upload}
        accept={DOC_ACCEPT}
        disabled={!ok}
        onFile={(file) =>
          void upload
            .run({ body: fileForm(file, { number: number.trim(), amount: amount.trim() }) })
            .then(() => {
              upload.reset();
              setNumber('');
              setAmount('');
              toast.success('Invoice uploaded: checking it against the run');
              onDone();
            })
            .catch((e: unknown) => toast.error(errorMessage(e)))
        }
      >
        <Upload /> Choose file
      </FilePickButton>
    </div>
  );
}

function RunSheet({ runId, onClose }: { runId: string; onClose: () => void }) {
  const run = useVendorQuery<PayoutRunDetail>('getVendorSettlementsPayoutRunsById', { params: { id: runId } });
  const r = run.data;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={r === undefined ? 'Payout run' : `Payout run ${formatDate(r.runDate)}`}>
      {r === undefined ? (
        <p className="text-sm text-muted-foreground">{run.pending ? 'Waits for GET /vendor/settlements/payout-runs/{id} (API #81).' : 'Loading…'}</p>
      ) : (
        <div className="space-y-5">
          <StatTiles
            cols={2}
            items={[
              { label: 'Gross', value: money(r.gross) },
              { label: 'Deductions', value: `−${money(r.deductions)}`, tone: 'danger' },
              { label: 'TDS / TCS', value: `${money(r.tds)} / ${money(r.tcs)}` },
              { label: 'Net paid', value: money(r.net), tone: 'success' },
            ]}
          />
          <p className="text-sm">
            <Pill tone={RUN[r.status].tone}>{RUN[r.status].label}</Pill> <span className="text-muted-foreground">via {r.rail}</span>
            {r.utr !== null && <span className="ml-2 font-mono text-xs">UTR {r.utr}</span>}
          </p>
          {r.heldReason !== null && <p className="rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning">{r.heldReason}</p>}
          <div>
            <p className="mb-2 text-sm font-semibold">Attempts</p>
            <Timeline
              items={r.attempts.map((a, i) => ({
                key: `${a.at}-${String(i)}`,
                at: a.at,
                tone: a.status === 'PAID' ? 'success' : a.status === 'FAILED' ? 'danger' : 'info',
                title: a.status === 'PAID' ? 'Paid' : a.status === 'FAILED' ? 'Failed' : 'Retrying',
                text: a.reason ?? undefined,
              }))}
            />
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** @screen V-09a Settlements: daily payout (Design Book p14): six tiles, payout runs, tax invoices. */
export function SettlementsPage() {
  const summary = useVendorQuery<SettlementSummary>('getVendorSettlementsSummary');
  const [range, setRange] = useState<DateRange>(() => rangeOf('30d'));
  const [status, setStatus] = useState<RunStatus | ''>('');
  const [rail, setRail] = useState<Rail | ''>('');
  const [runId, setRunId] = useState<string | null>(null);
  const query = useMemo(() => ({ from: range.from, to: range.to, status: status || undefined, rail: rail || undefined }), [range, status, rail]);
  const runs = useVendorList<PayoutRun>('getVendorSettlementsPayoutRuns', query);
  const invoices = useVendorList<TaxInvoice>('getVendorSettlementsInvoices');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settlements"
        description="Paid daily for what sold, after deductions and tax"
        actions={
          <Button asChild variant="outline">
            <Link to="/settlements/statement">
              <FileText /> Monthly statement
            </Link>
          </Button>
        }
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Six KPI tiles" label="Money position" state={summary}>
        {(s) => (
          <StatTiles
            cols={6}
            items={[
              { label: 'Settled', value: formatInrShort(toNumber(s.settled)), tone: 'success', icon: Landmark },
              { label: 'Pending', value: formatInrShort(toNumber(s.pending)), tone: 'warning', icon: Hourglass },
              { label: 'In transit', value: formatInrShort(toNumber(s.inTransit)), tone: 'info', icon: Truck },
              { label: 'Credit notes', value: formatInrShort(toNumber(s.creditNotes)), tone: 'primary', icon: Receipt },
              { label: 'Deductions', value: formatInrShort(toNumber(s.deductions)), tone: 'danger', icon: ArrowDownRight },
              {
                label: 'Next payout',
                value: s.nextPayout === null ? '—' : formatInrShort(toNumber(s.nextPayout.amount)),
                hint: s.nextPayout === null ? 'Nothing due' : `${formatDate(s.nextPayout.date)} · ${s.nextPayout.rail} · ${s.nextPayout.accountMasked}`,
                tone: 'muted',
                icon: CalendarClock,
              },
            ]}
          />
        )}
      </Section>

      <ListPanel
        screen={SCREEN}
        title="Payout runs"
        source={runs}
        columns={RUNS}
        rowKey={(r) => r.runId}
        onOpen={(r) => setRunId(r.runId)}
        toolbar={
          <>
            <FilterSelect
              label="Status"
              value={status}
              onChange={setStatus}
              disabled={runs.pending}
              options={[{ value: '', label: 'All statuses' }, ...(Object.keys(RUN) as RunStatus[]).map((s) => ({ value: s, label: RUN[s].label }))]}
            />
            <FilterSelect
              label="Rail"
              value={rail}
              onChange={setRail}
              disabled={runs.pending}
              options={[{ value: '', label: 'All rails' }, ...(['NEFT', 'RTGS', 'IMPS', 'UPI'] as const).map((x) => ({ value: x, label: x }))]}
            />
            <DateRangeFilter value={range} onChange={setRange} disabled={runs.pending} />
          </>
        }
        empty={<EmptyState compact title="No payout runs in these dates" />}
      />

      <ListPanel
        screen={SCREEN}
        title="Tax invoice upload"
        label="Tax invoices"
        hint="A run waits while its invoice does not match"
        source={invoices}
        columns={INVOICES}
        rowKey={(r) => r.invoiceId}
        above={<InvoiceForm onDone={() => void invoices.refetch()} />}
        empty={<EmptyState compact title="No invoices uploaded" />}
      />
      {runId !== null && <RunSheet runId={runId} onClose={() => setRunId(null)} />}
    </div>
  );
}
