import type { IsoDateTime } from '@/api/types';

/* UI data needs of V-13a / V-13b (Design Book p17). No schema is documented: confirm with the backend. */

/** GET /vendor/scorecard (API #108). */
export interface Scorecard {
  /** "Nov 2026" */
  period: string;
  grade: 'A' | 'B' | 'C' | 'D';
  score: number;
  measures: {
    key: string;
    label: string;
    value: number;
    target: number;
    unit: '%' | 'days' | 'hours' | 'count';
    higherIsBetter: boolean;
    /** Last six months, oldest first. */
    trend: number[];
  }[];
  actions: { actionId: string; measure: string; action: string; impact: string; link: string | null }[];
}

export type LicenceBand = 'OK' | 'D90' | 'D60' | 'D30' | 'EXPIRED';

/** GET /vendor/licences (API #109). */
export interface Licence {
  licenceId: string;
  type: string;
  label: string;
  number: string;
  expiresOn: string;
  daysLeft: number;
  band: LicenceBand;
  dependentListings: number;
  dependentAds: number;
  suspended: boolean;
  /** Renewal sent (API #110) and waiting for FarmX. */
  renewal: 'NONE' | 'SUBMITTED' | 'REJECTED';
}

/** GET /vendor/licences/registry-checks (API #111). */
export interface RegistryCheck {
  checkId: string;
  check: string;
  source: string;
  result: 'PASS' | 'FAIL' | 'PENDING';
  checkedAt: IsoDateTime;
}
