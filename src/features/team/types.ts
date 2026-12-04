import type { IsoDateTime } from '@/api/types';
import type { VendorRole } from '@/config/screens';

/* UI data needs of V-14a / V-14b (Design Book p18). No schema is documented: confirm with the backend. */

/** GET /vendor/users (API #112). */
export interface VendorUser {
  userId: string;
  name: string;
  email: string;
  mobileMasked: string | null;
  role: VendorRole;
  mfa: 'ON' | 'OFF';
  status: 'ACTIVE' | 'INVITED' | 'DEACTIVATED';
  lastSeenAt: IsoDateTime | null;
}

export type Access = 'FULL' | 'READ' | 'NONE';

/** GET /vendor/roles/matrix (API #116). */
export interface RolesMatrix {
  modules: { key: string; label: string }[];
  access: Record<VendorRole, Record<string, Access>>;
}

