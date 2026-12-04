import { useState } from 'react';

import { useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { PendingBanner } from '@/components/data/PendingApi';
import { FilterSelect } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { screenOf } from '@/config/lookup';

import { AvailabilitySheet } from './parts/AvailabilitySheet';
import { RepWeekView, WeekNav } from './parts/RepWeekView';
import { mondayOf } from './parts/week';
import type { RepWeek } from './types';

const SCREEN = 'V-14b';

/** @screen V-14b Rep availability (Design Book p18): weekly calendar per rep and the availability editor. */
export function RepsPage() {
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const [rep, setRep] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const week = useVendorQuery<RepWeek>('getVendorRepsAvailability', { query: { weekStart } });
  const editRep = week.data?.reps.find((r) => r.repId === editing);

  return (
    <div className="space-y-5">
      <PageHeader title="Rep availability" description="When your field reps take sales calls and farm visits" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section
        screen={SCREEN}
        title="Weekly calendar per rep"
        label="Week"
        hint="Farmers can book the first three working days"
        state={week}
        actions={
          <>
            <FilterSelect label="Rep" value={rep} onChange={setRep} disabled={week.pending} options={[{ value: '', label: 'All reps' }, ...(week.data?.reps ?? []).map((r) => ({ value: r.repId, label: r.name }))]} />
            <WeekNav weekStart={weekStart} onChange={setWeekStart} />
          </>
        }
      >
        {(w) => <RepWeekView week={rep === '' ? w : { reps: w.reps.filter((r) => r.repId === rep) }} weekStart={weekStart} onEdit={setEditing} />}
      </Section>

      <Section screen={SCREEN} title="Availability editor" label="Change availability" state={week}>
        {(w) =>
          w.reps.length === 0 ? (
            <EmptyState compact title="No reps yet" text="Invite a Field Executive on Team & roles first." />
          ) : (
            <p className="text-sm text-muted-foreground">Pick Availability next to a rep above to change their windows, call types, pin codes and daily cap.</p>
          )
        }
      </Section>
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
    </div>
  );
}
