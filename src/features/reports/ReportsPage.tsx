import { CalendarPlus, Download, FileSpreadsheet, FileText, Loader2, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { isServed, useVendorAction, useVendorQuery } from '@/api/vendor';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { type Column } from '@/components/data/DataTable';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { formatDateTime, humanize } from '@/lib/format';

import { ScheduleSheet } from './parts/ScheduleSheet';
import type { ExportJob, ReportDef, ReportFormat, Schedule } from './types';

const SCREEN = 'V-12b';

interface Started {
  jobId: string;
  name: string;
  format: ReportFormat;
}

function ExportButtons({ report, onStart }: { report: ReportDef; onStart: (job: Started) => void }) {
  const start = useVendorAction<ExportJob>('postVendorReportsByReportKeyExport');
  const run = (format: ReportFormat) =>
    void start
      .run({ params: { reportKey: report.reportKey }, body: { format } })
      .then((j) => {
        start.reset();
        onStart({ jobId: j.jobId, name: report.name, format });
      })
      .catch((e: unknown) => toast.error(errorMessage(e)));
  return (
    <span className="inline-flex gap-1.5">
      {report.formats.includes('XLSX') && (
        <ActionButton action={start} size="sm" variant="outline" onClick={() => run('XLSX')}>
          <FileSpreadsheet /> XLSX
        </ActionButton>
      )}
      {report.formats.includes('PDF') && (
        <ActionButton action={start} size="sm" variant="outline" onClick={() => run('PDF')}>
          <FileText /> PDF
        </ActionButton>
      )}
    </span>
  );
}

/** One background export: asks every 3 s until the file is ready (API #103). */
function JobRow({ job }: { job: Started }) {
  const state = useVendorQuery<ExportJob>('getVendorReportsExportsByJobId', { params: { jobId: job.jobId } });
  const status = state.data?.status;
  const { refetch } = state;
  useEffect(() => {
    if (status !== 'QUEUED' && status !== 'RUNNING') return;
    const t = setInterval(() => void refetch(), 3000);
    return () => clearInterval(t);
  }, [status, refetch]);
  const d = state.data;
  return (
    <li className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
      <span className="font-medium">{job.name}</span>
      <Pill>{job.format}</Pill>
      <span className="ml-auto">
        {d === undefined || d.status === 'QUEUED' || d.status === 'RUNNING' ? (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Preparing
          </span>
        ) : d.status === 'FAILED' || d.downloadUrl === null ? (
          <span className="text-danger">{d.error ?? 'Failed'}</span>
        ) : (
          <a href={d.downloadUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
            <Download className="size-4" /> Download{d.expiresAt !== null && <span className="text-xs font-normal text-muted-foreground">until {formatDateTime(d.expiresAt)}</span>}
          </a>
        )}
      </span>
    </li>
  );
}

function DeleteSchedule({ s, onDone }: { s: Schedule; onDone: () => void }) {
  const remove = useVendorAction('deleteVendorReportsSchedulesById');
  const [asking, setAsking] = useState(false);
  return (
    <>
      <ActionButton action={remove} size="icon-sm" variant="ghost" aria-label={`Delete schedule of ${s.reportName}`} onClick={() => setAsking(true)}>
        <Trash2 />
      </ActionButton>
      {asking && (
        <ConfirmDialog
          title="Delete this schedule?"
          text={`${s.reportName} will no longer be emailed.`}
          confirmLabel="Delete"
          tone="danger"
          busy={remove.busy}
          onCancel={() => {
            remove.reset();
            setAsking(false);
          }}
          onConfirm={() =>
            void remove
              .run({ params: { id: s.scheduleId } })
              .then(() => {
                remove.reset();
                setAsking(false);
                onDone();
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        />
      )}
    </>
  );
}

/** @screen V-12b Reports centre (Design Book p13): report list, background exports, emailed schedules. */
export function ReportsPage() {
  const reports = useVendorQuery<ReportDef[]>('getVendorReports');
  const schedules = useVendorQuery<Schedule[]>('getVendorReportsSchedules');
  const [jobs, setJobs] = useState<Started[]>([]);
  const [editing, setEditing] = useState<Schedule | 'new' | null>(null);

  const reportColumns: Column<ReportDef>[] = [
    {
      key: 'name',
      label: 'Report',
      minWidth: 220,
      cell: (r) => (
        <span>
          <span className="font-medium">{r.name}</span>
          <span className="block text-xs text-muted-foreground">{r.description}</span>
        </span>
      ),
    },
    { key: 'freq', label: 'Frequency', cell: (r) => humanize(r.frequency) },
    { key: 'last', label: 'Last run', cell: (r) => (r.lastRunAt === null ? '—' : formatDateTime(r.lastRunAt)) },
    { key: 'export', label: 'Export', align: 'right', cell: (r) => <ExportButtons report={r} onStart={(j) => setJobs((js) => [j, ...js])} /> },
  ];
  const scheduleColumns: Column<Schedule>[] = [
    { key: 'report', label: 'Report', cell: (s) => <span className="font-medium">{s.reportName}</span> },
    { key: 'freq', label: 'Frequency', cell: (s) => `${humanize(s.frequency)} · ${s.format}` },
    {
      key: 'to',
      label: 'Recipients',
      minWidth: 220,
      cell: (s) => (
        <span className="flex flex-wrap gap-1">
          {s.recipients.map((r) => (
            <Pill key={r} tone={s.bounced.includes(r) ? 'danger' : 'muted'}>
              {r}
              {s.bounced.includes(r) && ' · bounced'}
            </Pill>
          ))}
        </span>
      ),
    },
    { key: 'next', label: 'Next email', cell: (s) => (s.nextRunAt === null ? '—' : formatDateTime(s.nextRunAt)) },
    {
      key: 'act',
      label: '',
      align: 'right',
      cell: (s) => (
        <span className="inline-flex gap-1">
          <Button size="icon-sm" variant="ghost" aria-label={`Change schedule of ${s.reportName}`} onClick={() => setEditing(s)}>
            <Pencil />
          </Button>
          <DeleteSchedule s={s} onDone={() => void schedules.refetch()} />
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Reports" description="Export any report in the background, or have it emailed on a schedule" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <ListPanel screen={SCREEN} title="Report list" label="Reports" source={reports} columns={reportColumns} rowKey={(r) => r.reportKey} empty={<EmptyState compact title="No reports yet" />} />

      <Section
        screen={SCREEN}
        title="Export"
        label="Your exports"
        hint="Files are made in the background; each link works for 24 hours"
        state={{ data: jobs, pending: !isServed('postVendorReportsByReportKeyExport'), error: null, refetch: () => undefined }}
      >
        {(list) =>
          list.length === 0 ? (
            <EmptyState compact title="No exports yet" text="Pick XLSX or PDF on a report above." />
          ) : (
            <ul className="-my-2 divide-y">
              {list.map((j) => (
                <JobRow key={j.jobId} job={j} />
              ))}
            </ul>
          )
        }
      </Section>

      <ListPanel
        screen={SCREEN}
        title="Schedules"
        source={schedules}
        columns={scheduleColumns}
        rowKey={(s) => s.scheduleId}
        toolbar={
          <Button size="sm" disabled={schedules.pending || reports.data === undefined} onClick={() => setEditing('new')}>
            <CalendarPlus /> New schedule
          </Button>
        }
        empty={<EmptyState compact title="Nothing scheduled" />}
      />
      {editing !== null && (
        <ScheduleSheet
          reports={reports.data ?? []}
          schedule={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void schedules.refetch();
          }}
        />
      )}
    </div>
  );
}
