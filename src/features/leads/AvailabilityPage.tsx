import { CalendarOff, Flag } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { DatePicker } from '@/components/common/DatePicker';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { type Column } from '@/components/data/DataTable';
import { isoDay } from '@/components/data/dateRange';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import type { StatTone } from '@/components/data/StatTiles';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { AvailabilitySheet } from '@/features/reps/parts/AvailabilitySheet';
import { RepWeekView, WeekNav } from '@/features/reps/parts/RepWeekView';
import { mondayOf } from '@/features/reps/parts/week';
import type { RepWeek } from '@/features/reps/types';
import { formatDateTime } from '@/lib/format';

import { DisputeSheet } from './parts/DisputeSheet';
import { LeadsTabs } from './parts/LeadsTabs';
import type { LeadDispute } from './types';

const SCREEN = 'V-29b';
const DISPUTE: Record<LeadDispute['status'], { label: string; tone: StatTone }> = {
  OPEN: { label: 'Open', tone: 'warning' },
  UNDER_REVIEW: { label: 'Under review', tone: 'info' },
  ACCEPTED: { label: 'Accepted', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'muted' },
};
const COLUMNS: Column<LeadDispute>[] = [
  { key: 'lead', label: 'Lead', cell: (r) => <span className="font-mono text-[13px] font-semibold">{r.leadNo}</span> },
  { key: 'reason', label: 'Reason', minWidth: 180, cell: (r) => r.reason },
  { key: 'status', label: 'Status', cell: (r) => <Pill tone={DISPUTE[r.status].tone}>{DISPUTE[r.status].label}</Pill> },
  { key: 'at', label: 'Raised', cell: (r) => formatDateTime(r.raisedAt) },
];

/** @screen V-29b Rep availability & disputes (Design Book p32): what farmers can book, leave with back-up reroute, lead disputes. */
export function AvailabilityPage() {
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const [editing, setEditing] = useState<string | null>(null);
  const [leaveRep, setLeaveRep] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [disputing, setDisputing] = useState(false);
  const week = useVendorQuery<RepWeek>('getVendorRepsAvailability', { query: { weekStart } });
  const leave = useVendorAction('postVendorRepsByIdLeave');
  const disputes = useVendorList<LeadDispute>('getVendorLeadsDisputes');
  const reps = week.data?.reps ?? [];
  const editRep = reps.find((r) => r.repId === editing);
  const backup = reps.find((r) => r.repId === leaveRep)?.backupRep ?? null;
  const today = isoDay(new Date());

  return (
    <div className="space-y-5">
      <PageHeader title="Availability & disputes" description="When farmers can book your reps, who covers leave, and leads you dispute" />
      <LeadsTabs active="availability" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="What farmers can book" label="Week" hint="Open slots, call types and each rep's daily cap" state={week} actions={<WeekNav weekStart={weekStart} onChange={setWeekStart} />}>
        {(w) => <RepWeekView week={w} weekStart={weekStart} onEdit={setEditing} />}
      </Section>

      <div className="grid gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Section screen={SCREEN} title="Leave" label="Block dates" state={week}>
          {() => (
            <div className="space-y-4">
              <FormField id="lv-rep" label="Rep" required>
                <select id="lv-rep" value={leaveRep} onChange={(e) => setLeaveRep(e.target.value)} className="field-input">
                  <option value="">Choose a rep</option>
                  {reps.map((r) => (
                    <option key={r.repId} value={r.repId}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField id="lv-from" label="From" required>
                  <DatePicker value={from} onChange={setFrom} min={today} label="Leave from" />
                </FormField>
                <FormField id="lv-to" label="To" required error={to !== '' && to < from ? 'Ends before it starts' : undefined}>
                  <DatePicker value={to} onChange={setTo} min={from === '' ? today : from} label="Leave to" />
                </FormField>
              </div>
              {leaveRep !== '' && <p className="text-xs text-muted-foreground">{backup === null ? 'No back-up rep is mapped: leads go to the vendor admin.' : `Leads reroute to ${backup}.`}</p>}
              <ActionButton
                action={leave}
                className="w-full"
                disabled={leaveRep === '' || from === '' || to === '' || to < from}
                onClick={() =>
                  void leave
                    .run({ params: { id: leaveRep }, body: { from, to } })
                    .then(() => {
                      leave.reset();
                      toast.success('Leave blocked; leads reroute');
                      setFrom('');
                      setTo('');
                      void week.refetch();
                    })
                    .catch((e: unknown) => toast.error(errorMessage(e)))
                }
              >
                <CalendarOff /> Block these dates
              </ActionButton>
            </div>
          )}
        </Section>

        <ListPanel
          screen={SCREEN}
          title="Disputes"
          label="Lead disputes"
          source={disputes}
          columns={COLUMNS}
          rowKey={(r) => r.disputeId}
          toolbar={
            <Button size="sm" variant="outline" onClick={() => setDisputing(true)}>
              <Flag /> Raise dispute
            </Button>
          }
          empty={<EmptyState compact title="No disputes" />}
        />
      </div>

      {editRep !== undefined && (
        <AvailabilitySheet
          rep={editRep}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void week.refetch();
          }}
        />
      )}
      {disputing && (
        <DisputeSheet
          onClose={() => setDisputing(false)}
          onSent={() => {
            setDisputing(false);
            void disputes.refetch();
          }}
        />
      )}
    </div>
  );
}
