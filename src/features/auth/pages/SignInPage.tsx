import { ArrowLeft, Loader2, LogIn } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';

import { OpChip, PendingPill } from '@/components/data/PendingApi';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getDemo } from '@/api/demo';
import { OPS } from '@/api/ops';

import { authError } from '../authError';
import { ROLE_LABEL } from '../roles';
import { AuthLayout } from '../parts/AuthLayout';
import { CodeInput } from '../parts/CodeInput';
import { FormError } from '../parts/FormError';
import { PasswordInput } from '../parts/PasswordInput';
import { useAuth } from '../useAuth';

type Step = { kind: 'password' } | { kind: 'mfa'; challengeId: string };

/** @screen C-01 Sign in: password, then the authenticator code (mandatory for vendors). */
export function SignInPage() {
  const { status, signIn, verifyMfa, endedReason } = useAuth();
  const navigate = useNavigate();
  const demoAccounts = getDemo()?.accounts ?? [];
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [step, setStep] = useState<Step>({ kind: 'password' });
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === 'signedIn') return <Navigate to={from} replace />;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(authError(err));
    } finally {
      setBusy(false);
    }
  };

  const submitPassword = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const result = await signIn(identifier.trim(), password);
      setPassword('');
      if (result.status === 'mfa_required') setStep({ kind: 'mfa', challengeId: result.challengeId });
      else if (result.status === 'mfa_enrollment_required') void navigate('/first-sign-in');
      else void navigate(from, { replace: true });
    });
  };

  const submitCode = (challengeId: string, value: string, isRecovery: boolean) =>
    run(async () => {
      await verifyMfa(challengeId, isRecovery ? { recoveryCode: value.trim() } : { code: value });
      void navigate(from, { replace: true });
    }).finally(() => setCode(''));

  if (step.kind === 'mfa')
    return (
      <AuthLayout title="Two-step sign-in" subtitle="Enter the 6-digit code from your authenticator app.">
        {/* @part Two-step code */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitCode(step.challengeId, recovery ?? code, recovery !== null);
          }}
          className="space-y-4"
        >
          {recovery === null ? (
            <CodeInput
              label="6-digit code"
              autoFocus
              value={code}
              invalid={error !== null}
              onChange={(v) => {
                setCode(v);
                if (v.length === 6 && !busy) void submitCode(step.challengeId, v, false);
              }}
            />
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="recovery">Recovery code</Label>
              <Input
                id="recovery"
                autoFocus
                autoComplete="off"
                value={recovery}
                onChange={(e) => setRecovery(e.target.value)}
              />
            </div>
          )}
          <FormError error={error} />
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={busy || (recovery === null ? code.length !== 6 : recovery.trim() === '')}
          >
            {busy && <Loader2 className="animate-spin" />} Verify
          </Button>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <button
              type="button"
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
              onClick={() => {
                setStep({ kind: 'password' });
                setError(null);
              }}
            >
              <ArrowLeft className="size-4" /> Back
            </button>
            <button
              type="button"
              className="font-medium text-primary hover:underline"
              onClick={() => {
                setRecovery(recovery === null ? '' : null);
                setError(null);
              }}
            >
              {recovery === null ? 'Use a recovery code' : 'Use the app code'}
            </button>
          </div>
          <div className="space-y-1.5 rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-1.5">
              <PendingPill label="SMS code: waiting for backend" />
              <OpChip op={OPS.postAuthMfaSmsSend} />
            </div>
            <p>No phone app at hand? SMS codes come once this endpoint is built.</p>
          </div>
        </form>
      </AuthLayout>
    );

  return (
    <AuthLayout title="Sign in" subtitle="Vendor accounts of FarmX: administrators and their team.">
      {/* @part Sign-in form */}
      <form onSubmit={submitPassword} className="space-y-4">
        {endedReason !== null && (
          <p className="rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
            {endedReason}
          </p>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="identifier">Email or mobile</Label>
          <Input
            id="identifier"
            autoFocus
            required
            autoComplete="username"
            placeholder="you@company.com"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/forgot-password" className="text-xs font-medium text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <FormError error={error} />
        <Button type="submit" size="lg" className="w-full" disabled={busy || identifier.trim().length < 3 || password === ''}>
          {busy ? <Loader2 className="animate-spin" /> : <LogIn />} Sign in
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          New supplier?{' '}
          <Link to="/apply" className="font-medium text-primary hover:underline">
            Apply to sell on FarmX
          </Link>
        </p>
        {demoAccounts.length > 0 && (
          <div className="rounded-xl border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">
              Demo accounts (sample data) · password <span className="font-mono">{demoAccounts[0]?.password}</span>
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {demoAccounts.map((a) => (
                <button
                  key={a.role}
                  type="button"
                  aria-label={`Use the ${ROLE_LABEL[a.role]} demo account`}
                  className="min-w-0 rounded-lg border bg-surface px-2.5 py-1.5 text-left transition hover:border-primary/50 hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  onClick={() => {
                    setIdentifier(a.identifier);
                    setPassword(a.password);
                  }}
                >
                  <span className="block truncate font-medium text-foreground">{ROLE_LABEL[a.role]}</span>
                  <span className="block truncate font-mono text-[11px]">{a.identifier}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </form>
    </AuthLayout>
  );
}
