import { ArrowRight } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

import { useVendorList } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { formatDate, formatInrShort, formatNumber, humanize, toNumber } from '@/lib/format';

import { ExpiryTabs } from './parts/ExpiryTabs';
import type { ExpiredStock, UnsoldLot } from './types';

const SCREEN = 'V-10b';

const LOTS: Column<UnsoldLot>[] = [
  {
    key: 'lot',
    label: 'Lot',
    cell: (r) => (
      <span>
        <span className="font-medium">{r.item}</span>
        <span className="block font-mono text-xs text-muted-foreground">
          {r.batch} · {r.node}
        </span>
      </span>
    ),
  },
  { key: 'age', label: 'Age', align: 'right', cell: (r) => <Pill tone={r.ageDays >= 180 ? 'danger' : r.ageDays >= 150 ? 'warning' : 'muted'}>{`${String(r.ageDays)} days`}</Pill> },
  { key: 'd150', label: 'Day 150 flag', cell: (r) => formatDate(r.day150At) },
  { key: 'd180', label: 'Day 180 return', cell: (r) => <span className="font-medium">{formatDate(r.day180At)}</span> },
  { key: 'value', label: 'Value', align: 'right', cell: (r) => <span className="num">{`${formatInrShort(toNumber(r.value))} · ${formatNumber(r.units)} u`}</span> },
  { key: 'storage', label: 'Storage accrued', align: 'right', cell: (r) => <span className="num text-warning">{formatInrShort(toNumber(r.storageAccrued))}</span> },
  {
    key: 'choose',
    label: '',
    align: 'right',
    cell: (r) =>
      r.ageDays >= 150 && (
        <Button asChild size="sm" variant="outline">
          <Link to={`/liquidation/day-180?lot=${encodeURIComponent(r.lotId)}`}>
            Return, extend or destroy <ArrowRight />
          </Link>
        </Button>
      ),
  },
];

const EXPIRED: Column<ExpiredStock>[] = [
  {
    key: 'batch',
    label: 'Item · batch',
    cell: (r) => (
      <span>
        <span className="font-medium">{r.item}</span>
        <span className="block font-mono text-xs text-muted-foreground">{r.batch}</span>
      </span>
    ),
  },
  { key: 'node', label: 'Node', cell: (r) => r.node },
  { key: 'on', label: 'Expired on', cell: (r) => formatDate(r.expiredOn) },
  { key: 'units', label: 'Units', align: 'right', cell: (r) => <span className="num">{formatNumber(r.units)}</span> },
  { key: 'value', label: 'Value', align: 'right', cell: (r) => <span className="num">{formatInrShort(toNumber(r.value))}</span> },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={r.status === 'DISPOSED' ? 'muted' : 'danger'}>{humanize(r.status)}</Pill> },
];

/** @screen V-10b Six-month unsold and expired stock (Design Book p12): day-150 flag, day-180 return, storage accrual. */
export function UnsoldPage() {
  const [params] = useSearchParams();
  const tab = params.get('tab') === 'expired' ? 'expired' : 'unsold';
  const lots = useVendorList<UnsoldLot>('getVendorExpirySixMonthUnsold');
  const expired = useVendorList<ExpiredStock>('getVendorExpiryExpired');

  return (
    <div className="space-y-5">
      <PageHeader
        title={tab === 'expired' ? 'Expired stock' : 'Six-month unsold'}
        description={tab === 'expired' ? 'Blocked from sale and waiting for a decision' : 'Flagged at day 150; at day 180 choose return, a longer term or certified destruction'}
        actions={<ExpiryTabs active={tab} />}
      />
      <PendingBanner screen={screenOf(SCREEN)} />
      {tab === 'unsold' ? (
        <ListPanel screen={SCREEN} title="Unsold lots" source={lots} columns={LOTS} rowKey={(r) => r.lotId} empty={<EmptyState compact title="Nothing unsold for six months" />} />
      ) : (
        <ListPanel screen={SCREEN} title="Expired stock" source={expired} columns={EXPIRED} rowKey={(r) => r.batchId} empty={<EmptyState compact title="No expired stock" />} />
      )}
    </div>
  );
}
