import { describe, expect, it } from 'vitest';

import type { LadderTier } from '../types';
import { ladderErrors, tier3Changed } from './ladder';

const LADDER: LadderTier[] = [
  { tier: 1, daysToExpiry: 90, discountPct: 10, minPct: 5, maxPct: 15 },
  { tier: 2, daysToExpiry: 60, discountPct: 20, minPct: 15, maxPct: 30 },
  { tier: 3, daysToExpiry: 30, discountPct: 35, minPct: 30, maxPct: 50 },
];

describe('discount ladder', () => {
  it('accepts a ladder inside its guardrails', () => expect(ladderErrors(LADDER)).toEqual([]));
  it('rejects a % outside the guardrail, at either side', () => {
    expect(ladderErrors(LADDER.map((t) => (t.tier === 1 ? { ...t, discountPct: 16 } : t)))).toHaveLength(1);
    expect(ladderErrors(LADDER.map((t) => (t.tier === 2 ? { ...t, discountPct: 14 } : t)))).toHaveLength(1);
  });
  it('rejects days that do not fall from Tier 1 to Tier 3', () => {
    expect(ladderErrors(LADDER.map((t) => (t.tier === 3 ? { ...t, daysToExpiry: 60 } : t)))).toEqual(['Tier 3 must start closer to expiry than Tier 2']);
  });
  it('spots a Tier 3 change only', () => {
    expect(tier3Changed(LADDER, LADDER.map((t) => (t.tier === 1 ? { ...t, discountPct: 12 } : t)))).toBe(false);
    expect(tier3Changed(LADDER, LADDER.map((t) => (t.tier === 3 ? { ...t, discountPct: 40 } : t)))).toBe(true);
  });
});
