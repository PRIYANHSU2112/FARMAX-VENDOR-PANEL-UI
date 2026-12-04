import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';

import { useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { DataTable, type Column } from '@/components/data/DataTable';
import { PendingBanner } from '@/components/data/PendingApi';
import { PositionDonut } from '@/components/data/position';
import type { PositionState } from '@/components/data/positionStates';
import { Section } from '@/components/data/Section';
import { screenOf } from '@/config/lookup';
import { formatDate, formatInrShort, formatNumber, toNumber } from '@/lib/format';

import { DamageElection } from '@/features/damaged-goods/parts/DamageElection';
import { ReceiptCard } from './parts/ReceiptCard';
import type { ConsignmentDetail, ReceiptView } from './types';

const SCREEN = 'V-07b';

type Line = ConsignmentDetail['lines'][number];

const n = (v: number) => <span className="tabular-nums">{formatNumber(v)}</span>;
const LINE_COLUMNS: Column<Line>[] = [
  {
    key: 'item',
    label: 'Item / batch',
    cell: (l) => (
      <span>
        <span className="block font-medium">{l.item}</span>
        <span className="block font-mono text-[11px] text-muted-foreground">
          {l.batch} · exp {formatDate(l.expiresOn)}
        </span>
      </span>
    ),
  },
  { key: 'received', label: 'Received', align: 'right', cell: (l) => n(l.received) },
  { key: 'settled', label: 'Settled', align: 'right', cell: (l) => n(l.settled) },
  { key: 'notSettled', label: 'Not settled', align: 'right', cell: (l) => n(l.notSettled) },
  { key: 'unsold', label: 'Unsold', align: 'right', cell: (l) => n(l.unsold) },
  { key: 'value', label: 'Value', align: 'right', cell: (l) => <span className="num font-semibold">{formatInrShort(toNumber(l.value))}</span> },
];

/** @screen V-07b Consignment detail (Design Book p10): lines (API #71), receipt (API #72), damage election (API #100). */
export function ConsignmentDetailPage() {
  const { id = '' } = useParams();
  const detail = useVendorQuery<ConsignmentDetail>('getVendorConsignmentsById', { params: { id } });
  const receipt = useVendorQuery<ReceiptView>('getVendorConsignmentsByIdReceipt', { params: { id } });
  const [state, setState] = useState<PositionState | null>(null);
  const d = detail.data;

  return (
    <div className="space-y-5">
      <PageHeader
        crumbs={
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
            <Link to="/consignments" className="hover:text-primary">
              Consignments
            </Link>
            <ChevronRight className="size-3.5" aria-hidden />
            <span className="font-mono">{id}</span>
          </nav>
        }
        title={d === undefined ? id : `${d.consignmentId} · ${d.node}`}
        description={d === undefined ? undefined : (d.risk ?? `Received ${formatDate(d.receivedAt)}`)}
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Section screen={SCREEN} title="Lines by batch and expiry" state={detail} className="min-w-0 xl:col-span-8">
          {(v) => (
            <div className="space-y-4">
              <PositionDonut parts={v.position} selected={state} onSelect={setState} centerLabel="this consignment" />
              <div className="-mx-4 -mb-4 border-t sm:-mx-5">
                <DataTable
                  columns={LINE_COLUMNS}
                  rows={state === null ? v.lines : v.lines.filter((l) => l.state === state)}
                  rowKey={(l) => l.lineId}
                  empty={<EmptyState compact title="No line in this state" />}
                />
              </div>
            </div>
          )}
        </Section>
        <div className="grid min-w-0 content-start gap-4 xl:col-span-4">
          <Section screen={SCREEN} title="Receipt summary" label="Receipt acknowledgement" state={receipt}>
            {(r) => <ReceiptCard r={r} />}
          </Section>
          <Section screen={SCREEN} title="Damaged units election" label="Damaged units" state={receipt}>
            {(r) => <DamageElection damage={r.damage} onDone={() => void receipt.refetch()} />}
          </Section>
        </div>
      </div>
    </div>
  );
}
