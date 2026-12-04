import type { LadderTier } from '../types';

/** What is wrong with one category's ladder: each % inside its guardrail, days falling from Tier 1 to Tier 3. */
export function ladderErrors(tiers: readonly LadderTier[]): string[] {
  const errors: string[] = [];
  for (const t of tiers) {
    if (!Number.isFinite(t.discountPct) || t.discountPct < t.minPct || t.discountPct > t.maxPct)
      errors.push(`Tier ${String(t.tier)}: discount must be ${String(t.minPct)}–${String(t.maxPct)}%`);
    if (!Number.isInteger(t.daysToExpiry) || t.daysToExpiry < 1) errors.push(`Tier ${String(t.tier)}: days must be a whole number above 0`);
  }
  const sorted = [...tiers].sort((a, b) => a.tier - b.tier);
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    if (prev !== undefined && cur !== undefined && cur.daysToExpiry >= prev.daysToExpiry)
      errors.push(`Tier ${String(cur.tier)} must start closer to expiry than Tier ${String(prev.tier)}`);
  }
  return errors;
}

/** True when a Tier 3 value differs from the saved ladder (the change waits for the Category Manager). */
export const tier3Changed = (saved: readonly LadderTier[], draft: readonly LadderTier[]) => {
  const a = saved.find((t) => t.tier === 3);
  const b = draft.find((t) => t.tier === 3);
  return a?.daysToExpiry !== b?.daysToExpiry || a?.discountPct !== b?.discountPct;
};
