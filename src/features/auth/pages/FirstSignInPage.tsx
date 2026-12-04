import { BookOpenCheck, Check, ShieldCheck, TriangleAlert } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router';

import { api } from '@/api/client';
import { OpChip, PendingPill } from '@/components/data/PendingApi';
import { ShellSkeleton } from '@/components/layout/ShellSkeleton';
import { Button } from '@/components/ui/button';
import { OPS } from '@/api/ops';
import { cn } from '@/lib/cn';

import { AuthLayout } from '../parts/AuthLayout';
import { MfaEnrol } from '../parts/MfaEnrol';
import { NewPasswordForm } from '../parts/NewPasswordForm';
import { useAuth } from '../useAuth';

const STEPS = [
  { key: 'mfa', label: 'Two-factor sign-in' },
  { key: 'password', label: 'Your own password' },
  { key: 'guide', label: 'Listing Guide' },
] as const;
type StepKey = (typeof STEPS)[number]['key'];

/**
 * @screen V-02b First sign-in: none of the steps can be skipped. auth-service asks for 2FA first (the
 * enrolment token can do nothing else), then the temporary password is replaced.
 */
export function FirstSignInPage() {
  const { status, me, user, enrolment, begin, reload, signOut } = useAuth();
  const navigate = useNavigate();
  if (status === 'loading') return <ShellSkeleton />;
  if (enrolment === null && (status !== 'signedIn' || me === null)) return <Navigate to="/sign-in" replace />;

  const active: StepKey =
    enrolment !== null ? 'mfa' : me?.mustChangePassword === true ? 'password' : 'guide';
  const at = STEPS.findIndex((s) => s.key === active);
  const name = enrolment?.user?.fullName ?? user?.fullName ?? me?.fullName ?? '';

  return (
    <AuthLayout wide title="Secure your account" subtitle={name === '' ? undefined : `Signing in as ${name}`}>
      <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s.key} aria-current={i === at ? 'step' : undefined} className="space-y-2">
            <span
              className={cn(
                'block h-1 rounded-full transition-colors',
                i < at ? 'bg-success' : i === at ? 'bg-flame' : 'bg-surface-muted',
              )}
            />
            <span
              className={cn(
                'flex items-center gap-1 text-xs',
                i === at ? 'font-semibold text-foreground' : 'text-muted-foreground',
              )}
            >
              {i < at && <Check className="size-3.5 text-success" />} {i + 1}. {s.label}
            </span>
          </li>
        ))}
      </ol>

      {active === 'mfa' && enrolment !== null && (
        <MfaEnrol
          token={enrolment.token}
          onDone={(tokens) => {
            // Without tokens in the answer the user signs in again, now with the code.
            if (tokens === null) void signOut().then(() => navigate('/sign-in'));
            else void begin(tokens);
          }}
        />
      )}

      {/* @part New password */}
      {active === 'password' && (
        <NewPasswordForm
          currentLabel="Temporary password (from your welcome email)"
          submitLabel="Save password and continue"
          onSubmit={async ({ current, next }) => {
            await api.op('postAuthPasswordFirstChange', {
              body: { currentPassword: current, newPassword: next },
            });
            await reload();
          }}
        />
      )}

      {/* @part Listing Guide acknowledgement */}
      {active === 'guide' && (
        <div className="space-y-4">
          <div className="panel space-y-3 p-4">
            <p className="flex items-center gap-2 font-semibold">
              <BookOpenCheck className="size-5 text-primary" /> Listing Guide and verification terms
            </p>
            <p className="text-sm text-muted-foreground">
              FarmX creates and prices every listing. You confirm product facts, keep licences valid
              and answer catalogue checks; your acknowledgement is stored with a timestamp.
            </p>
            <div className="flex flex-wrap items-center gap-1.5 border-t pt-3">
              <PendingPill />
              <OpChip op={OPS.postVendorOnboardingAcknowledge} />
            </div>
            <p className="text-xs text-muted-foreground">
              The acknowledgement cannot be recorded until this endpoint is built. You can continue
              now; the portal will ask for it once it is live.
            </p>
          </div>
          <Button size="lg" className="w-full" onClick={() => void navigate('/', { replace: true })}>
            <ShieldCheck /> Continue to the portal
          </Button>
        </div>
      )}

      <p className="mt-6 flex items-start gap-2 rounded-xl bg-surface-muted/60 px-3 py-2.5 text-xs text-muted-foreground">
        <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />
        Closing or reloading this page signs you out: your session lives in this tab only.
      </p>
      <button
        type="button"
        onClick={() => void signOut().then(() => navigate('/sign-in'))}
        className="mt-3 w-full text-center text-xs text-muted-foreground hover:text-primary"
      >
        Sign out
      </button>
    </AuthLayout>
  );
}
