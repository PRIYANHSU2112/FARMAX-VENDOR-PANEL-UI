import { describe, expect, it } from 'vitest';

import { bonusOf } from './bonus';

const RULES = [
  { minAmount: '10000.00', bonusPct: 5 },
  { minAmount: '25000.00', bonusPct: 8 },
];

describe('top-up bonus', () => {
  it('gives nothing below the first rule', () => expect(bonusOf(9999, RULES)).toEqual({ pct: 0, bonus: 0 }));
  it('uses the best rule reached, at the boundary too', () => {
    expect(bonusOf(10000, RULES)).toEqual({ pct: 5, bonus: 500 });
    expect(bonusOf(25000, RULES)).toEqual({ pct: 8, bonus: 2000 });
  });
  it('rounds the bonus down to whole rupees', () => expect(bonusOf(10001, RULES).bonus).toBe(500));
});
