import { CheckCircle2, Fingerprint, PenLine } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction } from '@/api/vendor';
import { ActionButton } from '@/components/data/ActionButton';
import { Input } from '@/components/ui/input';
import { formatDateTime } from '@/lib/format';

import type { AgreementDetail, EsignStart } from '../types';

/** Risk-clause tick → Aadhaar e-sign start (API #39) → OTP to complete (API #40). */
export function EsignPanel({ agreement: a, onSigned }: { agreement: AgreementDetail; onSigned: () => void }) {
  const start = useVendorAction<EsignStart>('postVendorAgreementsByIdEsignInitiate');
  const complete = useVendorAction('postVendorAgreementsByIdEsignComplete');
  const [ack, setAck] = useState(false);
  const [txn, setTxn] = useState<EsignStart | null>(null);
  const [otp, setOtp] = useState('');
  const fail = (e: unknown) => toast.error(errorMessage(e));

  if (a.status !== 'PENDING_SIGNATURE')
    return (
      <div className="space-y-2 text-sm">
        <p className="flex items-center gap-2 font-medium text-success">
          <CheckCircle2 className="size-4" /> Signed {a.signedAt === null ? '' : formatDateTime(a.signedAt)}
        </p>
        {a.signatoryMasked !== null && <p className="text-muted-foreground">Aadhaar e-sign · {a.signatoryMasked}</p>}
        <p className="text-muted-foreground">
          {a.countersignedAt === null ? 'Waiting for the FarmX countersignature.' : `Countersigned by FarmX ${formatDateTime(a.countersignedAt)}`}
        </p>
      </div>
    );

  const risks = a.clauses.filter((c) => c.risk).length;
  return (
    <div className="space-y-4 text-sm">
      <label className="flex items-start gap-2.5">
        <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} disabled={txn !== null} className="mt-0.5 size-4 accent-[var(--primary)]" />
        <span className="text-muted-foreground">
          I have read the {risks === 1 ? 'highlighted risk clause' : `${String(risks)} highlighted risk clauses`} and accept them.
        </span>
      </label>
      {txn === null ? (
        <ActionButton
          action={start}
          className="w-full"
          disabled={!ack}
          onClick={() =>
            void start
              .run({ params: { id: a.agreementId }, body: { riskClausesAcknowledged: true } })
              .then((t) => {
                start.reset();
                setTxn(t);
              })
              .catch(fail)
          }
        >
          <Fingerprint /> Start Aadhaar e-sign
        </ActionButton>
      ) : (
        <div className="space-y-3">
          <p className="text-muted-foreground">Enter the OTP sent to {txn.sentTo}.</p>
          <Input aria-label="OTP" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
          <ActionButton
            action={complete}
            className="w-full"
            disabled={otp.length !== 6}
            onClick={() =>
              void complete
                .run({ params: { id: a.agreementId }, body: { txnId: txn.txnId, otp } })
                .then(() => {
                  complete.reset();
                  toast.success('Agreement signed');
                  onSigned();
                })
                .catch(fail)
            }
          >
            <PenLine /> Sign agreement
          </ActionButton>
        </div>
      )}
    </div>
  );
}
