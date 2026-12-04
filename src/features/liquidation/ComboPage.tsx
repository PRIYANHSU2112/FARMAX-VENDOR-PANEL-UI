import { Package, Plus, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { DataTable, type Column } from '@/components/data/DataTable';
import { PendingBanner } from '@/components/data/PendingApi';
import { Section } from '@/components/data/Section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { screenOf } from '@/config/lookup';
import { formatMoney, formatNumber, toNumber } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { Economics } from './parts/Economics';
import { LiquidationTabs } from './parts/LiquidationTabs';
import type { ComboSuggestion, ProgrammeCreated, Simulation } from './types';

const SCREEN = 'V-24a';
const money = (v: number) => formatMoney(v, true);
const whole = (v: string, max: number) => Math.min(max, Number(v.replace(/\D/g, '')) || 0);

/** @screen V-24a Combo builder (Design Book p27): a slow batch paired with a fast mover, priced as one, approved by the Category Manager. */
export function ComboPage() {
  const suggestions = useVendorQuery<ComboSuggestion[]>('getVendorLiquidationCombosSuggestions');
  const create = useVendorAction<ProgrammeCreated>('postVendorLiquidationCombos');
  const [pick, setPick] = useState<ComboSuggestion | null>(null);
  const [slowQty, setSlowQty] = useState(1);
  const [fastQty, setFastQty] = useState(1);
  const [price, setPrice] = useState('');
  const comboPrice = Number(price) || 0;
  const offer = useMemo(() => ({ items: pick === null ? [] : [{ batchId: pick.slow.batchId, qty: slowQty }, { sku: pick.fast.sku, qty: fastQty }], comboPrice }), [pick, slowQty, fastQty, comboPrice]);
  const body = useDebounced(offer, 400);
  const sim = useVendorQuery<Simulation>('postVendorLiquidationSimulate', { body: { tool: 'COMBO', ...body } }, pick !== null && comboPrice > 0);
  const separate = pick === null ? 0 : toNumber(pick.slow.price) * slowQty + toNumber(pick.fast.price) * fastQty;
  const ready = pick !== null && comboPrice > 0 && comboPrice < separate && sim.data?.belowFloor !== true;

  const columns: Column<ComboSuggestion>[] = [
    {
      key: 'slow',
      label: 'Slow batch',
      cell: (r) => (
        <span>
          <span className="font-medium">{r.slow.item}</span> <span className="text-xs text-muted-foreground">{r.slow.pack}</span>
          <span className="block text-xs text-muted-foreground">{r.slow.daysToExpiry} days to expiry</span>
        </span>
      ),
    },
    {
      key: 'fast',
      label: 'Fast mover',
      cell: (r) => (
        <span>
          <span className="font-medium">{r.fast.item}</span> <span className="text-xs text-muted-foreground">{r.fast.pack}</span>
          <span className="block text-xs text-muted-foreground">{formatNumber(r.fast.offtakePerWeek)} a week</span>
        </span>
      ),
    },
    {
      key: 'use',
      label: '',
      cell: (r) => (
        <Button
          size="sm"
          variant={pick?.suggestionId === r.suggestionId ? 'primary' : 'outline'}
          onClick={(e) => {
            e.stopPropagation();
            setPick(r);
            setPrice('');
          }}
        >
          <Plus /> Use
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Combo builder" description="Sell a slow batch together with a product farmers already buy" />
      <LiquidationTabs active="combo" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Suggested pairings" label="Pairings" state={suggestions}>
        {(rows) => <DataTable columns={columns} rows={rows} rowKey={(r) => r.suggestionId} empty={<EmptyState compact title="No pairings suggested now" />} />}
      </Section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section screen={SCREEN} title="Combo composer and economics" label="Composer" state={{ data: pick ?? undefined, pending: create.pending, error: null, refetch: () => undefined }} idle={pick === null && 'Use a pairing above to start'}>
          {(p) => (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField id="cb-slow" label={`${p.slow.item} units`}>
                  <Input id="cb-slow" inputMode="numeric" value={String(slowQty)} onChange={(e) => setSlowQty(Math.max(1, whole(e.target.value, 10)))} />
                </FormField>
                <FormField id="cb-fast" label={`${p.fast.item} units`}>
                  <Input id="cb-fast" inputMode="numeric" value={String(fastQty)} onChange={(e) => setFastQty(Math.max(1, whole(e.target.value, 10)))} />
                </FormField>
                <FormField id="cb-price" label="Combo price (₹)" required error={comboPrice > 0 && comboPrice >= separate ? `Must be below ${money(separate)}` : undefined}>
                  <Input id="cb-price" inputMode="numeric" value={price} maxLength={7} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} />
                </FormField>
              </div>
              {sim.data !== undefined && comboPrice > 0 && <Economics sim={sim.data} per="bundle" />}
              <p className="text-xs text-muted-foreground">A combo goes live after the Category Manager approves it.</p>
              <div className="flex justify-end">
                <ActionButton
                  action={create}
                  disabled={!ready}
                  onClick={() =>
                    void create
                      .run({ body: { suggestionId: p.suggestionId, ...body, comboPrice } })
                      .then(() => {
                        create.reset();
                        toast.success('Combo sent for approval');
                        setPick(null);
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <Send /> Send for approval
                </ActionButton>
              </div>
            </div>
          )}
        </Section>

        <Section screen={SCREEN} title="Customer card preview" label="What farmers see" state={{ data: pick ?? undefined, pending: false, error: null, refetch: () => undefined }} idle={pick === null && 'The card appears with a pairing'}>
          {(p) => (
            <article className="overflow-hidden rounded-2xl border bg-surface shadow-sm">
              <div className="grid aspect-[2/1] place-items-center bg-surface-muted">
                <Package className="size-10 text-muted-foreground" />
              </div>
              <div className="space-y-1.5 p-4">
                <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[11px] font-semibold text-warning">Combo offer</span>
                <h3 className="font-display font-semibold">
                  {slowQty} × {p.slow.item} + {fastQty} × {p.fast.item}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {p.slow.pack} · {p.fast.pack}
                </p>
                <p className="flex items-baseline gap-2">
                  <span className="num font-display text-xl font-bold">{comboPrice > 0 ? money(comboPrice) : '₹ —'}</span>
                  {separate > 0 && <span className="num text-sm text-muted-foreground line-through">{money(separate)}</span>}
                </p>
                {comboPrice > 0 && comboPrice < separate && <p className="text-xs font-semibold text-success">Save {money(separate - comboPrice)}</p>}
              </div>
            </article>
          )}
        </Section>
      </div>
    </div>
  );
}
