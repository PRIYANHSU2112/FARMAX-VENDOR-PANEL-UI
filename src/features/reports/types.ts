import type { IsoDateTime } from '@/api/types';

/* UI data needs of V-12b (Design Book p13). No schema is documented: confirm with the backend. */

export type ReportFormat = 'XLSX' | 'PDF';
export type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';

/** GET /vendor/reports (API #101). */
export interface ReportDef {
  reportKey: string;
  name: string;
  description: string;
  frequency: string;
  lastRunAt: IsoDateTime | null;
  formats: ReportFormat[];
}

/** POST /vendor/reports/{reportKey}/export (API #102), GET /vendor/reports/exports/{jobId} (API #103). */
export interface ExportJob {
  jobId: string;
  status: 'QUEUED' | 'RUNNING' | 'READY' | 'FAILED';
  /** Valid for 24 hours. */
  downloadUrl: string | null;
  expiresAt: IsoDateTime | null;
  error: string | null;
}

/** GET /vendor/reports/schedules (API #104). */
export interface Schedule {
  scheduleId: string;
  reportKey: string;
  reportName: string;
  frequency: Frequency;
  format: ReportFormat;
  /** Portal users or the company's own email domain only. */
  recipients: string[];
  /** Recipients whose last email bounced. */
  bounced: string[];
  nextRunAt: IsoDateTime | null;
}
