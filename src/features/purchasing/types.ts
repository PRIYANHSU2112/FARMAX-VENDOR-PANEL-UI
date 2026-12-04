import type { Decimal, IsoDateTime } from '@/api/types';

/* UI data needs of V-06a / V-06b (Design Book p9–10). No schema is documented: confirm with the backend. */

/** GET /vendor/rate-card (API #57): agreed, effective-dated rates; the vendor cannot change them. */
export interface RateCardLine {
  rateId: string;
  sku: string;
  item: string;
  pack: string;
  rate: Decimal;
  unit: string;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export type QuotationStatus = 'DRAFT' | 'SUBMITTED' | 'ACCEPTED' | 'RETURNED' | 'CLOSED';

/** GET /vendor/quotations (API #58). */
export interface QuotationRow {
  quotationId: string;
  number: string;
  /** Drafted from the demand forecast, or started by hand. */
  source: 'FORECAST' | 'MANUAL';
  lineCount: number;
  value: Decimal;
  status: QuotationStatus;
  submittedAt: IsoDateTime | null;
}

export interface QuotationLine {
  lineId: string;
  sku: string;
  item: string;
  pack: string;
  suggestedQty: number | null;
  quantity: number;
  saleOrReturn: boolean;
  /** Discount ladder the line sells under (agreed ladders only). */
  ladder: string | null;
  /** From the rate card: locked. */
  rate: Decimal;
  state: 'SUGGESTED' | 'ACCEPTED' | 'AMENDED' | 'REMOVED';
}

/** GET /vendor/quotations/{id} (API #60). */
export interface QuotationDetail extends QuotationRow {
  lines: QuotationLine[];
  ladders: string[];
  /** Why FarmX returned it. */
  note: string | null;
}

export type PoStatus = 'AWAITING_APPROVAL' | 'APPROVED' | 'DISPATCHED' | 'RECEIVED' | 'CLOSED' | 'CANCELLED';
export type MatchState = 'WAITING' | 'MATCHED' | 'WITHIN_TOLERANCE' | 'VARIANCE';

/** GET /vendor/purchase-orders (API #63). */
export interface PoRow {
  poId: string;
  number: string;
  node: string;
  status: PoStatus;
  approvalsDone: number;
  approvalsNeeded: number;
  docsReady: number;
  docsNeeded: number;
  nextBlocker: string | null;
  match: MatchState;
  value: Decimal;
  createdAt: IsoDateTime;
}

/** GET /vendor/purchase-orders/{id} (API #64). */
export interface PoDetail extends PoRow {
  deliveryFrom: IsoDateTime;
  deliveryTo: IsoDateTime;
  coldChain: string | null;
  approver: string | null;
  lines: { lineId: string; sku: string; item: string; batchExpectation: string; qty: number; rate: Decimal; taxPct: number; amount: Decimal }[];
}

/** GET /vendor/purchase-orders/{id}/documents (API #66). */
export interface PoDocument {
  type: 'PROFORMA' | 'CHALLAN' | 'GOODS_ON_APPROVAL' | 'EWAY_BILL';
  label: string;
  status: 'MISSING' | 'UPLOADED' | 'ACCEPTED' | 'REJECTED';
  fileName: string | null;
  uploadedAt: IsoDateTime | null;
  reason: string | null;
}

/** GET /vendor/purchase-orders/{id}/three-way-match (API #68). */
export interface MatchLine {
  lineId: string;
  item: string;
  poQty: number;
  grnQty: number | null;
  invoiceQty: number | null;
  poRate: Decimal;
  invoiceRate: Decimal | null;
  tolerancePct: number;
  variance: Decimal | null;
  state: MatchState;
}
