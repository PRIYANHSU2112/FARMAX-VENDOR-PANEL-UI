import type { Decimal, IsoDateTime } from '@/api/types';
import type { PositionPart, PositionState } from '@/components/data/positionStates';
import type { DamageCase } from '@/features/damaged-goods/types';

/*
 * What V-07a/b need (Design Book p10). No response schema is documented: confirm the field names
 * with the backend. Money = rupees as text.
 */

/** GET /vendor/consignments/summary (API #69). */
export interface ConsignmentSummary {
  openCount: number;
  position: PositionPart[];
}

export type FlagKind = 'new' | 'expiry' | 'damaged' | 'day150';

/** One row of GET /vendor/consignments (API #70). */
export interface ConsignmentRow {
  consignmentId: string;
  node: string;
  receivedAt: IsoDateTime;
  status: 'open' | 'closed';
  value: Decimal;
  units: number;
  position: PositionPart[];
  flags: { kind: FlagKind; label: string }[];
}

/** GET /vendor/consignments/{id} (API #71): the consignment and its lines by batch and expiry. */
export interface ConsignmentDetail {
  consignmentId: string;
  node: string;
  receivedAt: IsoDateTime;
  /** One line about the risk shown under the title, e.g. "Tier 3 batch B2408". */
  risk: string | null;
  position: PositionPart[];
  lines: {
    lineId: string;
    item: string;
    batch: string;
    expiresOn: string;
    received: number;
    settled: number;
    notSettled: number;
    unsold: number;
    value: Decimal;
    /** Main state of the line, for the donut filter. */
    state: PositionState;
  }[];
}

/** GET /vendor/consignments/{id}/receipt (API #72). */
export interface ReceiptView {
  expected: number;
  received: number;
  damaged: number;
  short: number;
  photos: { url: string; takenAt: IsoDateTime; lat: number | null; lng: number | null }[];
  grnUrl: string | null;
  /** Damaged units waiting for the vendor's election (API #100); null = none. */
  damage: DamageCase | null;
}
