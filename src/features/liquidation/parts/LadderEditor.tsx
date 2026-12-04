import { Save } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction } from '@/api/vendor';
import { ActionButton } from '@/components/data/ActionButton';
import { Pill } from '@/components/data/Pill';
import { Input } from '@/components/ui/input';

import type { LadderCategory, LadderTier } from '../types';
import { ladderErrors, tier3Changed } from './ladder';

/** Tier days and % per category, kept inside the agreed guardrails (API #165 → #166). */
export function LadderEditor({ ladder, onSaved }: { ladder: readonly LadderCategory[]; onSaved: () => void }) {
  const save = useVendorAction('putVendorLiquidationLadder');
  const [draft, setDraft] = useState(ladder);
  const errors = draft.flatMap((c) => ladderErrors(c.tiers).map((e) => `${c.label} · ${e}`));
  const dirty = JSON.stringify(draft) !== JSON.stringify(ladder);
  const approval = draft.some((c, i) => tier3Changed(ladder[i]?.tiers ?? [], c.tiers));
  const set = (category: string, tier: LadderTier['tier'], patch: Partial<LadderTier>) =>
    setDraft((all) => all.map((c) => (c.category !== category ? c : { ...c, tiers: c.tiers.map((t) => (t.tier === tier ? { ...t, ...patch } : t)) })));

  return (
    <div className="space-y-4">
      {draft.map((c) => (
        <fieldset key={c.category} className="space-y-2 rounded-xl border p-3">
          <legend className="flex items-center gap-2 px-1 text-sm font-semibold">
            {c.label}
            {c.pendingApproval && <Pill tone="warning">Tier 3 change waiting</Pill>}
          </legend>
          <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-x-3 gap-y-2 text-sm">
            <span className="text-xs text-muted-foreground">Tier</span>
            <span className="text-xs text-muted-foreground">Days to expiry</span>
            <span className="text-xs text-muted-foreground">Discount %</span>
            {c.tiers.map((t) => (
              <TierRow key={t.tier} category={c} tier={t} onChange={(patch) => set(c.category, t.tier, patch)} />
            ))}
          </div>
        </fieldset>
      ))}
      {errors.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-danger/10 px-3 py-2 text-xs text-danger">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      {approval && <p className="text-xs text-warning">Tier 3 changes go to the Category Manager; the rest apply at once.</p>}
      <ActionButton
        action={save}
        className="w-full"
        disabled={!dirty || errors.length > 0}
        onClick={() =>
          void save
            .run({ body: { categories: draft.map((c) => ({ category: c.category, tiers: c.tiers.map(({ tier, daysToExpiry, discountPct }) => ({ tier, daysToExpiry, discountPct })) })) } })
            .then(() => {
              save.reset();
              toast.success(approval ? 'Saved; Tier 3 waits for the Category Manager' : 'Ladder saved');
              onSaved();
            })
            .catch((e: unknown) => toast.error(errorMessage(e)))
        }
      >
        <Save /> Save ladder
      </ActionButton>
    </div>
  );
}

function TierRow({ category, tier, onChange }: { category: LadderCategory; tier: LadderTier; onChange: (patch: Partial<LadderTier>) => void }) {
  const id = `${category.category}-${String(tier.tier)}`;
  return (
    <>
      <span className="font-medium">{tier.tier}</span>
      <Input id={`${id}-days`} aria-label={`${category.label} tier ${String(tier.tier)} days to expiry`} inputMode="numeric" value={String(tier.daysToExpiry)} onChange={(e) => onChange({ daysToExpiry: Number(e.target.value.replace(/\D/g, '')) })} />
      <span className="space-y-0.5">
        <Input
          id={`${id}-pct`}
          aria-label={`${category.label} tier ${String(tier.tier)} discount %`}
          inputMode="numeric"
          value={String(tier.discountPct)}
          onChange={(e) => onChange({ discountPct: Number(e.target.value.replace(/\D/g, '')) })}
        />
        <span className="block text-[11px] text-muted-foreground">
          {tier.minPct}–{tier.maxPct}% agreed
        </span>
      </span>
    </>
  );
}
