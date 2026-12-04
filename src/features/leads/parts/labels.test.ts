import { describe, expect, it } from 'vitest';

import { tierFor } from './labels';

const TIERS = [
  { minQty: 10, price: '90.00' },
  { minQty: 1, price: '100.00' },
  { minQty: 50, price: '80.00' },
];

describe('locked tier price', () => {
  it('has no price below the first tier', () => expect(tierFor(0, TIERS)).toBeNull());
  it('picks the highest tier reached, at the boundary too', () => {
    expect(tierFor(9, TIERS)).toEqual({ minQty: 1, price: 100 });
    expect(tierFor(10, TIERS)).toEqual({ minQty: 10, price: 90 });
    expect(tierFor(500, TIERS)).toEqual({ minQty: 50, price: 80 });
  });
});
