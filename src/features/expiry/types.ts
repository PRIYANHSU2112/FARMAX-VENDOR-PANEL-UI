import type { Decimal, IsoDateTime } from '@/api/types';

/* UI data needs of V-10a / V-10b (Design Book p11–12). No schema is documented: confirm with the backend. */

/** Traffic light of shelf life left; EXPIRED stock is blocked from sale. */
export type Tier = 'GREEN' | 'AMBER' | 'RED' | 'EXPIRED';

/** GET /vendor/expiry/summary (API #87). */
export interface ExpirySummary {
  tiers: { tier: Tier; value: Decimal; units: number; batches: number }[];
  projectedWriteOff: Decimal;
  /** "Q3 FY 2026-27" */
  quarter: string;
}

/** GET /vendor/expiry/batches (API #88). */
export interface ExpiryBatch {
  batchId: string;
  item: string;
  batch: string;
  node: string;
  shelfLifeLeftPct: number;
  daysLeft: number;
  tier: Tier;
  /** Step on the vendor's agreed discount ladder; null = not on the ladder yet. */
  ladderStep: number | null;
  discountPct: number | null;
  weeklyOfftake: number;
  projectedWriteOff: Decimal;
}

/** GET /vendor/expiry/six-month-unsold (API #89). */
export interface UnsoldLot {
  lotId: string;
  item: string;
  batch: string;
  node: string;
  receivedAt: IsoDateTime;
  ageDays: number;
  day150At: string;
  day180At: string;
  units: number;
  value: Decimal;
  storageAccrued: Decimal;
}

/** GET /vendor/expiry/expired (API #90). */
export interface ExpiredStock {
  batchId: string;
  item: string;
  batch: string;
  node: string;
  expiredOn: string;
  units: number;
  value: Decimal;
  status: 'BLOCKED' | 'AWAITING_DISPOSITION' | 'DISPOSED';
}
