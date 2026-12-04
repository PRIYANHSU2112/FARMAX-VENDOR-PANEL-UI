import { Lock, Send } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import type { MasterItem } from '@/api/master';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { ActionButton } from '@/components/data/ActionButton';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';

import type { CatalogueItem } from '../types';

/** Ask FarmX to change one field (API #53) with a reason code (API #20). */
export function CorrectionSheet({ item, field, onClose, onSent }: { item: CatalogueItem; field: string; onClose: () => void; onSent: () => void }) {
  const reasons = useVendorQuery<MasterItem[]>('getMasterReasonCodes', { query: { group: 'CATALOGUE_CORRECTION' } });
  const send = useVendorAction('postVendorCatalogueItemsByIdCorrections');
  const [fieldKey, setFieldKey] = useState(field);
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const current = item.fields.find((f) => f.key === fieldKey);
  const close = () => {
    send.reset();
    onClose();
  };

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && close()}
      title="Request a correction"
      description={`${item.name} · ${item.pack}`}
      footer={
        <ActionButton
          action={send}
          className="w-full"
          disabled={value.trim() === '' || reason === ''}
          onClick={() =>
            void send
              .run({ params: { id: item.itemId }, body: { fieldKey, requestedValue: value.trim(), reasonCode: reason } })
              .then(() => {
                send.reset();
                toast.success('Sent to the FarmX catalogue team');
                onSent();
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        >
          <Send /> Send correction
        </ActionButton>
      }
    >
      <div className="space-y-4">
        <FormField id="cor-field" label="Field" required>
          <select id="cor-field" value={fieldKey} onChange={(e) => setFieldKey(e.target.value)} className="field-input">
            {item.fields.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </FormField>
        <p className="rounded-xl bg-surface-muted px-3 py-2 text-sm">
          <span className="text-muted-foreground">Now: </span>
          {current?.value ?? '—'}
        </p>
        <FormField id="cor-value" label="Correct value" required>
          <Input id="cor-value" value={value} onChange={(e) => setValue(e.target.value)} />
        </FormField>
        <FormField id="cor-reason" label="Reason" required help={reasons.pending ? 'Reason list waits for GET /master/reason-codes (API #20)' : undefined}>
          <select id="cor-reason" value={reason} onChange={(e) => setReason(e.target.value)} disabled={reasons.data === undefined} className="field-input disabled:opacity-50">
            <option value="">Choose…</option>
            {reasons.data?.map((r) => (
              <option key={r.code} value={r.code}>
                {r.label}
              </option>
            ))}
          </select>
        </FormField>
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Evidence file</p>
          <div className="flex items-start gap-2 rounded-xl border border-dashed px-3 py-3 text-xs text-muted-foreground">
            <Lock className="mt-0.5 size-4 shrink-0" />
            {/* shortcut: evidence needs a private vendor purpose on POST /v1/upload (API #14); every vendor upload today gets a public link. */}
            Evidence upload waits for a private vendor upload (POST /files/presign, API #14): today every upload gets a public link.
          </div>
        </div>
      </div>
    </Sheet>
  );
}
