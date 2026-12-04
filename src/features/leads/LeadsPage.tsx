import { FileSpreadsheet, FileText, Mail } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import type { MasterItem } from '@/api/master';
import { isServed, useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { Countdown } from '@/components/data/Countdown';
import { type Column } from '@/components/data/DataTable';
import { isoDay } from '@/components/data/dateRange';
import { DownloadButton } from '@/components/data/DownloadButton';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { FilterSelect, SearchBox } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { Segmented } from '@/components/data/Segmented';
import { screenOf } from '@/config/lookup';
import type { CatalogueRow } from '@/features/catalogue/types';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { STATUS } from './parts/labels';
import { LeadCard } from './parts/LeadCard';
import { LeadsTabs } from './parts/LeadsTabs';
import { useRepOptions } from './parts/reps';
import type { LeadDetail, LeadRow } from './types';

const SCREEN = 'V-27';
type Queue = 'ALL' | 'NEW' | 'ACKNOWLEDGED' | 'BREACHING' | 'ESCALATED';

const COLUMNS: Column<LeadRow>[] = [
  { key: 'score', label: 'Score', cell: (r) => <span className={cn('num inline-grid size-9 place-items-center rounded-full text-sm font-bold', r.score >= 70 ? 'bg-success/15 text-success' : r.score >= 40 ? 'bg-warning/15 text-warning' : 'bg-surface-muted')}>{r.score}</span> },
  {
    key: 'farm',
    label: 'Farm · product',
    cell: (r) => (
      <span>
        <span className="font-medium">{r.farmBand}</span>
        <span className="block text-xs text-muted-foreground">
          {r.product} · {r.territory}
        </span>
      </span>
    ),
  },
  { key: 'slot', label: 'Slot', cell: (r) => (r.slot === null ? '—' : formatDateTime(r.slot)) },
  { key: 'rep', label: 'Rep', cell: (r) => r.rep ?? <span className="text-muted-foreground">Not assigned</span> },
  { key: 'sla', label: 'SLA', cell: (r) => (r.slaDueAt === null ? <span className="text-xs text-muted-foreground">Stopped</span> : <Countdown to={r.slaDueAt} />) },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Pill> },
];

/** @screen V-27 Leads queue & lead card (Design Book p30): score order, 2-working-hour SLA, acknowledge, assign, export, digest. */
export function LeadsPage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('lead');
  const [queue, setQueue] = useState<Queue>('ALL');
  const [rep, setRep] = useState('');
  const [product, setProduct] = useState('');
  const [territory, setTerritory] = useState('');
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const reps = useRepOptions();
  const products = useVendorList<CatalogueRow>('getVendorCatalogueItems', {}, 100);
  const territories = useVendorQuery<MasterItem[]>('getMasterTerritories');
  const query = useMemo(
    () => ({
      status: queue === 'ALL' ? undefined : queue,
      repId: rep === '' ? undefined : rep,
      productId: product === '' ? undefined : product,
      territory: territory === '' ? undefined : territory,
      q: q === '' ? undefined : q,
    }),
    [queue, rep, product, territory, q],
  );
  const list = useVendorList<LeadRow>('getVendorLeads', query);
  const detail = useVendorQuery<LeadDetail>('getVendorLeadsById', { params: { id: selected ?? '-' } }, selected !== null);
  const digest = useVendorAction('putVendorLeadsDigest');
  // No read of the digest setting is documented, so the toggle starts unset.
  const [digestOn, setDigestOn] = useState<'ON' | 'OFF' | 'UNKNOWN'>('UNKNOWN');
  const today = isoDay(new Date());
  const done = () => {
    void detail.refetch();
    void list.refetch();
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Leads" description="Farmers who asked about your products; acknowledge within two working hours" />
      <LeadsTabs active="queue" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <ListPanel
        screen={SCREEN}
        title="Queue table"
        label="Lead queue"
        hint="Highest score first, then the earliest slot"
        source={list}
        columns={COLUMNS}
        rowKey={(r) => r.leadId}
        onOpen={(r) => setParams({ lead: r.leadId }, { replace: true })}
        toolbar={
          <>
            <Segmented
              label="Status"
              value={queue}
              onChange={setQueue}
              options={[
                { value: 'ALL', label: 'All' },
                { value: 'NEW', label: 'New' },
                { value: 'ACKNOWLEDGED', label: 'Acknowledged' },
                { value: 'BREACHING', label: 'Breaching' },
                { value: 'ESCALATED', label: 'Escalated' },
              ]}
            />
            <FilterSelect label="Rep" value={rep} onChange={setRep} disabled={list.pending} options={[{ value: '', label: 'All reps' }, ...reps.map((r) => ({ value: r.repId, label: r.name }))]} />
            <FilterSelect label="Product" value={product} onChange={setProduct} disabled={list.pending} options={[{ value: '', label: 'All products' }, ...products.rows.map((p) => ({ value: p.itemId, label: p.name }))]} />
            <FilterSelect
              label="Territory"
              value={territory}
              onChange={setTerritory}
              disabled={list.pending}
              options={[{ value: '', label: 'All territories' }, ...(territories.data ?? []).map((t) => ({ value: t.code, label: t.label }))]}
            />
            <SearchBox value={text} onChange={setText} label="Search leads" placeholder="Lead number or product" disabled={list.pending} />
          </>
        }
        empty={<EmptyState compact title="No leads match" text="New enquiries appear here as farmers book." />}
      />

      {(detail.pending || selected !== null) && (
        <Section screen={SCREEN} title="Lead card" label={detail.data === undefined ? 'Lead' : `Lead · ${detail.data.leadNo}`} state={detail}>
          {(d) => <LeadCard lead={d} reps={reps} onDone={done} />}
        </Section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Section screen={SCREEN} title="Today's list export" label="Today's list" state={{ data: true, pending: !isServed('getVendorLeadsExport'), error: null, refetch: () => undefined }}>
          {() => (
            <div className="flex flex-wrap gap-2">
              <DownloadButton op="getVendorLeadsExport" input={{ query: { date: today, format: 'CSV' } }} name={`farmx-leads-${today}.csv`} variant="outline">
                <FileSpreadsheet /> CSV
              </DownloadButton>
              <DownloadButton op="getVendorLeadsExport" input={{ query: { date: today, format: 'PDF' } }} name={`farmx-leads-${today}.pdf`} variant="outline">
                <FileText /> PDF
              </DownloadButton>
            </div>
          )}
        </Section>
        <Section screen={SCREEN} title="Daily digest toggle" label="Daily digest" hint="One email each morning with the day's leads" state={{ data: true, pending: digest.pending, error: null, refetch: () => undefined }}>
          {() => (
            <div className="flex flex-wrap items-center gap-3">
              <Mail className="size-4 text-muted-foreground" />
              {(['ON', 'OFF'] as const).map((v) => (
                <ActionButton
                  key={v}
                  action={digest}
                  size="sm"
                  variant={digestOn === v ? 'primary' : 'outline'}
                  aria-pressed={digestOn === v}
                  onClick={() =>
                    void digest
                      .run({ body: { enabled: v === 'ON' } })
                      .then(() => {
                        digest.reset();
                        setDigestOn(v);
                        toast.success(v === 'ON' ? 'Digest on' : 'Digest off');
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  {v === 'ON' ? 'On' : 'Off'}
                </ActionButton>
              ))}
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
