import { ArrowLeft, Lock, Truck, Upload } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { DataTable, type Column } from '@/components/data/DataTable';
import { FilePickButton } from '@/components/data/FilePickButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import type { StatTone } from '@/components/data/StatTiles';
import { Input } from '@/components/ui/input';
import { screenOf } from '@/config/lookup';
import { DOC_ACCEPT, fileForm } from '@/lib/files';
import { formatDateTime, formatMoney, formatNumber, toNumber } from '@/lib/format';
import { isMobile } from '@/lib/validate';

import { MATCH, PO } from './parts/labels';
import type { MatchLine, PoDetail, PoDocument } from './types';

const SCREEN = 'V-06b';

type Line = PoDetail['lines'][number];
const LINES: Column<Line>[] = [
  {
    key: 'item',
    label: 'Item',
    cell: (l) => (
      <span>
        <span className="font-medium">{l.item}</span>
        <span className="block font-mono text-xs text-muted-foreground">{l.sku}</span>
      </span>
    ),
  },
  { key: 'batch', label: 'Batch expectation', cell: (l) => <span className="text-xs">{l.batchExpectation}</span> },
  { key: 'qty', label: 'Qty', align: 'right', cell: (l) => <span className="num">{formatNumber(l.qty)}</span> },
  { key: 'rate', label: 'Rate', align: 'right', cell: (l) => <span className="num">{formatMoney(toNumber(l.rate), true)}</span> },
  { key: 'tax', label: 'Tax', align: 'right', cell: (l) => <span className="num">{`${String(l.taxPct)}%`}</span> },
  { key: 'amount', label: 'Amount', align: 'right', cell: (l) => <span className="num font-semibold">{formatMoney(toNumber(l.amount), true)}</span> },
];

const MATCHES: Column<MatchLine>[] = [
  { key: 'item', label: 'Item', cell: (m) => <span className="font-medium">{m.item}</span> },
  { key: 'po', label: 'PO qty', align: 'right', cell: (m) => <span className="num">{formatNumber(m.poQty)}</span> },
  { key: 'grn', label: 'GRN qty', align: 'right', cell: (m) => <span className="num">{m.grnQty === null ? '—' : formatNumber(m.grnQty)}</span> },
  { key: 'inv', label: 'Invoice qty', align: 'right', cell: (m) => <span className="num">{m.invoiceQty === null ? '—' : formatNumber(m.invoiceQty)}</span> },
  {
    key: 'rate',
    label: 'Rate PO / invoice',
    align: 'right',
    cell: (m) => (
      <span className="num text-xs">{`${formatMoney(toNumber(m.poRate), true)} / ${m.invoiceRate === null ? '—' : formatMoney(toNumber(m.invoiceRate), true)}`}</span>
    ),
  },
  { key: 'tol', label: 'Tolerance', align: 'right', cell: (m) => <span className="num">{`±${String(m.tolerancePct)}%`}</span> },
  {
    key: 'var',
    label: 'Variance',
    align: 'right',
    cell: (m) => (
      <span className={m.state === 'VARIANCE' ? 'num font-semibold text-danger' : 'num'}>{m.variance === null ? '—' : formatMoney(toNumber(m.variance), true)}</span>
    ),
  },
  { key: 'state', label: 'Result', cell: (m) => <Pill tone={MATCH[m.state].tone}>{MATCH[m.state].label}</Pill> },
];

const DOC_STATE: Record<PoDocument['status'], { label: string; tone: StatTone }> = {
  MISSING: { label: 'Missing', tone: 'muted' },
  UPLOADED: { label: 'Uploaded', tone: 'info' },
  ACCEPTED: { label: 'Accepted', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
};

function DocumentLine({ poId, doc, onDone }: { poId: string; doc: PoDocument; onDone: () => void }) {
  const upload = useVendorAction('postVendorPurchaseOrdersByIdDocuments');
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-medium">
          {doc.label} <Pill tone={DOC_STATE[doc.status].tone}>{DOC_STATE[doc.status].label}</Pill>
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {doc.fileName ?? 'PDF, JPG or PNG'}
          {doc.uploadedAt !== null && ` · ${formatDateTime(doc.uploadedAt)}`}
        </p>
        {doc.reason !== null && <p className="text-xs text-danger">{doc.reason}</p>}
      </div>
      {doc.status !== 'ACCEPTED' && (
        <FilePickButton
          action={upload}
          size="sm"
          variant={doc.status === 'MISSING' ? 'primary' : 'outline'}
          accept={DOC_ACCEPT}
          onFile={(file) =>
            void upload
              .run({ params: { id: poId }, body: fileForm(file, { type: doc.type }) })
              .then(() => {
                upload.reset();
                onDone();
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        >
          <Upload /> {doc.status === 'MISSING' ? 'Upload' : 'Replace'}
        </FilePickButton>
      )}
    </li>
  );
}

/** @screen V-06b PO detail (Design Book p10): header and lines, papers, dispatch, three-way match. */
export function PoDetailPage() {
  const { id = '' } = useParams();
  const po = useVendorQuery<PoDetail>('getVendorPurchaseOrdersById', { params: { id } });
  const docs = useVendorQuery<PoDocument[]>('getVendorPurchaseOrdersByIdDocuments', { params: { id } });
  const match = useVendorQuery<MatchLine[]>('getVendorPurchaseOrdersByIdThreeWayMatch', { params: { id } });
  const dispatch = useVendorAction('postVendorPurchaseOrdersByIdDispatch');
  const [f, setF] = useState({ vehicle: '', driver: '', mobile: '', logger: '' });
  const p = po.data;
  const papersIn = docs.data !== undefined && docs.data.every((d) => d.status === 'UPLOADED' || d.status === 'ACCEPTED');
  const coldChain = p !== undefined && p.coldChain !== null;
  const formOk = f.vehicle.trim().length >= 6 && f.driver.trim() !== '' && isMobile(f.mobile) && (!coldChain || f.logger.trim() !== '');

  return (
    <div className="space-y-5">
      <PageHeader
        crumbs={
          <Link to="/purchasing?tab=orders" className="inline-flex items-center gap-1 hover:text-primary">
            <ArrowLeft className="size-4" /> Purchase orders
          </Link>
        }
        title={p === undefined ? 'Purchase order' : `PO ${p.number}`}
        description={p === undefined ? undefined : `${p.node} · delivery ${formatDateTime(p.deliveryFrom)} – ${formatDateTime(p.deliveryTo)}`}
        actions={p !== undefined && <Pill tone={PO[p.status].tone}>{PO[p.status].label}</Pill>}
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Header and lines" label="Order" state={po} bodyClassName="px-0 py-0 sm:px-0">
        {(d) => (
          <div>
            <dl className="grid gap-3 px-4 py-4 text-sm sm:grid-cols-2 sm:px-5 xl:grid-cols-4">
              <div>
                <dt className="text-xs text-muted-foreground">Node</dt>
                <dd className="font-medium">{d.node}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Cold chain</dt>
                <dd className="font-medium">{d.coldChain ?? 'Not needed'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Approver</dt>
                <dd className="font-medium">{d.approver ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Approvals</dt>
                <dd className="num font-medium">{`${String(d.approvalsDone)} of ${String(d.approvalsNeeded)}`}</dd>
              </div>
            </dl>
            <div className="border-t">
              <DataTable columns={LINES} rows={d.lines} rowKey={(l) => l.lineId} empty={<EmptyState compact title="No lines" />} />
            </div>
          </div>
        )}
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section screen={SCREEN} title="Document checklist" label="Papers" hint="Dispatch opens when every paper is in" state={docs}>
          {(list) => (
            <ul className="-my-3 divide-y">
              {list.map((d) => (
                <DocumentLine key={d.type} poId={id} doc={d} onDone={() => void docs.refetch()} />
              ))}
            </ul>
          )}
        </Section>

        <Section screen={SCREEN} title="Dispatch form" label="Dispatch" state={docs}>
          {() =>
            !papersIn ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Lock className="size-4" /> Upload every paper first.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="form-grid">
                  <FormField id="veh" label="Vehicle number" required>
                    <Input id="veh" value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value.toUpperCase() })} className="font-mono uppercase" />
                  </FormField>
                  <FormField id="drv" label="Driver name" required>
                    <Input id="drv" value={f.driver} onChange={(e) => setF({ ...f, driver: e.target.value })} />
                  </FormField>
                  <FormField id="drvm" label="Driver mobile" required>
                    <Input id="drvm" inputMode="tel" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} />
                  </FormField>
                  <FormField
                    id="log"
                    label="Temperature logger ID"
                    required={coldChain}
                    help={coldChain ? `Cold chain: ${p.coldChain ?? ''}` : 'Only for cold-chain goods'}
                  >
                    <Input id="log" value={f.logger} onChange={(e) => setF({ ...f, logger: e.target.value })} className="font-mono" />
                  </FormField>
                </div>
                <ActionButton
                  action={dispatch}
                  disabled={!formOk || p?.status !== 'APPROVED'}
                  onClick={() =>
                    void dispatch
                      .run({
                        params: { id },
                        body: { vehicleNo: f.vehicle.trim(), driverName: f.driver.trim(), driverMobile: f.mobile.trim(), loggerId: f.logger.trim() || undefined },
                      })
                      .then(() => {
                        dispatch.reset();
                        toast.success('Dispatch recorded');
                        void po.refetch();
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <Truck /> Record dispatch
                </ActionButton>
                {p !== undefined && p.status !== 'APPROVED' && <p className="text-xs text-muted-foreground">Dispatch opens once the PO is approved.</p>}
              </div>
            )
          }
        </Section>
      </div>

      <Section screen={SCREEN} title="Three-way match" hint="PO vs goods received vs your invoice, per line" state={match} bodyClassName="px-0 py-0 sm:px-0">
        {(rows) => (
          <DataTable columns={MATCHES} rows={rows} rowKey={(m) => m.lineId} empty={<EmptyState compact title="Nothing to match until the goods are received" />} />
        )}
      </Section>
    </div>
  );
}
