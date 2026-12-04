import { Send } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import type { MasterItem } from '@/api/master';
import { useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { ActionButton } from '@/components/data/ActionButton';
import { Sheet } from '@/components/ui/sheet';

import type { LeadRow } from '../types';

/** Raise a lead dispute to the FarmX Sales Lead Desk (API #198); reasons from the reason codes (API #20). */
// shortcut: the lead picker lists the 100 newest leads; add search when vendors dispute older ones.
export function DisputeSheet({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const leads = useVendorList<LeadRow>('getVendorLeads', {}, 100);
  const reasons = useVendorQuery<MasterItem[]>('getMasterReasonCodes', { query: { group: 'LEAD_DISPUTE' } });
  const raise = useVendorAction('postVendorLeadsByIdDispute');
  const [leadId, setLeadId] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && !raise.busy && onClose()}
      title="Raise a dispute"
      description="The FarmX Sales Lead Desk reviews it and answers here"
      footer={
        <ActionButton
          action={raise}
          className="w-full"
          disabled={leadId === '' || reason === '' || note.trim() === ''}
          onClick={() =>
            void raise
              .run({ params: { id: leadId }, body: { reasonCode: reason, note: note.trim() } })
              .then(() => {
                raise.reset();
                toast.success('Dispute raised');
                onSent();
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        >
          <Send /> Raise dispute
        </ActionButton>
      }
    >
      <div className="space-y-4">
        <FormField id="dp-lead" label="Lead" required help={leads.pending ? 'Leads wait for GET /vendor/leads (API #184)' : undefined}>
          <select id="dp-lead" value={leadId} onChange={(e) => setLeadId(e.target.value)} disabled={leads.pending || leads.isLoading} className="field-input disabled:opacity-50">
            <option value="">Choose a lead</option>
            {leads.rows.map((l) => (
              <option key={l.leadId} value={l.leadId}>
                {l.leadNo} · {l.product} · {l.farmBand}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="dp-reason" label="Reason" required help={reasons.pending ? 'Reasons wait for GET /master/reason-codes (API #20)' : undefined}>
          <select id="dp-reason" value={reason} onChange={(e) => setReason(e.target.value)} disabled={reasons.data === undefined} className="field-input disabled:opacity-50">
            <option value="">Choose a reason</option>
            {(reasons.data ?? []).map((r) => (
              <option key={r.code} value={r.code}>
                {r.label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="dp-note" label="What happened" required counter={`${String(note.length)}/500`}>
          <textarea id="dp-note" value={note} maxLength={500} rows={4} onChange={(e) => setNote(e.target.value)} className="field-input min-h-24" />
        </FormField>
      </div>
    </Sheet>
  );
}
