import { useMemo, useState } from 'react';

import type { MasterItem } from '@/api/master';
import { useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { DataTable, type Column } from '@/components/data/DataTable';
import { Funnel } from '@/components/data/Funnel';
import { PendingBanner } from '@/components/data/PendingApi';
import { FilterSelect } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { Trend } from '@/components/data/Trend';
import { Input } from '@/components/ui/input';
import { screenOf } from '@/config/lookup';
import type { CatalogueRow } from '@/features/catalogue/types';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';

import { DISPOSITION } from './parts/labels';
import { LeadsTabs } from './parts/LeadsTabs';
import { useRepOptions } from './parts/reps';
import type { LeadFunnel } from './types';

const SCREEN = 'V-29a';
type RepRow = LeadFunnel['reps'][number];
const pct = (v: number) => `${(v * 100).toFixed(0)}%`;
const thisMonth = () => {
  const d = new Date();
  return `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const COLUMNS: Column<RepRow>[] = [
  { key: 'rep', label: 'Rep', cell: (r) => <span className="font-medium">{r.rep}</span> },
  { key: 'leads', label: 'Leads', align: 'right', cell: (r) => <span className="num">{formatNumber(r.leads)}</span> },
  { key: 'ack', label: 'Acknowledged in SLA', align: 'right', cell: (r) => <span className="num">{formatNumber(r.ackInSla)}</span> },
  { key: 'converted', label: 'Converted', align: 'right', cell: (r) => <span className="num">{formatNumber(r.converted)}</span> },
  { key: 'sla', label: 'SLA rate', align: 'right', cell: (r) => <span className={cn('num font-semibold', r.slaRate >= 0.9 ? 'text-success' : r.slaRate >= 0.7 ? 'text-warning' : 'text-danger')}>{pct(r.slaRate)}</span> },
];

/** @screen V-29a Lead funnel (Design Book p32): stages, per-rep SLA, disposition mix and call types. */
export function FunnelPage() {
  const [month, setMonth] = useState(thisMonth);
  const [rep, setRep] = useState('');
  const [territory, setTerritory] = useState('');
  const [product, setProduct] = useState('');
  const reps = useRepOptions();
  const territories = useVendorQuery<MasterItem[]>('getMasterTerritories');
  const products = useVendorList<CatalogueRow>('getVendorCatalogueItems', {}, 100);
  const query = useMemo(
    () => ({ month, repId: rep === '' ? undefined : rep, territory: territory === '' ? undefined : territory, productId: product === '' ? undefined : product }),
    [month, rep, territory, product],
  );
  const funnel = useVendorQuery<LeadFunnel>('getVendorLeadsFunnel', { query });

  return (
    <div className="space-y-5">
      <PageHeader title="Lead funnel" description="How enquiries become orders, and how fast each rep answers" />
      <LeadsTabs active="funnel" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="panel flex flex-wrap items-center gap-2 p-3">
        <Input type="month" aria-label="Month" value={month} max={thisMonth()} onChange={(e) => setMonth(e.target.value === '' ? thisMonth() : e.target.value)} className="w-40" />
        <FilterSelect label="Rep" value={rep} onChange={setRep} disabled={funnel.pending} options={[{ value: '', label: 'All reps' }, ...reps.map((r) => ({ value: r.repId, label: r.name }))]} />
        <FilterSelect
          label="Territory"
          value={territory}
          onChange={setTerritory}
          disabled={funnel.pending}
          options={[{ value: '', label: 'All territories' }, ...(territories.data ?? []).map((t) => ({ value: t.code, label: t.label }))]}
        />
        <FilterSelect label="Product" value={product} onChange={setProduct} disabled={funnel.pending} options={[{ value: '', label: 'All products' }, ...products.rows.map((p) => ({ value: p.itemId, label: p.name }))]} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Section screen={SCREEN} title="Funnel stages" label="Leads by stage" state={funnel}>
          {(f) => (f.stages.length === 0 ? <EmptyState compact title="No leads this month" /> : <Funnel steps={f.stages} />)}
        </Section>
        <Section screen={SCREEN} title="Disposition mix and call types" label="Call outcomes" state={funnel}>
          {(f) =>
            f.dispositions.length === 0 ? (
              <EmptyState compact title="No calls this month" />
            ) : (
              <div className="space-y-4">
                <Trend
                  data={f.dispositions.map((d) => ({ name: DISPOSITION[d.disposition], share: Math.round(d.share * 1000) / 10 }))}
                  x="name"
                  series={[{ key: 'share', label: 'Share %', color: 'var(--primary)', kind: 'bar' }]}
                  height={240}
                />
                <ul className="flex flex-wrap gap-2 text-sm">
                  {f.callTypes.map((c) => (
                    <li key={c.type} className="rounded-full border px-3 py-1">
                      {c.type} <span className="num font-semibold">{formatNumber(c.count)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          }
        </Section>
      </div>

      <Section screen={SCREEN} title="Per-rep table" label="Per rep" state={funnel}>
        {(f) => <DataTable columns={COLUMNS} rows={f.reps} rowKey={(r) => r.repId} empty={<EmptyState compact title="No rep activity this month" />} />}
      </Section>
    </div>
  );
}
