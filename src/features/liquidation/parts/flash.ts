import { useState } from 'react';

import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { useDebounced } from '@/lib/useDebounced';

import type { LadderCategory, ProgrammeCreated, Simulation } from '../types';
import { useOpenBatches } from './batches';

export interface FlashDraft {
  batchId: string;
  pct: number;
  from: string;
  to: string;
  /** '' = every territory. */
  territory: string;
}

/** A flash sale draft carried in the link from V-23a to the proposal form V-23b. */
export const draftFrom = (p: URLSearchParams): FlashDraft => ({
  batchId: p.get('batch') ?? '',
  pct: Math.min(90, Math.max(1, Number(p.get('pct') ?? 10) || 10)),
  from: p.get('from') ?? '',
  to: p.get('to') ?? '',
  territory: p.get('territory') ?? '',
});

export const draftQuery = (d: FlashDraft) => new URLSearchParams({ batch: d.batchId, pct: String(d.pct), from: d.from, to: d.to, territory: d.territory }).toString();

/** State of the flash sale form: guardrail band from the ladder (API #165), margin impact (#171), create (#172). */
export function useFlashSale(initial: FlashDraft) {
  const [draft, setDraft] = useState(initial);
  const batches = useOpenBatches();
  const ladder = useVendorQuery<LadderCategory[]>('getVendorLiquidationLadder');
  const batch = batches.rows.find((b) => b.batchId === draft.batchId) ?? null;
  const tier = ladder.data?.find((c) => c.category === batch?.category)?.tiers.find((t) => t.tier === Math.max(1, batch?.tier ?? 1));
  const band = tier === undefined ? null : { min: tier.minPct, max: tier.maxPct };
  const pct = useDebounced(draft.pct);
  const sim = useVendorQuery<Simulation>('postVendorLiquidationSimulate', { body: { tool: 'FLASH_SALE', batchId: draft.batchId, discountPct: pct } }, draft.batchId !== '');
  const create = useVendorAction<ProgrammeCreated>('postVendorLiquidationFlashSales');
  const inside = band !== null && draft.pct >= band.min && draft.pct <= band.max;
  const ready = batch !== null && draft.from !== '' && draft.to !== '' && draft.to >= draft.from && sim.data?.belowFloor !== true;
  const submit = () =>
    create.run({ body: { batchId: draft.batchId, discountPct: draft.pct, from: draft.from, to: draft.to, territory: draft.territory === '' ? undefined : draft.territory } });
  return { draft, setDraft, batches, batch, band, inside, sim, create, ready, submit };
}

export type FlashSale = ReturnType<typeof useFlashSale>;
