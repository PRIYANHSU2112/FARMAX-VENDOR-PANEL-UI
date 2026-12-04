import { Lock, ShieldAlert, UserX, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';

import { FullPageState } from '@/components/common/states';
import { ShellSkeleton } from '@/components/layout/ShellSkeleton';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';

import { ROLE_LABEL, canOpen } from './roles';
import { useAuth } from './useAuth';

/** Waits for the session, then the portal, the first sign-in steps, or the sign-in page. */
export function RequireAuth() {
  const { status, me, user, roles, reload, signOut } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <ShellSkeleton />;
  if (status === 'error')
    return (
      <FullPageState
        className="min-h-dvh"
        icon={WifiOff}
        title="Cannot reach the server"
        text="Check the connection and try again."
        action={<Button onClick={() => void reload()}>Try again</Button>}
      />
    );
  if (status === 'signedOut' || me === null)
    return <Navigate to="/sign-in" replace state={{ from: location.pathname + location.search }} />;
  const out = (
    <Button variant="outline" onClick={() => void signOut()}>
      Sign out
    </Button>
  );
  if (user?.userType !== 'VENDOR')
    return (
      <FullPageState
        className="min-h-dvh"
        icon={ShieldAlert}
        title="This portal is for vendor accounts"
        text="FarmX staff sign in to the admin panel."
        action={out}
      />
    );
  if (me.mustChangePassword) return <Navigate to="/first-sign-in" replace />;
  if (roles.size === 0)
    return (
      <FullPageState
        className="min-h-dvh"
        icon={UserX}
        title="No vendor role assigned"
        text={`Your account has none of the vendor roles (${Object.values(ROLE_LABEL).join(', ')}). Ask your vendor administrator to assign one.`}
        action={out}
      />
    );
  return <Outlet />;
}

/** A screen the user's role may not open: says so (the menu hides it, a link may still lead here). */
export function RoleGate({ screen, children }: { screen: string; children: ReactNode }) {
  const { roles } = useAuth();
  const def = screenOf(screen);
  if (canOpen(roles, def)) return children;
  return (
    <FullPageState
      icon={Lock}
      title={`${def.title} is not part of your role`}
      text={`Open to: ${def.roles.map((r) => ROLE_LABEL[r]).join(', ')}.`}
      action={
        <Button asChild variant="outline">
          <Link to="/">Back to start</Link>
        </Button>
      }
    />
  );
}
