import { OctagonAlert, Upload } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { FilePickButton } from '@/components/data/FilePickButton';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { FilterSelect } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import type { StatTone } from '@/components/data/StatTiles';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { DOC_ACCEPT, fileForm } from '@/lib/files';
import { formatDate, formatDateTime } from '@/lib/format';

import type { Licence, LicenceBand, RegistryCheck } from './types';

const SCREEN = 'V-13b';

const BAND: Record<LicenceBand, { label: string; tone: StatTone }> = {
  EXPIRED: { label: 'Expired', tone: 'danger' },
  D30: { label: 'Within 30 days', tone: 'danger' },
  D60: { label: 'Within 60 days', tone: 'warning' },
  D90: { label: 'Within 90 days', tone: 'info' },
  OK: { label: 'More than 90 days', tone: 'success' },
};
const BOARD: LicenceBand[] = ['EXPIRED', 'D30', 'D60', 'D90'];

function RenewButton({ l, onDone }: { l: Licence; onDone: () => void }) {
  const renew = useVendorAction('postVendorLicencesByIdRenew');
  if (l.renewal === 'SUBMITTED') return <Pill tone="info">Renewal with FarmX</Pill>;
  return (
    <FilePickButton
      action={renew}
      size="sm"
      variant={l.band === 'OK' ? 'outline' : 'primary'}
      accept={DOC_ACCEPT}
      onFile={(file) =>
        void renew
          .run({ params: { id: l.licenceId }, body: fileForm(file) })
          .then(() => {
            renew.reset();
            toast.success('Renewal sent for checking');
            onDone();
          })
          .catch((e: unknown) => toast.error(errorMessage(e)))
      }
    >
      <Upload /> {l.renewal === 'REJECTED' ? 'Upload again' : 'Upload renewal'}
    </FilePickButton>
  );
}

const CHECKS: Column<RegistryCheck>[] = [
  { key: 'check', label: 'Check', cell: (c) => <span className="font-medium">{c.check}</span> },
  { key: 'source', label: 'Source', cell: (c) => c.source },
  { key: 'result', label: 'Result', cell: (c) => <Pill tone={c.result === 'PASS' ? 'success' : c.result === 'FAIL' ? 'danger' : 'muted'}>{c.result === 'PASS' ? 'Passed' : c.result === 'FAIL' ? 'Failed' : 'Waiting'}</Pill> },
  { key: 'at', label: 'Checked', cell: (c) => formatDateTime(c.checkedAt) },
];

/** @screen V-13b Licence centre (Design Book p17): 90/60/30 timeline, dependents, renewals, registry checks. */
export function LicencesPage() {
  const licences = useVendorQuery<Licence[]>('getVendorLicences');
  const checks = useVendorQuery<RegistryCheck[]>('getVendorLicencesRegistryChecks');
  const [band, setBand] = useState<LicenceBand | ''>('');
  const [type, setType] = useState('');
  const expired = licences.data?.filter((l) => l.band === 'EXPIRED') ?? [];
  const types = [...new Set((licences.data ?? []).map((l) => l.type))];

  const columns: Column<Licence>[] = [
    {
      key: 'doc',
      label: 'Licence / certification',
      cell: (l) => (
        <span>
          <span className="font-medium">{l.label}</span>
          <span className="block font-mono text-xs text-muted-foreground">{l.number}</span>
        </span>
      ),
    },
    { key: 'exp', label: 'Expires', cell: (l) => formatDate(l.expiresOn) },
    { key: 'band', label: 'Band', cell: (l) => <Pill tone={BAND[l.band].tone}>{BAND[l.band].label}</Pill> },
    { key: 'dep', label: 'Depends on it', cell: (l) => <span className="text-xs">{`${String(l.dependentListings)} listings · ${String(l.dependentAds)} ads`}</span> },
    { key: 'susp', label: 'Status', cell: (l) => (l.suspended ? <Pill tone="danger">Suspended</Pill> : <Pill tone="success">Selling</Pill>) },
    { key: 'renew', label: '', align: 'right', cell: (l) => <RenewButton l={l} onDone={() => void licences.refetch()} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Licences" description="Renew before the date: an expired licence suspends the listings and ads that depend on it" />
      <PendingBanner screen={screenOf(SCREEN)} />
      {expired.length > 0 && (
        <div className="panel flex items-start gap-3 border-danger/40 px-4 py-3">
          <OctagonAlert className="mt-0.5 size-5 shrink-0 text-danger" />
          <p className="text-sm">
            <span className="font-semibold">{expired.map((l) => l.label).join(', ')} expired.</span> The listings and ads that depend on {expired.length === 1 ? 'it' : 'them'} are suspended until
            the renewal is accepted.
          </p>
        </div>
      )}

      <Section screen={SCREEN} title="Expiry timeline" label="Coming up" hint="90 / 60 / 30 days before expiry" state={licences}>
        {(list) => (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {BOARD.map((b) => {
              const inBand = list.filter((l) => l.band === b).sort((x, y) => x.daysLeft - y.daysLeft);
              return (
                <div key={b} className={cn('rounded-xl border p-3', b === 'EXPIRED' && inBand.length > 0 && 'border-danger/40 bg-danger/5')}>
                  <p className="mb-2 flex items-center justify-between text-xs font-semibold">
                    <Pill tone={BAND[b].tone}>{BAND[b].label}</Pill>
                    <span className="num text-muted-foreground">{inBand.length}</span>
                  </p>
                  {inBand.length === 0 ? (
                    <p className="text-xs text-muted-foreground">None</p>
                  ) : (
                    <ul className="space-y-1.5 text-sm">
                      {inBand.map((l) => (
                        <li key={l.licenceId} className="flex justify-between gap-2">
                          <span className="truncate">{l.label}</span>
                          <span className="num shrink-0 text-xs text-muted-foreground">{l.daysLeft < 0 ? `${String(-l.daysLeft)} d ago` : `${String(l.daysLeft)} d`}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <ListPanel
        screen={SCREEN}
        title="Documents with dependents"
        label="Licences and certifications"
        source={licences}
        columns={columns}
        rowKey={(l) => l.licenceId}
        rows={(rows) => rows.filter((l) => (band === '' || l.band === band) && (type === '' || l.type === type))}
        toolbar={
          <>
            <FilterSelect
              label="Band"
              value={band}
              onChange={setBand}
              disabled={licences.pending}
              options={[{ value: '', label: 'All bands' }, ...(Object.keys(BAND) as LicenceBand[]).map((b) => ({ value: b, label: BAND[b].label }))]}
            />
            <FilterSelect label="Type" value={type} onChange={setType} disabled={licences.pending} options={[{ value: '', label: 'All types' }, ...types.map((t) => ({ value: t, label: t }))]} />
          </>
        }
        empty={<EmptyState compact title="No licences match" />}
      />

      <ListPanel screen={SCREEN} title="Registry checks" hint="Monthly GST, MCA and drug-licence checks" source={checks} columns={CHECKS} rowKey={(c) => c.checkId} empty={<EmptyState compact title="No checks yet" />} />
    </div>
  );
}
