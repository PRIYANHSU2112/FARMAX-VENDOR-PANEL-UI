import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { api } from '@/api/client';
import { SessionEndedError } from '@/api/errors';
import { session, type SessionTokens, type SessionUser } from '@/api/session';

import { AuthContext, type AuthStatus, type Enrolment, type LoginAnswer, type Me } from './authContext';
import { vendorRoles } from './roles';

interface State {
  status: AuthStatus;
  me: Me | null;
  user: SessionUser | null;
  endedReason: string | null;
}

const SIGNED_OUT: State = { status: 'signedOut', me: null, user: null, endedReason: null };

/**
 * Sign-in for VENDOR users: JSON tokens in memory (api/session.ts). The profile and roles come from
 * GET /me; nothing about the session is kept in browser storage.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [state, setState] = useState<State>({ ...SIGNED_OUT, status: 'loading' });
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const current = useRef(state);
  current.current = state;

  const loadMe = useCallback(async () => {
    const { data } = await api.op<Me>('getMe');
    setState({ status: 'signedIn', me: data, user: session.user, endedReason: null });
  }, []);

  const start = useCallback(async () => {
    try {
      const user = await session.restore();
      if (user === null) setState(SIGNED_OUT);
      else await loadMe();
    } catch (error) {
      setState(error instanceof SessionEndedError ? SIGNED_OUT : { ...SIGNED_OUT, status: 'error' });
    }
  }, [loadMe]);

  useEffect(() => {
    void start();
    const stop = session.subscribe((e) => {
      if (e.type === 'ended') {
        client.clear();
        setState({ ...SIGNED_OUT, endedReason: e.reason });
      } else if (current.current.status === 'signedOut') {
        // Signed in from another tab.
        void loadMe().catch(() => undefined);
      }
    });
    return () => {
      stop();
    };
  }, [start, client, loadMe]);

  const begin = useCallback(
    async (tokens: SessionTokens) => {
      client.clear();
      setEnrolment(null);
      session.start(tokens);
      await loadMe();
    },
    [client, loadMe],
  );

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      const { data } = await api.op<LoginAnswer>('postAuthLogin', {
        body: { identifier, password, platform: 'WEB' },
      });
      if (data.status === 'mfa_required')
        return { status: data.status, challengeId: data.challengeId, methods: data.methods };
      if (data.status === 'mfa_enrollment_required') {
        setEnrolment({ token: data.accessToken, user: data.user ?? null });
        return { status: data.status };
      }
      await begin(data);
      return { status: data.status };
    },
    [begin],
  );

  const verifyMfa = useCallback(
    async (challengeId: string, input: { code: string } | { recoveryCode: string }) => {
      const { data } = await api.op<SessionTokens>('postAuthMfaVerify', {
        body: { challengeId, ...input },
      });
      await begin(data);
    },
    [begin],
  );

  const signOut = useCallback(async () => {
    const token = enrolment?.token;
    try {
      await api.op('postAuthLogout', token === undefined ? {} : { token });
    } catch {
      /* offline or already ended: this browser forgets the session either way */
    }
    setEnrolment(null);
    session.end(null);
    client.clear();
    setState(SIGNED_OUT);
  }, [client, enrolment]);

  const roles = useMemo(() => vendorRoles(state.me?.roles), [state.me]);
  const value = useMemo(
    () => ({ ...state, roles, enrolment, signIn, verifyMfa, begin, signOut, reload: start }),
    [state, roles, enrolment, signIn, verifyMfa, begin, signOut, start],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
