import { ArrowLeft, ArrowRight, BadgeIndianRupee, Check, FileUp, Mail, Save } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import type { MasterItem } from '@/api/master';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { ActionButton } from '@/components/data/ActionButton';
import { Panel } from '@/components/data/Panel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Section } from '@/components/data/Section';
import { StepTracker } from '@/components/data/StepTracker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { isAadhaar, isEmail, isGstin, isMobile, maskAadhaar } from '@/lib/validate';

import { PublicLayout } from './PublicLayout';
import type { ApplicationDraft, ApplicationView } from './types';

const SCREEN = 'V-01a';
const STEPS = ['Company', 'Contact', 'Categories', 'Aadhaar', 'Documents'] as const;

const EMPTY: ApplicationDraft = {
  companyName: '',
  registeredAddress: '',
  companyEmail: '',
  gstin: '',
  contactName: '',
  contactEmail: '',
  mobile: '',
  categories: [],
};

const draftOf = (v: ApplicationDraft): ApplicationDraft => ({
  companyName: v.companyName,
  registeredAddress: v.registeredAddress,
  companyEmail: v.companyEmail,
  gstin: v.gstin,
  contactName: v.contactName,
  contactEmail: v.contactEmail,
  mobile: v.mobile,
  categories: v.categories,
});

/** What blocks "Next" on each step (the server checks again). */
function problems(step: number, d: ApplicationDraft): string[] {
  if (step === 0)
    return [
      ...(d.companyName.trim().length < 2 ? ['Company name'] : []),
      ...(d.registeredAddress.trim().length < 10 ? ['Registered address'] : []),
      ...(!isEmail(d.companyEmail) ? ['Company email'] : []),
      ...(!isGstin(d.gstin) ? ['A valid GSTIN'] : []),
    ];
  if (step === 1)
    return [
      ...(d.contactName.trim().length < 2 ? ['Contact name'] : []),
      ...(!isEmail(d.contactEmail) ? ['Contact email'] : []),
      ...(!isMobile(d.mobile) ? ['Mobile number'] : []),
    ];
  if (step === 2) return d.categories.length === 0 ? ['At least one category'] : [];
  return [];
}

/**
 * @screen V-01a Application (Design Book p4): company → contact → categories → Aadhaar → documents.
 * Nothing is kept in the browser: the draft lives on the server (API #21 / #22).
 */
export function ApplyPage() {
  const [params] = useSearchParams();
  const draftId = params.get('draft');
  const [step, setStep] = useState(0);
  const [d, setD] = useState<ApplicationDraft>(EMPTY);
  const [app, setApp] = useState<ApplicationView | null>(null);
  const [aadhaar, setAadhaar] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const set = <K extends keyof ApplicationDraft>(k: K, v: ApplicationDraft[K]) => setD((s) => ({ ...s, [k]: v }));

  const resume = useVendorQuery<ApplicationView>('getVendorApplicationsById', { params: { id: draftId ?? '-' } }, draftId !== null);
  const categories = useVendorQuery<MasterItem[]>('getMasterProductCategories');
  const gstinOk = isGstin(d.gstin);
  const duplicate = useVendorQuery<{ exists: boolean }>('getVendorApplicationsCheckGstin', { query: { gstin: d.gstin.trim().toUpperCase() } }, gstinOk);
  const create = useVendorAction<ApplicationView>('postVendorApplications');
  const patch = useVendorAction<ApplicationView>('patchVendorApplicationsById');
  const resumeLink = useVendorAction('postVendorApplicationsByIdResumeLink');
  const sendOtp = useVendorAction('postVendorApplicationsByIdAadhaarOtp');
  const verifyOtp = useVendorAction<ApplicationView>('postVendorApplicationsByIdAadhaarVerify');

  // A resumed draft fills the form once; later refetches never overwrite what is being typed.
  const [seeded, setSeeded] = useState(false);
  if (resume.data !== undefined && !seeded) {
    setSeeded(true);
    setD(draftOf(resume.data));
  }

  const current = app ?? resume.data ?? null;
  const id = current?.applicationId ?? null;
  const blockers = [...problems(step, d), ...(step === 0 && duplicate.data?.exists === true ? ['A GSTIN not yet registered'] : [])];

  const save = async () => {
    try {
      const saved = id === null ? await create.run({ body: d }) : await patch.run({ params: { id }, body: d });
      create.reset();
      patch.reset();
      setApp(saved);
      toast.success(`Draft saved · ${saved.applicationNo}`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <PublicLayout>
      <div className="space-y-6">
        <div className="space-y-1">
          <p className="text-sm font-medium text-primary">Become a FarmX supplier</p>
          <h1 className="font-display text-3xl font-bold tracking-tight">Apply in five steps</h1>
          <p className="text-sm text-muted-foreground">
            {current === null ? 'About 10 minutes. Have your GSTIN, company documents and the signatory’s Aadhaar ready.' : `Application ${current.applicationNo}`}
          </p>
        </div>
        <PendingBanner screen={screenOf(SCREEN)} />

        <Panel>
          {/* @part 5-step stepper and draft */}
          <StepTracker steps={STEPS.map((label, i) => ({ label, state: i < step ? 'done' : i === step ? 'current' : 'todo' }))} />
        </Panel>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-4">
            {/* @part Company and contact form */}
            {step === 0 && (
              <Panel title="Company" hint="As on the GST certificate">
                <div className="form-grid">
                  <FormField id="company" label="Company name" required wide>
                    <Input id="company" value={d.companyName} onChange={(e) => set('companyName', e.target.value)} autoComplete="organization" />
                  </FormField>
                  <FormField id="address" label="Registered address" required wide>
                    <textarea id="address" rows={3} value={d.registeredAddress} onChange={(e) => set('registeredAddress', e.target.value)} className="field-input h-auto py-2.5" />
                  </FormField>
                  <FormField id="cemail" label="Company email" required error={d.companyEmail !== '' && !isEmail(d.companyEmail) ? 'Check the email address' : undefined}>
                    <Input id="cemail" type="email" value={d.companyEmail} onChange={(e) => set('companyEmail', e.target.value)} />
                  </FormField>
                  <FormField
                    id="gstin"
                    label="GSTIN"
                    required
                    help="15 characters, e.g. 36AABCG1234K1Z5"
                    error={d.gstin.length >= 15 && !gstinOk ? 'This GSTIN is not valid (check character)' : undefined}
                  >
                    <Input id="gstin" value={d.gstin} maxLength={15} onChange={(e) => set('gstin', e.target.value.toUpperCase())} className="font-mono uppercase" />
                  </FormField>
                </div>
                {gstinOk && (
                  <div className="mt-4 rounded-xl border border-dashed px-3 py-2 text-xs text-muted-foreground">
                    {duplicate.pending ? (
                      'Duplicate check: waits for GET /vendor-applications/check-gstin (API #25).'
                    ) : duplicate.data?.exists === true ? (
                      <span className="text-warning">
                        This GSTIN is already registered. <Link to="/sign-in" className="font-medium text-primary underline">Sign in instead</Link>
                      </span>
                    ) : duplicate.data?.exists === false ? (
                      <span className="text-success">Not registered yet: you can apply.</span>
                    ) : (
                      'Checking the GSTIN…'
                    )}
                  </div>
                )}
              </Panel>
            )}

            {step === 1 && (
              <Panel title="Contact person" hint="We write to this person about the application">
                <div className="form-grid">
                  <FormField id="cname" label="Full name" required>
                    <Input id="cname" value={d.contactName} onChange={(e) => set('contactName', e.target.value)} autoComplete="name" />
                  </FormField>
                  <FormField id="pemail" label="Email" required>
                    <Input id="pemail" type="email" value={d.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} autoComplete="email" />
                  </FormField>
                  <FormField id="mobile" label="Mobile" required help="10 digits">
                    <Input id="mobile" inputMode="tel" value={d.mobile} onChange={(e) => set('mobile', e.target.value)} autoComplete="tel" />
                  </FormField>
                </div>
              </Panel>
            )}

            {step === 2 && (
              <Section screen={SCREEN} title="Product category chips" label="What will you supply?" state={categories}>
                {(list) => (
                  <div className="flex flex-wrap gap-2">
                    {list.map((c) => {
                      const on = d.categories.includes(c.code);
                      return (
                        <button
                          key={c.code}
                          type="button"
                          aria-pressed={on}
                          onClick={() => set('categories', on ? d.categories.filter((x) => x !== c.code) : [...d.categories, c.code])}
                          className={cn('inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-colors', on ? 'border-primary bg-primary-soft font-medium text-primary' : 'hover:bg-surface-muted')}
                        >
                          {on && <Check className="size-4" />} {c.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </Section>
            )}

            {/* @part Aadhaar OTP */}
            {step === 3 && (
              <Panel title="Authorised signatory" hint="Aadhaar is verified by OTP, stored masked and reused for e-signing agreements">
                <div className="form-grid">
                  <FormField
                    id="aadhaar"
                    label="Aadhaar number"
                    required
                    help={aadhaar.length === 12 && isAadhaar(aadhaar) ? `Stored as ${maskAadhaar(aadhaar)}` : '12 digits'}
                    error={aadhaar.length === 12 && !isAadhaar(aadhaar) ? 'This Aadhaar number is not valid' : undefined}
                  >
                    <Input id="aadhaar" inputMode="numeric" autoComplete="off" type="password" maxLength={12} value={aadhaar} onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, ''))} />
                  </FormField>
                  {otpSent && (
                    <FormField id="otp" label="OTP" required help="Sent to the mobile linked to this Aadhaar">
                      <Input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
                    </FormField>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <ActionButton
                    action={sendOtp}
                    variant="outline"
                    disabled={id === null || !isAadhaar(aadhaar)}
                    onClick={() =>
                      void sendOtp
                        .run({ params: { id: id ?? '' }, body: { aadhaar } })
                        .then(() => {
                          sendOtp.reset();
                          setOtpSent(true);
                        })
                        .catch((e: unknown) => toast.error(errorMessage(e)))
                    }
                  >
                    Send OTP
                  </ActionButton>
                  {otpSent && (
                    <ActionButton
                      action={verifyOtp}
                      disabled={otp.length !== 6}
                      onClick={() =>
                        void verifyOtp
                          .run({ params: { id: id ?? '' }, body: { otp } })
                          .then((v) => {
                            verifyOtp.reset();
                            setApp(v);
                            setAadhaar('');
                            toast.success('Aadhaar verified');
                          })
                          .catch((e: unknown) => toast.error(errorMessage(e)))
                      }
                    >
                      Verify
                    </ActionButton>
                  )}
                </div>
                {id === null && <p className="mt-3 text-xs text-muted-foreground">Save the draft first: the OTP belongs to an application.</p>}
                {current?.aadhaarVerified === true && <p className="mt-3 text-sm text-success">Verified · {current.aadhaarMasked}</p>}
              </Panel>
            )}

            {step === 4 && (
              <Panel title="Documents and certifications" hint="CIN, GST certificate, PAN, TAN, drug licence where required">
                <p className="text-sm text-muted-foreground">Upload the company documents on the next page; we read and cross-check them for you.</p>
                {id === null ? (
                  <>
                    <Button className="mt-4" disabled>
                      <FileUp /> Continue to documents
                    </Button>
                    <p className="mt-2 text-xs text-muted-foreground">Save the draft first.</p>
                  </>
                ) : (
                  <Button asChild className="mt-4">
                    <Link to={`/apply/documents?draft=${encodeURIComponent(id)}`}>
                      <FileUp /> Continue to documents
                    </Link>
                  </Button>
                )}
              </Panel>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button variant="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
                <ArrowLeft /> Back
              </Button>
              <div className="flex flex-wrap gap-2">
                <ActionButton action={id === null ? create : patch} variant="outline" onClick={() => void save()}>
                  <Save /> Save draft
                </ActionButton>
                {step < STEPS.length - 1 && (
                  <Button disabled={blockers.length > 0} onClick={() => setStep((s) => s + 1)} title={blockers.length > 0 ? `Missing: ${blockers.join(', ')}` : undefined}>
                    Next <ArrowRight />
                  </Button>
                )}
              </div>
            </div>
            {blockers.length > 0 && step < 3 && <p className="text-right text-xs text-muted-foreground">Still needed: {blockers.join(', ')}</p>}
          </div>

          <aside className="space-y-4">
            <Panel>
              {/* @part "FarmX creates and prices every item" notice */}
              <div className="flex gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <BadgeIndianRupee className="size-5" aria-hidden />
                </span>
                <div className="text-sm">
                  <p className="font-semibold">FarmX creates and prices every item</p>
                  <p className="mt-1 text-muted-foreground">You supply the product facts and documents; listing and selling price are set by FarmX.</p>
                </div>
              </div>
            </Panel>
            <Panel title="Continue later">
              <p className="text-sm text-muted-foreground">We email a link that opens this draft again.</p>
              <ActionButton
                action={resumeLink}
                variant="outline"
                className="mt-3 w-full"
                disabled={id === null}
                onClick={() =>
                  void resumeLink
                    .run({ params: { id: id ?? '' } })
                    .then(() => {
                      resumeLink.reset();
                      toast.success('Link sent');
                    })
                    .catch((e: unknown) => toast.error(errorMessage(e)))
                }
              >
                <Mail /> Email me a resume link
              </ActionButton>
            </Panel>
          </aside>
        </div>
      </div>
    </PublicLayout>
  );
}
