import { MapPin, Thermometer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import { rangeOf, type DateRange } from '@/components/data/dateRange';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { Segmented } from '@/components/data/Segmented';
import type { StatTone } from '@/components/data/StatTiles';
import { Trend } from '@/components/data/Trend';
import { screenOf } from '@/config/lookup';
import { formatDateTime, formatNumber, humanize } from '@/lib/format';

import { DamageElection } from './parts/DamageElection';
import type { IncidentDetail, IncidentRow, IncidentStatus } from './types';

const SCREEN = 'V-12a';

const STATUS: Record<IncidentStatus, { label: string; tone: StatTone }> = {
  AWAITING_ELECTION: { label: 'Waiting for your choice', tone: 'warning' },
  RETURN_CHOSEN: { label: 'Return chosen', tone: 'info' },
  DESTROY_CHOSEN: { label: 'Destruction chosen', tone: 'info' },
  CLOSED: { label: 'Closed', tone: 'muted' },
};

const COLUMNS: Column<IncidentRow>[] = [
  { key: 'id', label: 'Incident', cell: (r) => <span className="font-mono text-[13px] font-semibold">{r.incidentId}</span> },
  {
    key: 'item',
    label: 'Item · batch',
    cell: (r) => (
      <span>
        <span className="font-medium">{r.item}</span>
        <span className="block font-mono text-xs text-muted-foreground">{r.batch}</span>
      </span>
    ),
  },
  { key: 'units', label: 'Units', align: 'right', cell: (r) => <span className="num">{formatNumber(r.units)}</span> },
  { key: 'resp', label: 'Responsibility', cell: (r) => humanize(r.responsibility) },
  { key: 'effect', label: 'Settlement effect', minWidth: 180, cell: (r) => <span className="text-xs">{r.settlementEffect}</span> },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Pill> },
  { key: 'at', label: 'Reported', hideOnCard: true, cell: (r) => formatDateTime(r.reportedAt) },
];

/** @screen V-12a Damaged goods (Design Book p13): incidents, evidence, return or destruction (BL-17). */
export function DamagedGoodsPage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('incident');
  const [status, setStatus] = useState<'AWAITING_ELECTION' | 'ALL'>('AWAITING_ELECTION');
  const [range, setRange] = useState<DateRange>(() => rangeOf('90d'));
  const query = useMemo(() => ({ status: status === 'ALL' ? undefined : status, from: range.from, to: range.to }), [status, range]);
  const list = useVendorList<IncidentRow>('getVendorDamageIncidents', query);
  const detail = useVendorQuery<IncidentDetail>('getVendorDamageIncidentsById', { params: { id: selected ?? '-' } }, selected !== null);
  const done = () => {
    void detail.refetch();
    void list.refetch();
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Damaged goods" description="Damage found at receipt or in storage, with the evidence and who pays for it" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <ListPanel
        screen={SCREEN}
        title="Incident list"
        label="Incidents"
        source={list}
        columns={COLUMNS}
        rowKey={(r) => r.incidentId}
        onOpen={(r) => setParams({ incident: r.incidentId }, { replace: true })}
        toolbar={
          <>
            <Segmented
              label="Status"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'AWAITING_ELECTION', label: 'Awaiting choice' },
                { value: 'ALL', label: 'All' },
              ]}
            />
            <DateRangeFilter value={range} onChange={setRange} disabled={list.pending} />
          </>
        }
        empty={<EmptyState compact title={status === 'ALL' ? 'No incidents in these dates' : 'Nothing waits for your choice'} />}
      />

      {(detail.pending || selected !== null) && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Section screen={SCREEN} title="Evidence viewer" label={detail.data === undefined ? 'Evidence' : `Evidence · ${detail.data.incidentId}`} state={detail}>
            {(d) => (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {d.item} · batch <span className="font-mono">{d.batch}</span> ·{' '}
                  <Link to={`/consignments/${encodeURIComponent(d.consignmentId)}`} className="text-primary hover:underline">
                    consignment {d.consignmentId}
                  </Link>
                </p>
                {d.photos.length === 0 ? (
                  <EmptyState compact title="No photos" />
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {d.photos.map((p) => (
                      <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer" className="group relative overflow-hidden rounded-xl border">
                        <img src={p.url} alt={`Damage photo ${formatDateTime(p.takenAt)}`} loading="lazy" className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
                        <span className="absolute inset-x-0 bottom-0 bg-black/60 px-2 py-1 text-[10px] text-white">
                          {formatDateTime(p.takenAt)}
                          {p.lat !== null && p.lng !== null && (
                            <span className="flex items-center gap-0.5">
                              <MapPin className="size-2.5" /> {p.lat.toFixed(4)}, {p.lng.toFixed(4)}
                            </span>
                          )}
                          <span className="block opacity-80">by {p.capturedBy}</span>
                        </span>
                      </a>
                    ))}
                  </div>
                )}
                {d.logger.length > 0 && (
                  <div>
                    <p className="mb-1 flex items-center gap-1.5 text-sm font-medium">
                      <Thermometer className="size-4" /> Temperature logger
                    </p>
                    <Trend data={d.logger.map((l) => ({ at: formatDateTime(l.at), tempC: l.tempC }))} x="at" series={[{ key: 'tempC', label: '°C', color: 'var(--info)' }]} height={180} />
                  </div>
                )}
                {d.note !== null && <p className="rounded-xl bg-surface-muted px-3 py-2 text-sm">{d.note}</p>}
              </div>
            )}
          </Section>
          <Section screen={SCREEN} title="Return / destruction election" label="Your choice" state={detail}>
            {(d) => (
              <DamageElection
                damage={{ incidentId: d.incidentId, units: d.units, returnFreight: d.returnFreight, destructionFee: d.destructionFee, election: d.election }}
                onDone={done}
              />
            )}
          </Section>
        </div>
      )}
    </div>
  );
}
