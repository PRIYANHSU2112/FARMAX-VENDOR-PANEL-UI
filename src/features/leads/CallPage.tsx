import { ArrowLeft, CheckCircle2, Circle, PhoneCall, Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { ActionButton } from '@/components/data/ActionButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';

import { DISPOSITION } from './parts/labels';
import type { CallState, Disposition, LeadDetail } from './types';

const SCREEN = 'V-28a';
const CALL: Record<CallState['state'], string> = { DIALING: 'Dialling', RINGING: 'Ringing', CONNECTED: 'Connected', ENDED: 'Ended', FAILED: 'Did not connect' };
const live = (c: CallState | null) => c !== null && (c.state === 'DIALING' || c.state === 'RINGING' || c.state === 'CONNECTED');
const clock = (ms: number) => `${String(Math.floor(ms / 60_000))}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, '0')}`;

/** @screen V-28a On the bridge: call & disposition (Design Book p31): masked call, timer, escalation ladder, one of seven dispositions. */
export function CallPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const lead = useVendorQuery<LeadDetail>('getVendorLeadsById', { params: { id } });
  const start = useVendorAction<CallState>('postVendorLeadsByIdCalls');
  const log = useVendorAction('postVendorLeadsByIdDisposition');
  const [call, setCall] = useState<CallState | null>(null);
  const [disposition, setDisposition] = useState<Disposition | null>(null);
  const [notes, setNotes] = useState('');
  const now = useNow(1000);
  const current = lead.data?.call ?? call;
  // A ref, not state: the blocker must see the close before the next render.
  const closed = useRef(false);
  const open = current !== null && !current.dispositionLogged;
  const blocker = useBlocker(({ currentLocation, nextLocation }) => open && !closed.current && currentLocation.pathname !== nextLocation.pathname);
  const { refetch } = lead;

  // Call state arrives through the telephony webhook (API #190); read the lead again while the call runs.
  useEffect(() => {
    if (!live(current)) return;
    const t = setInterval(() => void refetch(), 3000);
    return () => clearInterval(t);
  }, [current, refetch]);

  const startedAt = current === null || current.startedAt === null ? null : new Date(current.startedAt).getTime();
  const endedAt = current === null || current.endedAt === null ? now : new Date(current.endedAt).getTime();

  return (
    <div className="space-y-5">
      <PageHeader
        title="On the bridge"
        description="The farmer's number stays hidden; the platform connects you"
        actions={
          <Button asChild variant="ghost">
            <Link to={`/leads?lead=${encodeURIComponent(id)}`}>
              <ArrowLeft /> Lead card
            </Link>
          </Button>
        }
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Section screen={SCREEN} title="Masked call panel" label={lead.data === undefined ? 'Call' : `Call · ${lead.data.leadNo}`} state={lead}>
          {(l) => (
            <div className="space-y-5">
              <p className="text-sm text-muted-foreground">
                {l.farmBand} · {l.product} {l.pack} · {l.territory}
              </p>
              <div className="flex flex-col items-center gap-3 rounded-2xl border bg-surface-muted/40 py-8">
                <span className={cn('grid size-16 place-items-center rounded-full', live(current) ? 'animate-pulse bg-success/20 text-success' : 'bg-surface text-muted-foreground')}>
                  <PhoneCall className="size-7" />
                </span>
                <p className="num font-display text-3xl font-bold">{startedAt === null ? '0:00' : clock(Math.max(0, endedAt - startedAt))}</p>
                {current !== null && <Pill tone={current.state === 'FAILED' ? 'danger' : live(current) ? 'success' : 'muted'}>{CALL[current.state]}</Pill>}
                <ActionButton
                  action={start}
                  disabled={live(current) || !l.consent.calls}
                  onClick={() =>
                    void start
                      .run({ params: { id: l.leadId }, body: {} })
                      .then((c) => {
                        start.reset();
                        setCall(c);
                        closed.current = false;
                        void refetch();
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <PhoneCall /> {current === null ? 'Start bridged call' : 'Call again'}
                </ActionButton>
                {!l.consent.calls && <p className="text-xs text-danger">The farmer has not agreed to calls.</p>}
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Escalation ladder</h3>
                <ol className="space-y-1.5">
                  {l.escalation.map((e) => (
                    <li key={e.level} className="flex items-center gap-2 text-sm">
                      {e.done ? <CheckCircle2 className="size-4 text-warning" /> : <Circle className="size-4 text-muted-foreground" />}
                      <span className={e.done ? 'font-medium' : 'text-muted-foreground'}>{e.level}</span>
                      <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(e.at)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </Section>

        <Section screen={SCREEN} title="Notes and seven dispositions" label="Close the call" hint="A call cannot close without a disposition" state={lead}>
          {(l) => (
            <div className="space-y-4">
              <fieldset className="space-y-1.5">
                <legend className="mb-1 text-sm font-medium">Disposition</legend>
                {(Object.keys(DISPOSITION) as Disposition[]).map((k) => (
                  <label key={k} className={cn('flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm', disposition === k && 'border-primary bg-primary-soft/50')}>
                    <input type="radio" name="disposition" checked={disposition === k} onChange={() => setDisposition(k)} className="accent-[var(--primary)]" />
                    {DISPOSITION[k]}
                  </label>
                ))}
              </fieldset>
              <FormField id="call-notes" label="Notes" counter={`${String(notes.length)}/500`}>
                <textarea id="call-notes" value={notes} maxLength={500} rows={4} onChange={(e) => setNotes(e.target.value)} className="field-input min-h-24" />
              </FormField>
              <ActionButton
                action={log}
                className="w-full"
                disabled={disposition === null || current === null || live(current)}
                onClick={() =>
                  void log
                    .run({ params: { id: l.leadId }, body: { callId: current?.callId, disposition, notes: notes.trim() } })
                    .then(() => {
                      log.reset();
                      closed.current = true;
                      toast.success('Call closed');
                      void navigate(`/leads?lead=${encodeURIComponent(l.leadId)}`);
                    })
                    .catch((e: unknown) => toast.error(errorMessage(e)))
                }
              >
                <Save /> Save and close the call
              </ActionButton>
              {current !== null && live(current) && <p className="text-xs text-muted-foreground">Log the disposition once the call ends.</p>}
            </div>
          )}
        </Section>
      </div>

      {blocker.state === 'blocked' && (
        <ConfirmDialog
          title="Leave without a disposition?"
          text="This call stays open until a disposition is logged."
          confirmLabel="Leave"
          tone="danger"
          onCancel={() => blocker.reset()}
          onConfirm={() => blocker.proceed()}
        />
      )}
    </div>
  );
}
