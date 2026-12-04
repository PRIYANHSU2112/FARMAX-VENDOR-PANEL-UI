import type { IsoDateTime } from '@/api/types';

/*
 * UI data needs of the public onboarding (Design Book p4–p5). No schema is documented: confirm the
 * field names with the backend.
 */

export interface ApplicationDraft {
  companyName: string;
  registeredAddress: string;
  companyEmail: string;
  gstin: string;
  contactName: string;
  contactEmail: string;
  mobile: string;
  categories: string[];
}

/** POST /vendor-applications (API #21) and GET /vendor-applications/{id} (API #23). */
export interface ApplicationView extends ApplicationDraft {
  applicationId: string;
  applicationNo: string;
  aadhaarMasked: string | null;
  aadhaarVerified: boolean;
  documents: UploadedDocument[];
  certifications: Certification[];
}

/** POST /vendor-applications/{id}/documents (API #28): stored file + what was read from it. */
export interface UploadedDocument {
  docId: string;
  type: string;
  fileName: string;
  extracted: { field: string; value: string; matches: boolean | null }[];
  /** "Pages 2 and 3 are missing" (partial document). */
  problem: string | null;
}

export type StageState = 'done' | 'current' | 'todo' | 'paused' | 'failed';

/** GET /vendor-applications/track (API #32). */
export interface ApplicationTrack {
  applicationId: string;
  applicationNo: string;
  status: 'IN_REVIEW' | 'PAUSED' | 'REJECTED' | 'APPROVED';
  stages: { label: string; state: StageState; at: IsoDateTime | null; note: string | null }[];
  registryChecks: { check: string; source: string; result: 'PASS' | 'FAIL' | 'PENDING'; checkedAt: IsoDateTime | null }[];
  returned: { docId: string; document: string; reason: string }[];
}

/** Certifications on the application (API #30): the storefront shows them as badges once verified. */
export interface Certification {
  certId: string;
  type: string;
  label: string;
  fileName: string;
  validUntil: string;
  verified: boolean;
}

