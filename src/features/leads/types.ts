import type { Decimal, IsoDateTime } from '@/api/types';

/* UI data needs of the leads module V-27 to V-29b (Design Book p30–32, CRD §18). No schema is documented: confirm with the backend.
   Statuses and the seven dispositions follow the FarmX lead desk model used by the admin side. */

export type LeadStatus = 'NEW' | 'ACKNOWLEDGED' | 'CALL_DONE' | 'ESCALATED' | 'CONVERTED' | 'CLOSED';

export type Disposition = 'CONVERTED' | 'FOLLOW_UP_BOOKED' | 'NEEDS_SAMPLE' | 'NEEDS_VET' | 'PRICE_OBJECTION' | 'NOT_REACHABLE' | 'NOT_A_FIT';

/** GET /vendor/leads (API #184): sorted by score, then slot. */
export interface LeadRow {
  leadId: string;
  leadNo: string;
  score: number;
  farmBand: string;
  product: string;
  territory: string;
  slot: IsoDateTime | null;
  repId: string | null;
  rep: string | null;
  status: LeadStatus;
  /** End of the 2-working-hour clock; null once acknowledged. */
  slaDueAt: IsoDateTime | null;
}

export interface CallState {
  callId: string;
  state: 'DIALING' | 'RINGING' | 'CONNECTED' | 'ENDED' | 'FAILED';
  startedAt: IsoDateTime | null;
  endedAt: IsoDateTime | null;
  /** A call that ended still needs its disposition. */
  dispositionLogged: boolean;
}

/** GET /vendor/leads/{id} (API #185). The farmer's number never reaches the portal (masked bridge). */
export interface LeadDetail extends LeadRow {
  enquiry: string;
  scoreParts: { label: string; points: number }[];
  consent: { calls: boolean; recording: boolean; whatsapp: boolean };
  timeline: { at: IsoDateTime; title: string; by: string | null }[];
  escalation: { level: string; at: IsoDateTime; done: boolean }[];
  call: CallState | null;
  productId: string;
  pack: string;
  /** Locked tier prices of the product (BL-03): nobody types a price. */
  priceTiers: { minQty: number; price: Decimal }[];
}

/** POST /vendor/leads/{id}/assisted-orders (API #192). */
export interface AssistedOrder {
  assistedOrderId: string;
  quantity: number;
  unitPrice: Decimal;
  total: Decimal;
  rxCovered: boolean;
  rxNote: string | null;
  node: string;
  deliveryWindow: string;
}

/** GET /vendor/leads/funnel (API #195). */
export interface LeadFunnel {
  stages: { label: string; value: number }[];
  reps: { repId: string; rep: string; leads: number; ackInSla: number; converted: number; slaRate: number }[];
  dispositions: { disposition: Disposition; share: number }[];
  callTypes: { type: string; count: number }[];
}

/** GET /vendor/leads/disputes (API #199). */
export interface LeadDispute {
  disputeId: string;
  leadNo: string;
  reason: string;
  status: 'OPEN' | 'UNDER_REVIEW' | 'ACCEPTED' | 'REJECTED';
  raisedAt: IsoDateTime;
}
