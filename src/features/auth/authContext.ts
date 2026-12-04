import { createContext } from 'react';

import type { SessionTokens, SessionUser } from '@/api/session';
import type { VendorRole } from '@/config/screens';

/** The signed-in user (`GET /v1/auth/me`). Vendor company fields are not on /me yet. */
export interface Me {
  id: string;
  fullName: string;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  employeeCode: string | null;
  avatarUrl: string | null;
  roles: { roleKey: string; roleName: string; scopeType: string; scopeId: string | null }[];
  permissions: string[];
  mfaEnabled: boolean;
  mfaRequired: boolean;
  mustChangePassword: boolean;
}

/** Answer of POST /v1/auth/auth/admin/login (password sign-in of INTERNAL and VENDOR users). */
export type LoginAnswer =
  | ({ status: 'authenticated' } & SessionTokens)
  | { status: 'mfa_required'; challengeId: string; methods: string[]; expiresIn: number }
  | { status: 'mfa_enrollment_required'; accessToken: string; expiresIn: number; user?: SessionUser };

export type SignInResult =
  | { status: 'authenticated' }
  | { status: 'mfa_required'; challengeId: string; methods: string[] }
  | { status: 'mfa_enrollment_required' };

/** First sign-in: the enrolment-only token, kept in memory until 2FA is on. */
export interface Enrolment {
  token: string;
  user: SessionUser | null;
}

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'error';

export interface AuthContextValue {
  status: AuthStatus;
  me: Me | null;
  user: SessionUser | null;
  roles: ReadonlySet<VendorRole>;
  enrolment: Enrolment | null;
  /** Why the last session ended (shown on the sign-in page). */
  endedReason: string | null;
  signIn: (identifier: string, password: string) => Promise<SignInResult>;
  verifyMfa: (
    challengeId: string,
    input: { code: string } | { recoveryCode: string },
  ) => Promise<void>;
  /** Tokens from the first TOTP confirm (enrolment) start the session. */
  begin: (tokens: SessionTokens) => Promise<void>;
  signOut: () => Promise<void>;
  /** Reads the profile again (after a password change …). */
  reload: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
