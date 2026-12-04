import { MapPinned, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import type { MasterItem } from '@/api/master';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { DatePicker } from '@/components/common/DatePicker';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { DataTable, type Column } from '@/components/data/DataTable';
import { isoDay } from '@/components/data/dateRange';
import { PendingBanner } from '@/components/data/PendingApi';
import { Section } from '@/components/data/Section';
import { StatTiles } from '@/components/data/StatTiles';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatMoney, formatNumber, toNumber } from '@/lib/format';

import { LiquidationTabs } from './parts/LiquidationTabs';
import type { PoolPreview, ProgrammeCreated } from './types';

const SCREEN = 'V-25a';
const money = (v: string | number) => formatMoney(toNumber(v), true);

const COLUMNS: Column<PoolPreview['rows'][number]>[] = [
  {
    key: 'item',
    label: 'Batch',
    cell: (r) => (
      <span>
        <span className="font-medium">{r.item}</span>
        <span className="block font-mono text-xs text-muted-foreground">{r.batch}</span>
      </span>
    ),
  },
  { key: 'units', label: 'Units', align: 'right', cell: (r) => <span className="num">{formatNumber(r.units)}</span> },
  { key: 'value', label: 'Value at event price', align: 'right', cell: (r) => <span className="num">{money(r.valueAtEventPrice)}</span> },
];

/** @screen V-25a Territory clearance event (Design Book p28): districts, stock pool and vendor-funded cost, request to the Category Manager. */
export function TerritoryEventPage() {
  const territories = useVendorQuery<MasterItem[]>('getMasterTerritories');
  // shortcut: districts are the top level of the territory list; use the tree's level once API #19 names it.
  const districts = useMemo(() => (territories.data ?? []).filter((t) => t.parent === undefined), [territories.data]);
  const [picked, setPicked] = useState<string[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [promote, setPromote] = useState(false);
  const pool = useVendorQuery<PoolPreview>('postVendorLiquidationTerritoryEventsPoolPreview', { body: { districts: picked } }, picked.length > 0);
  const request = useVendorAction<ProgrammeCreated>('postVendorLiquidationTerritoryEvents');
  const today = isoDay(new Date());
  const ready = picked.length > 0 && from !== '' && to !== '' && to >= from && (pool.data?.rows.length ?? 0) > 0;
  const toggle = (code: string) => setPicked((all) => (all.includes(code) ? all.filter((c) => c !== code) : [...all, code]));

  return (
    <div className="space-y-5">
      <PageHeader title="Territory clearance event" description="A short event in chosen districts, part funded by you, approved by the Category Manager" />
      <LiquidationTabs active="territory" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="District picker" label="Districts" state={territories}>
        {() =>
          districts.length === 0 ? (
            <EmptyState compact title="No districts" />
          ) : (
            <div className="flex flex-wrap gap-2">
              {districts.map((d) => (
                <button
                  key={d.code}
                  type="button"
                  aria-pressed={picked.includes(d.code)}
                  onClick={() => toggle(d.code)}
                  className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors', picked.includes(d.code) ? 'border-primary bg-primary-soft font-medium text-primary' : 'hover:bg-surface-muted')}
                >
                  <MapPinned className="size-3.5" /> {d.label}
                </button>
              ))}
            </div>
          )
        }
      </Section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section screen={SCREEN} title="Stock pool" label="Stock in the event" state={pool} idle={picked.length === 0 && 'Pick at least one district'}>
          {(p) => (
            <div className="space-y-4">
              <StatTiles
                cols={2}
                items={[
                  { label: 'Value at event price', value: money(p.totalValue) },
                  { label: 'You fund', value: money(p.vendorFundedCost), tone: 'warning' },
                ]}
              />
              <DataTable columns={COLUMNS} rows={p.rows} rowKey={(r) => r.batchId} empty={<EmptyState compact title="No flagged stock in these districts" />} />
            </div>
          )}
        </Section>

        <Section screen={SCREEN} title="Request event" label="Request" state={{ data: true, pending: request.pending, error: null, refetch: () => undefined }}>
          {() => (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <FormField id="te-from" label="First day" required>
                  <DatePicker value={from} onChange={setFrom} min={today} label="First day" />
                </FormField>
                <FormField id="te-to" label="Last day" required error={to !== '' && to < from ? 'Ends before it starts' : undefined}>
                  <DatePicker value={to} onChange={setTo} min={from === '' ? today : from} label="Last day" />
                </FormField>
              </div>
              <label className="flex items-start gap-2.5 text-sm">
                <input type="checkbox" checked={promote} onChange={(e) => setPromote(e.target.checked)} className="mt-0.5 accent-[var(--primary)]" />
                <span>
                  Promote on placement P6
                  <span className="block text-xs text-muted-foreground">The event banner shows to farms in the chosen districts.</span>
                </span>
              </label>
              <ActionButton
                action={request}
                className="w-full"
                disabled={!ready}
                onClick={() =>
                  void request
                    .run({ body: { districts: picked, from, to, promoteP6: promote } })
                    .then(() => {
                      request.reset();
                      toast.success('Requested: waits for the Category Manager');
                    })
                    .catch((e: unknown) => toast.error(errorMessage(e)))
                }
              >
                <Send /> Request event
              </ActionButton>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
