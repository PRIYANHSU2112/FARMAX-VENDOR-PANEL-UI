/**
 * Master data the forms use: GET /master/product-categories (API #17), /master/document-types (#18),
 * /master/territories (#19), /master/reason-codes (#20). No schema is documented: confirm with the backend.
 */
export interface MasterItem {
  code: string;
  label: string;
  /** Document types: required for every vendor, or only for some categories (drug licence). */
  mandatory?: boolean;
  kind?: 'DOCUMENT' | 'CERTIFICATION';
  /** Territories: parent district or state. */
  parent?: string;
}
