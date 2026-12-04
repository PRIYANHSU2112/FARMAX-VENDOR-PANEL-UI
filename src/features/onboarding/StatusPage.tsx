import { CheckCircle2, RotateCcw, Search, Upload } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { DataTable, type Column } from '@/components/data/DataTable';
import { FilePickButton } from '@/components/data/FilePickButton';
import { Panel } from '@/components/data/Panel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import type { StatTone } from '@/components/data/StatTiles';
import { StepTracker } from '@/components/data/StepTracker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { screenOf } from '@/config/lookup';
import { DOC_ACCEPT, fileForm } from '@/lib/files';
import { formatDateTime } from '@/lib/format';
import { isEmail } from '@/lib/validate';

import { PublicLayout } from './PublicLayout';
import type { ApplicationTrack } from './types';

const SCREEN = 'V-02a';

const STATUS: Record<ApplicationTrack['status'], { label: string; tone: StatTone }> = {
  IN_REVIEW: { label: 'In review', tone: 'info' },
  PAUSED: { label: 'Waiting on you', tone: 'warning' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  APPROVED: { label: 'Approved', tone: 'success' },
};

type Check = ApplicationTrack['registryChecks'][number];
const RESULT: Record<Check['result'], StatTone> = { PASS: 'success', FAIL: 'danger', PENDING: 'muted' };

const CHECKS: Column<Check>[] = [
  { key: 'check', label: 'Check', cell: (r) => <span className="font-medium">{r.check}</span> },
  { key: 'source', label: 'Source', cell: (r) => r.source },
  { key: 'result', label: 'Result', cell: (r) => <Pill tone={RESULT[r.result]}>{r.result === 'PENDING' ? 'Waiting' : r.result === 'PASS' ? 'Passed' : 'Failed'}</Pill> },
  { key: 'at', label: 'Checked', cell: (r) => (r.checkedAt === null ? '—' : formatDateTime(r.checkedAt)) },
];

/** Re-upload of a document the reviewer sent back (API #33). */
function ReturnedDocument({ appId, doc, onDone }: { appId: string; doc: ApplicationTrack['returned'][number]; onDone: () => void }) {
  const reupload = useVendorAction('postVendorApplicationsByIdDocumentsByDocIdReupload');
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{doc.document}</p>
        <p className="text-sm text-warning">{doc.reason}</p>
      </div>
      <FilePickButton
        action={reupload}
        size="sm"
        accept={DOC_ACCEPT}
        onFile={(file) =>
          void reupload
            .run({ params: { id: appId, docId: doc.docId }, body: fileForm(file) })
            .then(() => {
              reupload.reset();
              toast.success('Sent back to the reviewer');
              onDone();
            })
            .catch((e: unknown) => toast.error(errorMessage(e)))
        }
      >
        <Upload /> Upload again
      </FilePickButton>
    </li>
  );
}

/**
 * @screen V-02a Application status (Design Book p5). The lookup asks for the contact email as well as
 * the number, so application numbers cannot be walked through.
 */
export function StatusPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [no, setNo] = useState(params.get('no') ?? '');
  const [email, setEmail] = useState('');
  const [lookup, setLookup] = useState<{ applicationNo: string; email: string } | null>(null);
  const track = useVendorQuery<ApplicationTrack>('getVendorApplicationsTrack', { query: lookup ?? {} }, lookup !== null);
  const reapply = useVendorAction<{ applicationId: string }>('postVendorApplicationsByIdReapply');
  const t = track.data;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLookup({ applicationNo: no.trim().toUpperCase(), email: email.trim().toLowerCase() });
  };

  return (
    <PublicLayout>
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold tracking-tight">Track your application</h1>
          <p className="text-sm text-muted-foreground">Five stages: received, documents, registry checks, agreement, approved.</p>
        </div>
        <PendingBanner screen={screenOf(SCREEN)} />

        <Panel>
          <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <FormField id="appno" label="Application number" required>
              <Input id="appno" value={no} onChange={(e) => setNo(e.target.value)} className="font-mono uppercase" autoComplete="off" />
            </FormField>
            <FormField id="appemail" label="Contact email" required>
              <Input id="appemail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </FormField>
            <ActionButton action={{ pending: track.pending, busy: track.isFetching, op: track.op }} type="submit" disabled={no.trim().length < 4 || !isEmail(email)}>
              <Search /> Track
            </ActionButton>
          </form>
        </Panel>

        {(track.pending || lookup !== null) && (
          <>
            <Section
              screen={SCREEN}
              title="5-stage tracker"
              label={t === undefined ? 'Progress' : `Application ${t.applicationNo}`}
              actions={t === undefined ? undefined : <Pill tone={STATUS[t.status].tone}>{STATUS[t.status].label}</Pill>}
              state={track}
            >
              {(d) => (
                <div className="space-y-4">
                  <StepTracker steps={d.stages} />
                  {d.status === 'APPROVED' && (
                    <p className="flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2 text-sm text-success">
                      <CheckCircle2 className="size-4" /> Approved: the sign-in details are on their way to the contact email.
                      <Link to="/sign-in" className="ml-auto font-medium underline">
                        Sign in
                      </Link>
                    </p>
                  )}
                </div>
              )}
            </Section>

            <div className="grid gap-5 lg:grid-cols-2">
              <Section screen={SCREEN} title="Registry checks" hint="MCA, GST portal, CDSCO / State licensing" state={track} bodyClassName="px-0 py-0 sm:px-0">
                {(d) => <DataTable columns={CHECKS} rows={d.registryChecks} rowKey={(r) => r.check} empty={<EmptyState compact title="No checks run yet" />} />}
              </Section>

              <Section screen={SCREEN} title="Returned document card" label="Documents sent back" state={track}>
                {(d) =>
                  d.returned.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nothing sent back.</p>
                  ) : (
                    <ul className="-my-3 divide-y">
                      {d.returned.map((r) => (
                        <ReturnedDocument key={r.docId} appId={d.applicationId} doc={r} onDone={() => void track.refetch()} />
                      ))}
                    </ul>
                  )
                }
              </Section>
            </div>

            <Section screen={SCREEN} title="Apply again" state={track}>
              {(d) =>
                d.status !== 'REJECTED' ? (
                  <p className="text-sm text-muted-foreground">Open only when an application is rejected.</p>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-sm text-muted-foreground">Start a new application with your earlier answers filled in.</p>
                    <ActionButton
                      action={reapply}
                      onClick={() =>
                        void reapply
                          .run({ params: { id: d.applicationId } })
                          .then((r) => {
                            reapply.reset();
                            void navigate(`/apply?draft=${encodeURIComponent(r.applicationId)}`);
                          })
                          .catch((e: unknown) => toast.error(errorMessage(e)))
                      }
                    >
                      <RotateCcw /> Apply again
                    </ActionButton>
                  </div>
                )
              }
            </Section>
          </>
        )}
        {!track.pending && lookup === null && (
          <p className="text-center text-sm text-muted-foreground">
            No application yet?{' '}
            <Button asChild variant="link" className="h-auto p-0">
              <Link to="/apply">Apply to supply FarmX</Link>
            </Button>
          </p>
        )}
      </div>
    </PublicLayout>
  );
}
