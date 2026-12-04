import { FilePlus2, Lock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { type Column } from '@/components/data/DataTable';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import { rangeOf, type DateRange } from '@/components/data/dateRange';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { FilterSelect } from '@/components/data/SearchBox';
import { Segmented } from '@/components/data/Segmented';
import { screenOf } from '@/config/lookup';
import { formatDate, formatDateTime, formatInrShort, formatMoney, formatNumber, toNumber } from '@/lib/format';

import { MATCH, PO, QUOTATION } from './parts/labels';
import { QuotationEditor } from './parts/QuotationEditor';
import type { PoRow, PoStatus, QuotationDetail, QuotationRow, QuotationStatus, RateCardLine } from './types';

const SCREEN = 'V-06a';
type Tab = 'quotations' | 'orders' | 'rates';

const RATES: Column<RateCardLine>[] = [
  {
    key: 'item',
    label: 'Item',
    cell: (r) => (
      <span>
        <span className="font-medium">{r.item}</span>
        <span className="block text-xs text-muted-foreground">
          {r.pack} · <span className="font-mono">{r.sku}</span>
        </span>
      </span>
    ),
  },
  {
    key: 'rate',
    label: 'Rate',
    align: 'right',
    cell: (r) => (
      <span className="num inline-flex items-center gap-1">
        <Lock className="size-3 text-muted-foreground" /> {`${formatMoney(toNumber(r.rate), true)} / ${r.unit}`}
      </span>
    ),
  },
  { key: 'from', label: 'From', cell: (r) => formatDate(r.effectiveFrom) },
  { key: 'to', label: 'Until', cell: (r) => (r.effectiveTo === null ? 'Open' : formatDate(r.effectiveTo)) },
];

const QUOTES: Column<QuotationRow>[] = [
  { key: 'no', label: 'Quotation', cell: (r) => <span className="font-mono text-[13px] font-semibold">{r.number}</span> },
  { key: 'source', label: 'Source', cell: (r) => (r.source === 'FORECAST' ? 'From forecast' : 'By hand') },
  { key: 'lines', label: 'Lines', align: 'right', cell: (r) => <span className="num">{formatNumber(r.lineCount)}</span> },
  { key: 'value', label: 'Value', align: 'right', cell: (r) => <span className="num font-semibold">{formatInrShort(toNumber(r.value))}</span> },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={QUOTATION[r.status].tone}>{QUOTATION[r.status].label}</Pill> },
  { key: 'at', label: 'Submitted', cell: (r) => (r.submittedAt === null ? '—' : formatDateTime(r.submittedAt)) },
];

const ORDERS: Column<PoRow>[] = [
  { key: 'no', label: 'PO', cell: (r) => <span className="font-mono text-[13px] font-semibold">{r.number}</span> },
  { key: 'node', label: 'Node', cell: (r) => r.node },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={PO[r.status].tone}>{PO[r.status].label}</Pill> },
  { key: 'appr', label: 'Approvals', align: 'right', cell: (r) => <span className="num">{`${String(r.approvalsDone)}/${String(r.approvalsNeeded)}`}</span> },
  {
    key: 'docs',
    label: 'Papers',
    align: 'right',
    cell: (r) => <span className={r.docsReady < r.docsNeeded ? 'num text-warning' : 'num text-success'}>{`${String(r.docsReady)}/${String(r.docsNeeded)}`}</span>,
  },
  { key: 'next', label: 'Next blocker', minWidth: 160, cell: (r) => <span className="text-xs">{r.nextBlocker ?? '—'}</span> },
  { key: 'match', label: 'Match', cell: (r) => <Pill tone={MATCH[r.match].tone}>{MATCH[r.match].label}</Pill> },
  { key: 'value', label: 'Value', align: 'right', hideOnCard: true, cell: (r) => <span className="num">{formatInrShort(toNumber(r.value))}</span> },
];

/** @screen V-06a Quotations and purchase orders (Design Book p9): locked rate card, quotation lines, PO table. */
export function PurchasingPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'orders' ? 'orders' : params.get('tab') === 'rates' ? 'rates' : 'quotations';
  const quotationId = params.get('quotation');
  const [qStatus, setQStatus] = useState<QuotationStatus | ''>('');
  const [poStatus, setPoStatus] = useState<PoStatus | ''>('');
  const [node, setNode] = useState('');
  const [range, setRange] = useState<DateRange>(() => rangeOf('90d'));

  const rates = useVendorQuery<RateCardLine[]>('getVendorRateCard');
  const nodes = useVendorQuery<{ nodeId: string; name: string }[]>('getNodes');
  const qQuery = useMemo(() => ({ status: qStatus || undefined, from: range.from, to: range.to }), [qStatus, range]);
  const poQuery = useMemo(() => ({ status: poStatus || undefined, node: node || undefined, from: range.from, to: range.to }), [poStatus, node, range]);
  const quotations = useVendorList<QuotationRow>('getVendorQuotations', qQuery);
  const orders = useVendorList<PoRow>('getVendorPurchaseOrders', poQuery);
  const detail = useVendorQuery<QuotationDetail>('getVendorQuotationsById', { params: { id: quotationId ?? '-' } }, quotationId !== null);
  const create = useVendorAction<QuotationRow>('postVendorQuotations');
  const go = (next: Record<string, string>) => setParams(next, { replace: true });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quotations & purchase orders"
        description="Quote against the agreed rate card; FarmX raises purchase orders from accepted quotations"
        actions={
          <Segmented
            label="View"
            value={tab}
            onChange={(t) => go(t === 'quotations' ? {} : { tab: t })}
            options={[
              { value: 'quotations', label: 'Quotations' },
              { value: 'orders', label: 'Purchase orders' },
              { value: 'rates', label: 'Rate card' },
            ]}
          />
        }
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      {tab === 'rates' && (
        <ListPanel
          screen={SCREEN}
          title="Rate card"
          hint="Agreed in your agreements · read-only"
          source={rates}
          columns={RATES}
          rowKey={(r) => r.rateId}
          empty={<EmptyState compact title="No rates agreed yet" />}
        />
      )}

      {tab === 'quotations' && (
        <>
          <ListPanel
            screen={SCREEN}
            title="Quotations"
            source={quotations}
            columns={QUOTES}
            rowKey={(r) => r.quotationId}
            onOpen={(r) => go({ quotation: r.quotationId })}
            toolbar={
              <>
                <FilterSelect
                  label="Status"
                  value={qStatus}
                  onChange={setQStatus}
                  disabled={quotations.pending}
                  options={[
                    { value: '', label: 'All statuses' },
                    ...(Object.keys(QUOTATION) as QuotationStatus[]).map((s) => ({ value: s, label: QUOTATION[s].label })),
                  ]}
                />
                <DateRangeFilter value={range} onChange={setRange} disabled={quotations.pending} />
                <ActionButton
                  action={create}
                  onClick={() =>
                    void create
                      .run({ body: { source: 'FORECAST' } })
                      .then((q) => {
                        create.reset();
                        void quotations.refetch();
                        go({ quotation: q.quotationId });
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <FilePlus2 /> Draft from forecast
                </ActionButton>
              </>
            }
            empty={<EmptyState compact title="No quotations in these dates" />}
          />
          {(detail.pending || quotationId !== null) && (
            <QuotationEditor
              key={quotationId}
              detail={detail}
              onChanged={() => {
                void detail.refetch();
                void quotations.refetch();
              }}
            />
          )}
        </>
      )}

      {tab === 'orders' && (
        <ListPanel
          screen={SCREEN}
          title="Purchase orders"
          source={orders}
          columns={ORDERS}
          rowKey={(r) => r.poId}
          onOpen={(r) => void navigate(`/purchasing/po/${encodeURIComponent(r.poId)}`)}
          toolbar={
            <>
              <FilterSelect
                label="Status"
                value={poStatus}
                onChange={setPoStatus}
                disabled={orders.pending}
                options={[{ value: '', label: 'All statuses' }, ...(Object.keys(PO) as PoStatus[]).map((s) => ({ value: s, label: PO[s].label }))]}
              />
              <FilterSelect
                label="Node"
                value={node}
                onChange={setNode}
                disabled={orders.pending}
                options={[{ value: '', label: 'All nodes' }, ...(nodes.data ?? []).map((n) => ({ value: n.nodeId, label: n.name }))]}
              />
              <DateRangeFilter value={range} onChange={setRange} disabled={orders.pending} />
            </>
          }
          empty={<EmptyState compact title="No purchase orders match" />}
        />
      )}
    </div>
  );
}
