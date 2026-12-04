import { Copy, KeyRound, Loader2, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';

import { api } from '@/api/client';
import type { SessionTokens } from '@/api/session';
import { OpChip, PendingPill } from '@/components/data/PendingApi';
import { Segmented } from '@/components/data/Segmented';
import { Button } from '@/components/ui/button';
import { OPS } from '@/api/ops';

import { authError } from '../authError';
import { CodeInput } from './CodeInput';
import { FormError } from './FormError';

/**
 * Authenticator setup with the enrolment-only token: QR → first code → recovery codes (shown once).
 * The confirm answer carries the first session tokens; `onDone` gets them after the codes are saved.
 */
export function MfaEnrol({
  token,
  onDone,
}: {
  token: string;
  onDone: (tokens: SessionTokens | null) => void;
}) {
  const [method, setMethod] = useState<'app' | 'sms'>('app');
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [result, setResult] = useState<{ codes: string[]; tokens: SessionTokens | null } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api
      .op<{ secret: string; otpauthUrl: string }>('postAuthMfaSetup', { token })
      .then((r) => setSetup(r.data))
      .catch((e: unknown) => setError(authError(e)));
  }, [token]);

  const confirm = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.aux<{ recoveryCodes: string[]; tokens?: SessionTokens }>(
        'postMeMfaTotpConfirm',
        { body: { code }, token },
      );
      setResult({ codes: data.recoveryCodes, tokens: data.tokens ?? null });
    } catch (err) {
      setError(authError(err));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  if (result !== null)
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-success/30 bg-success/10 p-3 text-sm">
          <KeyRound className="mt-0.5 size-4 shrink-0 text-success" />
          <p>
            Two-factor sign-in is on. Save these recovery codes now: each works once, and they are not
            shown again.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 rounded-xl border bg-surface-muted/50 p-3 font-mono text-sm">
          {result.codes.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void navigator.clipboard
                .writeText(result.codes.join('\n'))
                .then(() => toast.success('Copied'))
                .catch(() => toast.error('Copy failed, write them down'))
            }
          >
            <Copy /> Copy
          </Button>
          <Button type="button" className="flex-1" onClick={() => onDone(result.tokens)}>
            I saved them, continue
          </Button>
        </div>
      </div>
    );

  return (
    <div className="space-y-4">
      {/* @part V-02b · SMS fallback */}
      <Segmented
        label="Second step"
        value={method}
        onChange={setMethod}
        options={[
          { value: 'app', label: 'Authenticator app' },
          { value: 'sms', label: 'SMS code' },
        ]}
      />
      {method === 'sms' ? (
        <div className="space-y-2 rounded-xl border border-dashed p-4 text-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            <PendingPill />
            <OpChip op={OPS.postAuthMfaSmsSend} />
          </div>
          <p className="text-muted-foreground">
            SMS codes to the registered mobile need this endpoint, which the backend has not built.
            Use an authenticator app for now.
          </p>
        </div>
      ) : (
        <form onSubmit={(e) => void confirm(e)} className="space-y-4">
          {setup === null && error === null && (
            <div className="grid h-52 place-items-center">
              <Loader2 className="animate-spin text-primary" />
            </div>
          )}
          {setup !== null && (
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <div className="shrink-0 rounded-2xl bg-white p-3">
                {/* @part V-02b · Authenticator QR */}
                <QRCodeSVG value={setup.otpauthUrl} size={152} />
              </div>
              <div className="min-w-0 space-y-2 text-sm">
                <p className="flex items-center gap-2 font-medium">
                  <Smartphone className="size-4 text-primary" /> Scan with your authenticator app
                </p>
                <p className="text-muted-foreground">
                  Google Authenticator, Microsoft Authenticator or similar. Cannot scan? Type this key:
                </p>
                <p className="rounded-lg bg-surface-muted px-2 py-1.5 font-mono text-xs break-all">
                  {setup.secret}
                </p>
              </div>
            </div>
          )}
          {setup !== null && (
            <CodeInput label="6-digit code from the app" value={code} onChange={setCode} invalid={error !== null} />
          )}
          <FormError error={error} />
          <Button type="submit" size="lg" className="w-full" disabled={busy || setup === null || code.length !== 6}>
            {busy && <Loader2 className="animate-spin" />} Verify and continue
          </Button>
        </form>
      )}
    </div>
  );
}
