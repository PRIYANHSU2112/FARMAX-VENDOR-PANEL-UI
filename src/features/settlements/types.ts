import type { Decimal, IsoDateTime } from '@/api/types';

/* UI data needs of V-09a / V-09b (Design Book p14–15). No schema is documented: confirm with the backend. */

export type Rail = 'NEFT' | 'RTGS' | 'IMPS' | 'UPI';

/** GET /vendor/settlements/summary (API #79). */
export interface SettlementSummary {
  settled: Decimal;
  pending: Decimal;
  inTransit: Decimal;
  creditNotes: Decimal;
  deductions: Decimal;
  nextPayout: { date: string; amount: Decimal; rail: Rail; accountMasked: string } | null;
}

export type RunStatus = 'SCHEDULED' | 'PROCESSING' | 'PAID' | 'FAILED' | 'HELD';

/** GET /vendor/settlements/payout-runs (API #80). */
export interface PayoutRun {
  runId: string;
  runDate: string;
  orders: number;
  units: number;
  gross: Decimal;
  deductions: Decimal;
  tds: Decimal;
  tcs: Decimal;
  net: Decimal;
  rail: Rail;
  status: RunStatus;
  utr: string | null;
  /** "Invoice INV-204 does not match the run" */
  heldReason: string | null;
}

/** GET /vendor/settlements/payout-runs/{id} (API #81). */
export interface PayoutRunDetail extends PayoutRun {
  attempts: { at: IsoDateTime; status: 'PAID' | 'FAILED' | 'RETRYING'; reason: string | null }[];
}

/** GET /vendor/settlements/invoices (API #85). */
export interface TaxInvoice {
  invoiceId: string;
  number: string;
  amount: Decimal;
  fileName: string;
  uploadedAt: IsoDateTime;
  status: 'CHECKING' | 'MATCHED' | 'MISMATCH';
  mismatch: string | null;
  heldRuns: string[];
}

/** GET /vendor/settlements/statement?month=YYYY-MM (API #82). */
export interface Statement {
  statementId: string;
  month: string;
  opening: Decimal;
  sales: Decimal;
  reversals: Decimal;
  deductions: Decimal;
  tds: Decimal;
  tcs: Decimal;
  payouts: Decimal;
  closing: Decimal;
  byProduct: { product: string; sales: Decimal }[];
  creditNoteId: string | null;
  gstDocumentId: string | null;
}

/** GET /vendor/settlements/deductions?month=YYYY-MM (API #83). */
export interface Deduction {
  deductionId: string;
  type: 'AD_CHARGES' | 'LIQUIDATION_FEES' | 'STORAGE' | 'OTHER';
  label: string;
  amount: Decimal;
  gst: Decimal;
  at: IsoDateTime;
  /** GST document (API #86). */
  documentId: string | null;
}
