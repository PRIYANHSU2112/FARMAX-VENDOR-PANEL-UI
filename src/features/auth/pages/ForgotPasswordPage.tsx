import { CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { api } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { authError } from '../authError';
import { AuthLayout } from '../parts/AuthLayout';
import { CodeInput } from '../parts/CodeInput';
import { FormError } from '../parts/FormError';
import { NewPasswordForm } from '../parts/NewPasswordForm';

/** @screen C-02 Forgot / reset password: a code to the account's email or mobile, then a new password. */
export function ForgotPasswordPage() {
  const [step, setStep] = useState<'ask' | 'reset' | 'done'>('ask');
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.op('postAuthPasswordForgot', { body: { identifier: identifier.trim() } });
      setStep('reset');
    } catch (err) {
      setError(authError(err));
    } finally {
      setBusy(false);
    }
  };

  if (step === 'done')
    return (
      <AuthLayout title="Password changed" subtitle="Sign in with your new password.">
        <div className="flex items-center gap-3 rounded-xl border border-success/30 bg-success/10 p-4 text-sm">
          <CheckCircle2 className="size-5 shrink-0 text-success" /> Your password was reset.
        </div>
        <Button asChild size="lg" className="mt-5 w-full">
          <Link to="/sign-in">Sign in</Link>
        </Button>
      </AuthLayout>
    );

  if (step === 'reset')
    return (
      <AuthLayout
        title="Set a new password"
        subtitle={
          <span className="flex items-start gap-2">
            <MailCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            If an account exists for {identifier.trim()}, a 6-digit code is on its way.
          </span>
        }
      >
        {/* @part Reset password */}
        <NewPasswordForm
          submitLabel="Reset password"
          before={<CodeInput label="6-digit code" autoFocus value={code} onChange={setCode} />}
          onSubmit={async ({ next }) => {
            await api.op('postAuthPasswordReset', {
              body: { identifier: identifier.trim(), code, newPassword: next },
            });
            setStep('done');
          }}
        />
        <button
          type="button"
          onClick={() => setStep('ask')}
          className="mt-4 w-full text-center text-xs text-muted-foreground hover:text-primary"
        >
          No code? Send it again
        </button>
      </AuthLayout>
    );

  return (
    <AuthLayout title="Forgot password" subtitle="We send a code to the email or mobile of your account.">
      {/* @part Forgot password */}
      <form onSubmit={(e) => void ask(e)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="identifier">Email or mobile</Label>
          <Input
            id="identifier"
            autoFocus
            required
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
        </div>
        <FormError error={error} />
        <Button type="submit" size="lg" className="w-full" disabled={busy || identifier.trim().length < 3}>
          {busy && <Loader2 className="animate-spin" />} Send code
        </Button>
        <p className="text-center text-sm">
          <Link to="/sign-in" className="text-muted-foreground hover:text-primary">
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
