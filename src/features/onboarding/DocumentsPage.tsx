import { ArrowLeft, BadgeCheck, FileText, Send, Upload } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import type { MasterItem } from '@/api/master';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { DatePicker } from '@/components/common/DatePicker';
import { FullPageState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { FilePickButton } from '@/components/data/FilePickButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { isoDay } from '@/components/data/dateRange';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { DOC_ACCEPT, fileForm } from '@/lib/files';
import { formatDate } from '@/lib/format';

import { DocumentRow } from './parts/DocumentRow';
import { PublicLayout } from './PublicLayout';
import type { ApplicationView, Certification } from './types';

const SCREEN = 'V-01b';

/**
 * @screen V-01b Uploads (Design Book p4): document checklist with read-back and cross-check,
 * certifications with validity, badge preview, submit with consent.
 */
export function DocumentsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = params.get('draft');
  const app = useVendorQuery<ApplicationView>('getVendorApplicationsById', { params: { id: id ?? '-' } }, id !== null);
  const types = useVendorQuery<MasterItem[]>('getMasterDocumentTypes');
  const certify = useVendorAction<Certification>('postVendorApplicationsByIdCertifications');
  const submit = useVendorAction<{ applicationNo: string }>('postVendorApplicationsByIdSubmit');
  const [certType, setCertType] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [consent, setConsent] = useState(false);

  if (id === null)
    return (
      <PublicLayout>
        <FullPageState
          icon={FileText}
          title="Start with the application"
          text="Documents belong to an application: fill in the company details first."
          action={
            <Button asChild>
              <Link to="/apply">Start an application</Link>
            </Button>
          }
        />
      </PublicLayout>
    );

  const docs = app.data?.documents ?? [];
  const certs = app.data?.certifications ?? [];
  const docTypes = (types.data ?? []).filter((t) => t.kind !== 'CERTIFICATION');
  const certTypes = (types.data ?? []).filter((t) => t.kind === 'CERTIFICATION');
  // A partial document (pages missing) still has to be uploaded again.
  const missing = docTypes.filter((t) => t.mandatory === true && !docs.some((d) => d.type === t.code && d.problem === null));
  const ready = types.data !== undefined && app.data !== undefined && missing.length === 0;
  const fail = (e: unknown) => toast.error(errorMessage(e));

  return (
    <PublicLayout>
      <div className="space-y-6">
        <div className="space-y-1">
          <Link to={`/apply?draft=${encodeURIComponent(id)}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="size-4" /> Back to the application
          </Link>
          <h1 className="font-display text-3xl font-bold tracking-tight">Documents and certifications</h1>
          <p className="text-sm text-muted-foreground">
            {app.data === undefined ? 'Upload each document once; we read it and check it against the registries.' : `Application ${app.data.applicationNo} · ${app.data.companyName}`}
          </p>
        </div>
        <PendingBanner screen={screenOf(SCREEN)} />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-5">
            <Section screen={SCREEN} title="Mandatory document checklist" label="Company documents" hint="CIN, GSTIN and PAN are read from the files and cross-checked" state={types}>
              {() => (
                <ul className="-my-4 divide-y">
                  {docTypes.map((t) => (
                    <DocumentRow key={t.code} appId={id} type={t} doc={docs.find((d) => d.type === t.code)} onChange={() => void app.refetch()} />
                  ))}
                </ul>
              )}
            </Section>

            <Section screen={SCREEN} title="Certifications with validity date" label="Certifications" hint="Organic, ISO, FSSAI and similar: shown on the storefront once verified" state={types}>
              {() => (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-end">
                    <label className="space-y-1.5 text-sm font-medium">
                      Certification
                      <select value={certType} onChange={(e) => setCertType(e.target.value)} className="field-input font-normal">
                        <option value="">Choose…</option>
                        {certTypes.map((t) => (
                          <option key={t.code} value={t.code}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="space-y-1.5 text-sm font-medium">
                      <span>Valid until</span>
                      <DatePicker value={validUntil} onChange={setValidUntil} min={isoDay(new Date())} label="Valid until" />
                    </div>
                    <FilePickButton
                      action={certify}
                      accept={DOC_ACCEPT}
                      disabled={certType === '' || validUntil === ''}
                      onFile={(file) =>
                        void certify
                          .run({ params: { id }, body: fileForm(file, { type: certType, validUntil }) })
                          .then(() => {
                            certify.reset();
                            setCertType('');
                            setValidUntil('');
                            void app.refetch();
                          })
                          .catch(fail)
                      }
                    >
                      <Upload /> Add file
                    </FilePickButton>
                  </div>
                  {certs.length > 0 && (
                    <ul className="divide-y rounded-xl border">
                      {certs.map((c) => (
                        <li key={c.certId} className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-sm">
                          <span className="font-medium">{c.label}</span>
                          <span className="truncate text-muted-foreground">{c.fileName}</span>
                          <span className="ml-auto text-xs text-muted-foreground">valid until {formatDate(c.validUntil)}</span>
                          <Pill tone={c.verified ? 'success' : 'warning'}>{c.verified ? 'Verified' : 'Checking'}</Pill>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </Section>
          </div>

          <aside className="space-y-5">
            <Section screen={SCREEN} title="Storefront badge preview" label="Badges buyers will see" state={app}>
              {(a) =>
                a.certifications.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Add a certification to earn a badge.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {a.certifications.map((c) => (
                      <span
                        key={c.certId}
                        title={c.verified ? undefined : 'Shown once verified'}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold',
                          c.verified ? 'border-success/30 bg-success/10 text-success' : 'border-dashed text-muted-foreground opacity-60 grayscale',
                        )}
                      >
                        <BadgeCheck className="size-4" /> {c.label}
                      </span>
                    ))}
                  </div>
                )
              }
            </Section>

            <Section screen={SCREEN} title="Submit with consent" label="Send for review" state={app}>
              {() => (
                <div className="space-y-4 text-sm">
                  {missing.length > 0 && (
                    <p className="rounded-xl bg-warning/10 px-3 py-2 text-warning">Still needed: {missing.map((t) => t.label).join(', ')}</p>
                  )}
                  <label className="flex items-start gap-2.5">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" />
                    <span className="text-muted-foreground">
                      The documents are true copies, and FarmX may verify them with the MCA, GST and licensing registries.
                    </span>
                  </label>
                  <ActionButton
                    action={submit}
                    className="w-full"
                    disabled={!ready || !consent}
                    onClick={() =>
                      void submit
                        .run({ params: { id }, body: { consent: true } })
                        .then((r) => {
                          submit.reset();
                          void navigate(`/apply/status?no=${encodeURIComponent(r.applicationNo)}`);
                        })
                        .catch(fail)
                    }
                  >
                    <Send /> Submit application
                  </ActionButton>
                </div>
              )}
            </Section>
          </aside>
        </div>
      </div>
    </PublicLayout>
  );
}
