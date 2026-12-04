import type { Decimal, IsoDateTime } from '@/api/types';

/* UI data needs of V-04a (Design Book p7). No schema is documented: confirm with the backend. */

export type AgreementStatus = 'PENDING_SIGNATURE' | 'SIGNED' | 'COUNTERSIGNED' | 'EXPIRED';

/** GET /vendor/agreements (API #37). */
export interface AgreementCard {
  agreementId: string;
  kind: 'EXCLUSIVITY' | 'DISTRIBUTION' | 'CONSIGNMENT';
  title: string;
  status: AgreementStatus;
  termStart: string;
  termEnd: string;
  renewalDate: string | null;
  renewalDue: boolean;
}

/** GET /vendor/agreements/{id} (API #38). */
export interface AgreementDetail extends AgreementCard {
  clauses: { clauseId: string; heading: string; text: string; risk: boolean }[];
  rates: { rateId: string; item: string; rate: Decimal; unit: string; effectiveFrom: string; effectiveTo: string | null }[];
  signedAt: IsoDateTime | null;
  countersignedAt: IsoDateTime | null;
  /** XXXX XXXX 1234 */
  signatoryMasked: string | null;
}

/** POST /vendor/agreements/{id}/esign/initiate (API #39). */
export interface EsignStart {
  txnId: string;
  /** Masked mobile linked to the Aadhaar. */
  sentTo: string;
}
