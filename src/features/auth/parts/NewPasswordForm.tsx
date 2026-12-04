import { Loader2 } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

import { authError } from '../authError';
import { FormError } from './FormError';
import { PasswordInput } from './PasswordInput';
import { passwordOk } from '../password';
import { PasswordRules } from './PasswordRules';

/** New password twice (+ the current one when `current` is asked); the caller saves it. */
export function NewPasswordForm({
  currentLabel,
  submitLabel,
  onSubmit,
  before,
}: {
  /** Label of the current / temporary password field; none = not asked (reset by code). */
  currentLabel?: string;
  submitLabel: string;
  onSubmit: (input: { current: string; next: string }) => Promise<void>;
  before?: ReactNode;
}) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== again) return setError('The two new passwords are different');
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ current, next });
    } catch (err) {
      setError(authError(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4">
      {before}
      {currentLabel !== undefined && (
        <div className="space-y-1.5">
          <Label htmlFor="pw-current">{currentLabel}</Label>
          <PasswordInput
            id="pw-current"
            required
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="pw-new">New password</Label>
        <PasswordInput
          id="pw-new"
          required
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pw-again">New password again</Label>
        <PasswordInput
          id="pw-again"
          required
          autoComplete="new-password"
          value={again}
          onChange={(e) => setAgain(e.target.value)}
          aria-invalid={again !== '' && again !== next}
        />
      </div>
      <PasswordRules value={next} />
      <FormError error={error} />
      <Button type="submit" size="lg" className="w-full" disabled={busy || !passwordOk(next) || again === ''}>
        {busy && <Loader2 className="animate-spin" />} {submitLabel}
      </Button>
    </form>
  );
}
