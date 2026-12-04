import { Save } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { ActionButton } from '@/components/data/ActionButton';
import { Sheet } from '@/components/ui/sheet';
import { isEmail } from '@/lib/validate';

import type { Frequency, ReportDef, ReportFormat, Schedule } from '../types';

/** New schedule (API #105) or a change to one (API #106). */
export function ScheduleSheet({ reports, schedule, onClose, onSaved }: { reports: readonly ReportDef[]; schedule: Schedule | null; onClose: () => void; onSaved: () => void }) {
  const create = useVendorAction('postVendorReportsSchedules');
  const update = useVendorAction('patchVendorReportsSchedulesById');
  const action = schedule === null ? create : update;
  const [reportKey, setReportKey] = useState(schedule?.reportKey ?? reports[0]?.reportKey ?? '');
  const [frequency, setFrequency] = useState<Frequency>(schedule?.frequency ?? 'WEEKLY');
  const [format, setFormat] = useState<ReportFormat>(schedule?.format ?? 'XLSX');
  const [text, setText] = useState(schedule?.recipients.join('\n') ?? '');
  const recipients = [...new Set(text.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean))];
  const bad = recipients.filter((r) => !isEmail(r));
  const ok = reportKey !== '' && recipients.length > 0 && bad.length === 0;
  const close = () => {
    action.reset();
    onClose();
  };
  const body = { reportKey, frequency, format, recipients };

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && close()}
      title={schedule === null ? 'New schedule' : 'Change schedule'}
      description="The report is emailed on time; recipients must be portal users or your company domain."
      footer={
        <ActionButton
          action={action}
          className="w-full"
          disabled={!ok}
          onClick={() =>
            void (schedule === null ? create.run({ body }) : update.run({ params: { id: schedule.scheduleId }, body }))
              .then(() => {
                action.reset();
                toast.success('Schedule saved');
                onSaved();
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        >
          <Save /> Save schedule
        </ActionButton>
      }
    >
      <div className="space-y-4">
        <FormField id="sch-report" label="Report" required>
          <select id="sch-report" value={reportKey} onChange={(e) => setReportKey(e.target.value)} className="field-input">
            {reports.map((r) => (
              <option key={r.reportKey} value={r.reportKey}>
                {r.name}
              </option>
            ))}
          </select>
        </FormField>
        <div className="form-grid">
          <FormField id="sch-freq" label="Frequency" required>
            <select id="sch-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)} className="field-input">
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </select>
          </FormField>
          <FormField id="sch-format" label="Format" required>
            <select id="sch-format" value={format} onChange={(e) => setFormat(e.target.value as ReportFormat)} className="field-input">
              <option value="XLSX">XLSX</option>
              <option value="PDF">PDF</option>
            </select>
          </FormField>
        </div>
        <FormField
          id="sch-to"
          label="Recipients"
          required
          help="One email per line"
          error={bad.length > 0 ? `Not an email: ${bad.join(', ')}` : undefined}
          counter={`${String(recipients.length)} people`}
        >
          <textarea id="sch-to" rows={5} value={text} onChange={(e) => setText(e.target.value)} className="field-input h-auto py-2.5 font-mono text-sm" />
        </FormField>
      </div>
    </Sheet>
  );
}
