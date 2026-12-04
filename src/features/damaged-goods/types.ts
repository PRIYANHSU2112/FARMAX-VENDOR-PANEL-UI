import type { Decimal, IsoDateTime } from '@/api/types';

/* UI data needs of V-12a (Design Book p13). No schema is documented: confirm with the backend. */

/** Damaged units waiting for, or showing, the vendor's election (BL-17, API #100). */
export interface DamageCase {
  incidentId: string;
  units: number;
  returnFreight: Decimal;
  destructionFee: Decimal;
  election: 'RETURN' | 'DESTROY' | null;
}

export type IncidentStatus = 'AWAITING_ELECTION' | 'RETURN_CHOSEN' | 'DESTROY_CHOSEN' | 'CLOSED';

/** GET /vendor/damage-incidents (API #98). */
export interface IncidentRow {
  incidentId: string;
  consignmentId: string;
  item: string;
  batch: string;
  units: number;
  /** Who pays: vendor (inbound), FarmX (in storage), carrier. */
  responsibility: 'VENDOR' | 'FARMX' | 'CARRIER';
  /** "Debited ₹4,200 from the next payout" */
  settlementEffect: string;
  status: IncidentStatus;
  reportedAt: IsoDateTime;
}

/** GET /vendor/damage-incidents/{id} (API #99). */
export interface IncidentDetail extends IncidentRow, Omit<DamageCase, 'incidentId' | 'units'> {
  photos: { url: string; takenAt: IsoDateTime; lat: number | null; lng: number | null; capturedBy: string }[];
  logger: { at: IsoDateTime; tempC: number }[];
  note: string | null;
}
