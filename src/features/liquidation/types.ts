import type { Decimal, IsoDateTime } from '@/api/types';

/* UI data needs of the liquidation toolkit V-22 to V-26b (Design Book p25–29, CRD §17). No schema is documented: confirm with the backend. */

export type LiqTool = 'FLASH_SALE' | 'COMBO' | 'BXGY' | 'TERRITORY_EVENT' | 'YEAR_END' | 'DAY_180';

/** GET /vendor/liquidation/batches (API #164): two clocks per batch. */
export interface FlaggedBatch {
  batchId: string;
  batch: string;
  sku: string;
  item: string;
  pack: string;
  category: string;
  units: number;
  daysToExpiry: number;
  daysSinceReceipt: number;
  offtakePerWeek: number;
  /** 0 = not on the ladder yet. */
  tier: 0 | 1 | 2 | 3;
  projectedWriteOff: Decimal;
  recommendedTool: LiqTool | null;
  /** Expired and quarantined batches cannot be put on sale. */
  locked: 'EXPIRED' | 'QUARANTINED' | null;
  /** Day the batch moves to the next tier, when it is within a week. */
  nextTierOn: string | null;
}

/** GET/PUT /vendor/liquidation/ladder (API #165, #166). Guardrails come from the agreement. */
export interface LadderTier {
  tier: 1 | 2 | 3;
  daysToExpiry: number;
  discountPct: number;
  minPct: number;
  maxPct: number;
}

export interface LadderCategory {
  category: string;
  label: string;
  tiers: LadderTier[];
  /** A Tier 3 change waits for the Category Manager. */
  pendingApproval: boolean;
}

export type ProgrammeState = 'PENDING_APPROVAL' | 'SCHEDULED' | 'LIVE' | 'PAUSED' | 'ENDED' | 'REJECTED';

/** GET /vendor/liquidation/programmes (API #167). */
export interface Programme {
  programmeId: string;
  name: string;
  tool: LiqTool;
  state: ProgrammeState;
  from: string;
  to: string;
  unitsSold: number;
}

/** GET /vendor/liquidation/programmes/{id} (API #168). */
export interface ProgrammeDetail extends Programme {
  batches: { batch: string; item: string; units: number }[];
  discountPct: number | null;
  territories: string[];
  approver: string | null;
  note: string | null;
}

/** POST /vendor/liquidation/simulate (API #171): money per unit (per bundle for combo and buy-X-get-Y). */
export interface Simulation {
  farmerPrice: Decimal;
  farmxFee: Decimal;
  floor: Decimal;
  vendorReceipt: Decimal;
  belowFloor: boolean;
  insideGuardrail: boolean;
  /** The same items sold one by one at today's price, for the side-by-side view. */
  separately: { farmerPrice: Decimal; vendorReceipt: Decimal } | null;
}

/** POST /vendor/liquidation/flash-sales, combos, bxgy, territory-events, year-end-sales (API #172, #174, #175, #177, #179). */
export interface ProgrammeCreated {
  programmeId: string;
  state: ProgrammeState;
  approver: string | null;
}

/** GET /vendor/liquidation/combos/suggestions (API #173). */
export interface ComboSuggestion {
  suggestionId: string;
  slow: { batchId: string; item: string; pack: string; daysToExpiry: number; price: Decimal };
  fast: { sku: string; item: string; pack: string; offtakePerWeek: number; price: Decimal };
}

/** POST /vendor/liquidation/territory-events/pool-preview (API #176). */
export interface PoolPreview {
  rows: { batchId: string; item: string; batch: string; units: number; valueAtEventPrice: Decimal }[];
  totalValue: Decimal;
  vendorFundedCost: Decimal;
}

/** GET /vendor/liquidation/year-end-calendar (API #178). */
export interface YearEndPeriod {
  periodId: string;
  label: string;
  kind: 'CALENDAR' | 'FISCAL';
  from: string;
  to: string;
  state: 'BOOKED' | 'PENDING' | 'OPEN';
  planBy: string;
  flaggedStockValue: Decimal;
  skus: { sku: string; item: string; pack: string; units: number; stackingCapPct: number }[];
}

export type Day180Choice = 'RETURN' | 'EXTEND' | 'DESTROY';

/** GET /vendor/liquidation/day180-decisions (API #180). */
export interface Day180Lot {
  lotId: string;
  item: string;
  batch: string;
  units: number;
  receivedAt: IsoDateTime;
  graceEndsAt: IsoDateTime;
  decision: Day180Choice | null;
}

/** GET /vendor/liquidation/day180-decisions/{id} (API #181). */
export interface Day180Detail extends Day180Lot {
  options: { choice: Day180Choice; fee: Decimal; detail: string }[];
  /** Storage charged per day once the grace ends. */
  storagePerDay: Decimal;
  documents: { kind: 'RETURN_PROPOSAL' | 'DEBIT_NOTE' | 'EWAY_BILL'; url: string | null }[];
}

/** GET /vendor/liquidation/report (API #183). */
export interface LiquidationReport {
  unitsCleared: number;
  valueCleared: Decimal;
  realisedDiscountPct: number;
  writeOffAvoided: Decimal;
  fees: Decimal;
  byTool: { tool: LiqTool; value: Decimal }[];
  feeRows: { type: string; amount: Decimal }[];
}
