import { CheckCheck, Phone, ShieldCheck, ShoppingCart, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction } from '@/api/vendor';
import { ActionButton } from '@/components/data/ActionButton';
import { Countdown } from '@/components/data/Countdown';
import { Pill } from '@/components/data/Pill';
import { Timeline } from '@/components/data/Timeline';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';

import type { LeadDetail } from '../types';
import { STATUS } from './labels';

export interface RepOption {
  repId: string;
  name: string;
}

/** Farm band, enquiry, score, consent and timeline of one lead; acknowledge and assign (API #185, #186, #187). */
export function LeadCard({ lead, reps, onDone }: { lead: LeadDetail; reps: readonly RepOption[]; onDone: () => void }) {
  const max = Math.max(1, ...lead.scoreParts.map((p) => p.points));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold">{lead.leadNo}</span>
            <Pill tone={STATUS[lead.status].tone}>{STATUS[lead.status].label}</Pill>
            {lead.slaDueAt !== null && (
              <span className="text-xs">
                SLA <Countdown to={lead.slaDueAt} />
              </span>
            )}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {lead.farmBand} · {lead.territory} · {lead.product} {lead.pack}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {lead.slaDueAt !== null && <Acknowledge leadId={lead.leadId} onDone={onDone} />}
          <Button asChild size="sm" variant="outline">
            <Link to={`/leads/${encodeURIComponent(lead.leadId)}/call`}>
              <Phone /> Call
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to={`/leads/${encodeURIComponent(lead.leadId)}/order`}>
              <ShoppingCart /> Assisted order
            </Link>
          </Button>
        </div>
      </div>

      <blockquote className="rounded-xl border-l-4 border-primary bg-surface-muted/60 px-4 py-3 text-sm">{lead.enquiry}</blockquote>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Score {lead.score}</h3>
          <ul className="space-y-1.5">
            {lead.scoreParts.map((p) => (
              <li key={p.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 text-sm">
                <span className="truncate">{p.label}</span>
                <span className="num text-xs font-semibold">+{p.points}</span>
                <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${String((p.points / max) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <h3 className="pt-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Consent</h3>
          <p className="flex flex-wrap gap-1.5">
            {(
              [
                ['calls', 'Calls'],
                ['recording', 'Call recording'],
                ['whatsapp', 'WhatsApp'],
              ] as const
            ).map(([k, label]) => (
              <span key={k} className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs', lead.consent[k] ? 'border-success/40 text-success' : 'text-muted-foreground line-through')}>
                <ShieldCheck className="size-3" /> {label}
              </span>
            ))}
          </p>
          <AssignRep lead={lead} reps={reps} onDone={onDone} />
        </div>
        <div className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Timeline</h3>
          <Timeline items={lead.timeline.map((t, i) => ({ key: `${t.at}-${String(i)}`, at: t.at, title: t.title, text: t.by === null ? undefined : `by ${t.by}` }))} />
          {lead.slot !== null && <p className="text-xs text-muted-foreground">Farmer booked a call for {formatDateTime(lead.slot)}.</p>}
        </div>
      </div>
    </div>
  );
}

function Acknowledge({ leadId, onDone }: { leadId: string; onDone: () => void }) {
  const ack = useVendorAction('postVendorLeadsByIdAcknowledge');
  return (
    <ActionButton
      action={ack}
      size="sm"
      onClick={() =>
        void ack
          .run({ params: { id: leadId }, body: {} })
          .then(() => {
            ack.reset();
            toast.success('Acknowledged: the SLA clock stopped');
            onDone();
          })
          .catch((e: unknown) => toast.error(errorMessage(e)))
      }
    >
      <CheckCheck /> Acknowledge
    </ActionButton>
  );
}

function AssignRep({ lead, reps, onDone }: { lead: LeadDetail; reps: readonly RepOption[]; onDone: () => void }) {
  const assign = useVendorAction('postVendorLeadsByIdAssign');
  const [repId, setRepId] = useState(lead.repId ?? '');
  return (
    <div className="flex flex-wrap items-end gap-2 pt-2">
      <label className="min-w-40 flex-1 space-y-1 text-xs font-medium">
        Rep
        <select value={repId} onChange={(e) => setRepId(e.target.value)} className="field-input">
          <option value="">Choose a rep</option>
          {reps.map((r) => (
            <option key={r.repId} value={r.repId}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <ActionButton
        action={assign}
        size="sm"
        variant="outline"
        disabled={repId === '' || repId === lead.repId}
        onClick={() =>
          void assign
            .run({ params: { id: lead.leadId }, body: { repId } })
            .then(() => {
              assign.reset();
              toast.success(lead.repId === null ? 'Rep assigned' : 'Rep changed');
              onDone();
            })
            .catch((e: unknown) => toast.error(errorMessage(e)))
        }
      >
        <UserCheck /> {lead.repId === null ? 'Assign' : 'Reassign'}
      </ActionButton>
    </div>
  );
}
