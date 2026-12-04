import { Gift } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { ActionButton } from '@/components/data/ActionButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Section } from '@/components/data/Section';
import { Input } from '@/components/ui/input';
import { screenOf } from '@/config/lookup';
import { formatNumber } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { useOpenBatches } from './parts/batches';
import { BatchSelect } from './parts/BatchSelect';
import { Economics } from './parts/Economics';
import { LiquidationTabs } from './parts/LiquidationTabs';
import type { ProgrammeCreated, Simulation } from './types';

const SCREEN = 'V-24b';
const READY = { data: true, pending: false, error: null, refetch: () => undefined };
const whole = (v: string) => Math.min(99, Number(v.replace(/\D/g, '')) || 0);

/** @screen V-24b Buy-X-get-Y (Design Book p27): free units come from the flagged batch only. */
export function BxgyPage() {
  const [params] = useSearchParams();
  const batches = useOpenBatches();
  const create = useVendorAction<ProgrammeCreated>('postVendorLiquidationBxgy');
  const [batchId, setBatchId] = useState(params.get('batch') ?? '');
  const [buy, setBuy] = useState(2);
  const [free, setFree] = useState(1);
  const [cap, setCap] = useState(2);
  const batch = batches.rows.find((b) => b.batchId === batchId) ?? null;
  const offer = useDebounced(useMemo(() => ({ batchId, buy, free }), [batchId, buy, free]), 400);
  const sim = useVendorQuery<Simulation>('postVendorLiquidationSimulate', { body: { tool: 'BXGY', ...offer } }, batchId !== '' && buy > 0 && free > 0);
  const pool = batch === null || buy + free === 0 ? 0 : Math.floor(batch.units / (buy + free));
  const ready = batch !== null && buy > 0 && free > 0 && cap > 0 && free <= buy && sim.data?.belowFloor !== true;

  return (
    <div className="space-y-5">
      <PageHeader title="Buy X get Y" description="Free units from the at-risk batch move stock faster than a price cut" />
      <LiquidationTabs active="bxgy" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Offer form" label="New offer" hint="Ends when the free pool runs out or the batch reaches Tier 3" state={READY}>
        {() => (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="space-y-4">
              <BatchSelect id="bx-batch" list={batches} value={batchId} onChange={setBatchId} />
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField id="bx-buy" label="Buy" required>
                  <Input id="bx-buy" inputMode="numeric" value={String(buy)} onChange={(e) => setBuy(whole(e.target.value))} />
                </FormField>
                <FormField id="bx-free" label="Get free" required error={free > buy ? 'No more free than bought' : undefined}>
                  <Input id="bx-free" inputMode="numeric" value={String(free)} onChange={(e) => setFree(whole(e.target.value))} />
                </FormField>
                <FormField id="bx-cap" label="Bundles per farm" required>
                  <Input id="bx-cap" inputMode="numeric" value={String(cap)} onChange={(e) => setCap(whole(e.target.value))} />
                </FormField>
              </div>
              <p className="flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2 text-sm">
                <Gift className="size-4 shrink-0 text-warning" />
                Buy {buy}, get {free} free · up to {cap} per farm
                {batch !== null && <span className="text-muted-foreground"> · pool of {formatNumber(pool)} bundles</span>}
              </p>
              <div className="flex justify-end">
                <ActionButton
                  action={create}
                  disabled={!ready}
                  onClick={() =>
                    void create
                      .run({ body: { batchId, buy, free, perFarmCap: cap } })
                      .then(() => {
                        create.reset();
                        toast.success('Offer created');
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <Gift /> Create offer
                </ActionButton>
              </div>
            </div>
            <div>{sim.pending ? <p className="text-sm text-muted-foreground">Margin preview waits for POST /vendor/liquidation/simulate (API #171).</p> : sim.data === undefined ? <p className="text-sm text-muted-foreground">Pick a batch to see what one bundle earns.</p> : <Economics sim={sim.data} per="bundle" />}</div>
          </div>
        )}
      </Section>
    </div>
  );
}
