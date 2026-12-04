import { describe, expect, it } from 'vitest';

import type { OpKey } from '@/api/ops';
import type { BookingDetail, ReviewSummary, Wallet } from '@/features/ads/types';
import type { CatalogueItem } from '@/features/catalogue/types';
import type { LadderCategory } from '@/features/liquidation/types';

import { handlers } from './handlers';
import { Answer, type In } from './kit';

/** Calls a sample handler straight (no pause) and unwraps paged answers. */
function call<T>(key: OpKey, input: Partial<In> = {}): T {
  const handler = handlers[key];
  if (handler === undefined) throw new Error(`no handler for ${key}`);
  const out = handler({ params: {}, query: {}, body: {}, ...input });
  return (out instanceof Answer ? out.data : out) as T;
}

describe('sample data flows', () => {
  it('books an ad slot end to end and pays from the wallet', () => {
    const before = Number(call<Wallet>('getVendorAdsWallet').balance);
    const audience = { territories: ['TG-WGL', 'TG-KRN'], ageBand: 'Any age', productionTypes: [], b2c: false };
    const b = call<BookingDetail>('postVendorAdsBookings', { body: { objective: 'SALES', productIds: ['IT-HL-FD-BS50'], audience } });
    const id = { id: b.bookingId };
    const dates = [20, 21, 22].map((d) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10));
    call('patchVendorAdsBookingsById', { params: id, body: { placementId: 'PL-P6', dates } });
    call('postVendorAdsBookingsByIdHold', { params: id, body: { placementId: 'PL-P6', dates } });
    call('putVendorAdsBookingsByIdCreative', { params: id, body: { creativeId: 'CRV-303', destination: 'PRODUCT_PAGE' } });
    const review = call<ReviewSummary>('getVendorAdsBookingsByIdReview', { params: id });
    expect(Number(review.cgst)).toBeCloseTo(Number(review.subtotal) * 0.09, 1);
    call('postVendorAdsBookingsByIdPay', { params: id, body: { method: 'WALLET' } });
    const after = call<BookingDetail>('getVendorAdsBookingsById', { params: id });
    expect(after.status).toBe('PENDING_AUTHORIZATION');
    expect(Number(call<Wallet>('getVendorAdsWallet').balance)).toBeCloseTo(before - Number(review.total), 2);
  });

  it('refuses an audience under 25 farms', () => {
    const audience = { territories: ['TG-HYD'], ageBand: '60+', productionTypes: ['Horticulture'], b2c: false };
    expect(() => call('postVendorAdsBookings', { body: { objective: 'SALES', productIds: ['IT-HL-FD-BS50'], audience } })).toThrow(/25 farms/);
  });

  it('verifies a catalogue item field by field, and blocks it while a correction is open', () => {
    const items = call<CatalogueItem[]>('getVendorCatalogueItems', { query: { state: 'WAITING' } });
    const blocked = items.find((i) => i.openCorrections > 0);
    const free = items.find((i) => i.openCorrections === 0);
    expect(blocked).toBeDefined();
    expect(() => call('postVendorCatalogueItemsByIdVerify', { params: { id: blocked?.itemId ?? '' } })).toThrow(/open correction/);
    const item = call<CatalogueItem>('getVendorCatalogueItemsById', { params: { id: free?.itemId ?? '' } });
    for (const f of item.fields.filter((x) => x.state !== 'VERIFIED')) call('postVendorCatalogueItemsByIdFieldsByFieldKeyVerify', { params: { id: item.itemId, fieldKey: f.key } });
    expect(call<CatalogueItem>('getVendorCatalogueItemsById', { params: { id: item.itemId } }).state).toBe('VERIFIED');
  });

  it('keeps a lead call open until it ends', () => {
    const id = { id: 'LEAD-1056' };
    call('postVendorLeadsByIdCalls', { params: id });
    expect(() => call('postVendorLeadsByIdDisposition', { params: id, body: { disposition: 'FOLLOW_UP_BOOKED' } })).toThrow(/call to end/);
  });

  it('holds the discount ladder inside the agreement guardrails', () => {
    const ladder = call<LadderCategory[]>('getVendorLiquidationLadder');
    const feed = ladder.find((c) => c.category === 'FEED');
    const tiers = (feed?.tiers ?? []).map(({ tier, daysToExpiry, discountPct }) => ({ tier, daysToExpiry, discountPct }));
    expect(() => call('putVendorLiquidationLadder', { body: { categories: [{ category: 'FEED', tiers: tiers.map((t) => (t.tier === 1 ? { ...t, discountPct: 60 } : t)) }] } })).toThrow(/agreement allows/);
    const out = call<{ pendingApproval: string[] }>('putVendorLiquidationLadder', { body: { categories: [{ category: 'FEED', tiers: tiers.map((t) => (t.tier === 3 ? { ...t, discountPct: 40 } : t)) }] } });
    expect(out.pendingApproval).toEqual(['Poultry feed']);
  });
});
