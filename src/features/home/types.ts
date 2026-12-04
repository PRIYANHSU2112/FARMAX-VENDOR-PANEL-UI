import type { Decimal, IsoDateTime } from '@/api/types';
import type { PositionPart } from '@/components/data/positionStates';
import type { CountKey } from '@/config/navigation';

/**
 * What V-03 needs from GET /vendor/dashboard (API #36): fields read off the Design Book p6 board.
 * No response schema is documented; confirm these names with the backend. Money = rupees as text.
 */
export interface DashboardView {
  /** Data is live up to this instant. */
  asOf: IsoDateTime;
  position: PositionPart[];
  settlement: {
    settledToday: Decimal;
    inTodaysRun: Decimal;
    /** Ads and fees taken from payouts. */
    deductions: Decimal;
    nextPayout: { at: IsoDateTime; amount: Decimal; account: string | null } | null;
    /** e.g. "4:00 pm": when today's payout run closes. */
    runClosesAt: IsoDateTime | null;
  };
  ads: {
    walletBalance: Decimal;
    liveBookings: number;
    /** Next premium dates of the P1 home hero slot. */
    nextPremium: { date: string; placement: string; fare: Decimal; free: boolean }[];
  };
  flagged: { batchId: string; sku: string; batch: string; daysToExpiry: number; tool: string }[];
  leads: { leadId: string; farm: string; score: string; territory: string; slaDueAt: IsoDateTime }[];
  licences: { licenceId: string; name: string; expiresOn: string; daysLeft: number }[];
  stockByNode: { nodeId: string; node: string; units: number; value: Decimal; fillPercent: number | null; cold: boolean }[];
  expiry: { tier: 'safe' | 'tier1' | 'tier2' | 'tier3'; value: Decimal }[];
  projectedWriteOff: Decimal | null;
  offtake: { month: string; thisYear: number; lastYear: number }[];
  counts?: Partial<Record<CountKey, number>>;
}
