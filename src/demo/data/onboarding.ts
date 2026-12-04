import type { AgreementCard, AgreementDetail, EsignStart } from '@/features/agreements/types';
import type { ApplicationTrack, ApplicationView, Certification, UploadedDocument } from '@/features/onboarding/types';

import { at, day, find, newId, nowIso, pdfFile, refuse, type Handlers } from '../kit';
import { COMPANY } from '../world';
import { RATES } from './money';

// ── Applications (V-01a/b, V-02a): public, no sign-in ──

type Application = ApplicationView & { submittedAt: string | null };
const APPLICATIONS: Application[] = [];

const SAMPLE_NO = 'APP-26-0412';
const sampleTrack = (): ApplicationTrack => ({
  applicationId: 'APL-0412',
  applicationNo: SAMPLE_NO,
  status: 'PAUSED',
  stages: [
    { label: 'Application received', state: 'done', at: at(-9, 11), note: null },
    { label: 'Documents checked', state: 'paused', at: at(-6, 15), note: 'One document came back: see below.' },
    { label: 'Registry checks', state: 'todo', at: null, note: null },
    { label: 'Agreement and e-sign', state: 'todo', at: null, note: null },
    { label: 'Go live', state: 'todo', at: null, note: null },
  ],
  registryChecks: [
    { check: 'GSTIN active', source: 'GSTN', result: 'PASS', checkedAt: at(-8, 10) },
    { check: 'PAN linked to GSTIN', source: 'Income Tax', result: 'PASS', checkedAt: at(-8, 10) },
    { check: 'Drug licence on the state register', source: 'Telangana DCA', result: 'PENDING', checkedAt: null },
  ],
  returned: [{ docId: 'DOC-CHQ-1', document: 'Cancelled cheque', reason: 'The name on the cheque does not match the bank account holder.' }],
});
let sampleReturned = sampleTrack().returned;

const trackOf = (a: Application): ApplicationTrack => {
  const docsBad = a.documents.filter((d) => d.problem !== null);
  return {
    applicationId: a.applicationId,
    applicationNo: a.applicationNo,
    status: 'IN_REVIEW',
    stages: [
      { label: 'Application received', state: 'done', at: a.submittedAt, note: null },
      { label: 'Documents checked', state: docsBad.length > 0 ? 'paused' : 'current', at: null, note: docsBad.length > 0 ? 'A document needs another upload.' : 'FarmX checks documents within 2 working days.' },
      { label: 'Registry checks', state: 'todo', at: null, note: null },
      { label: 'Agreement and e-sign', state: 'todo', at: null, note: null },
      { label: 'Go live', state: 'todo', at: null, note: null },
    ],
    registryChecks: [
      { check: 'GSTIN active', source: 'GSTN', result: 'PENDING', checkedAt: null },
      { check: 'PAN linked to GSTIN', source: 'Income Tax', result: 'PENDING', checkedAt: null },
    ],
    returned: docsBad.map((d) => ({ docId: d.docId, document: d.type, reason: d.problem ?? '' })),
  };
};

const EXTRACT: Record<string, (a: Application) => UploadedDocument['extracted']> = {
  GST_CERT: (a) => [
    { field: 'GSTIN', value: a.gstin, matches: true },
    { field: 'Legal name', value: a.companyName, matches: true },
  ],
  PAN: (a) => [
    { field: 'PAN', value: a.gstin.slice(2, 12), matches: true },
    { field: 'Name', value: a.companyName, matches: true },
  ],
  CHEQUE: (a) => [
    { field: 'Account holder', value: a.companyName, matches: true },
    { field: 'IFSC', value: 'HDFC0004471', matches: null },
  ],
};

const app = (id: string) => find(APPLICATIONS, (x) => x.applicationId === id, 'Application');
const view = ({ submittedAt: _s, ...a }: Application): ApplicationView => a;

// ── Agreements (V-04a) ──

type Agreement = AgreementDetail;
const CLAUSES = (kind: AgreementCard['kind']) => [
  { clauseId: `${kind}-1`, heading: 'Term and renewal', text: 'This agreement runs for 12 months and renews for the same term unless either party gives 60 days written notice.', risk: false },
  { clauseId: `${kind}-2`, heading: 'Rates', text: 'Rates follow the attached rate card. A rate change takes effect only through a signed rate addendum.', risk: false },
  ...(kind === 'CONSIGNMENT'
    ? [
        { clauseId: `${kind}-3`, heading: 'Unsold stock after day 180', text: 'Stock unsold 180 days after receipt goes back to the vendor at the vendor’s cost, or is liquidated under the agreed ladder if the vendor does not elect within 7 days.', risk: true },
        { clauseId: `${kind}-4`, heading: 'Storage after day 150', text: 'From day 151 FarmX charges storage at ₹0.60 per unit per day until the stock is sold or returned.', risk: true },
      ]
    : []),
  ...(kind === 'EXCLUSIVITY'
    ? [{ clauseId: `${kind}-3`, heading: 'Exclusive territory', text: 'The vendor sells the listed SKUs to farms in Telangana and Andhra Pradesh only through FarmX during the term.', risk: true }]
    : []),
  { clauseId: `${kind}-9`, heading: 'Payments', text: 'FarmX pays sold-and-delivered units in the next payout run, after TDS and TCS, to the bank account on record.', risk: false },
  { clauseId: `${kind}-10`, heading: 'Governing law', text: 'Courts at Hyderabad, Telangana have jurisdiction.', risk: false },
];
const AGREEMENTS: Agreement[] = [
  { kind: 'CONSIGNMENT' as const, title: 'Consignment and storage agreement (addendum 2)', status: 'PENDING_SIGNATURE' as const, start: -2, end: 363, renewal: null },
  { kind: 'DISTRIBUTION' as const, title: 'Distribution agreement', status: 'COUNTERSIGNED' as const, start: -325, end: 40, renewal: 40 },
  { kind: 'EXCLUSIVITY' as const, title: 'Exclusivity: Telangana and Andhra Pradesh', status: 'SIGNED' as const, start: -20, end: 345, renewal: null },
].map((a, i) => ({
  agreementId: `AGR-${String(150 + i * 3)}`,
  kind: a.kind,
  title: a.title,
  status: a.status,
  termStart: day(a.start),
  termEnd: day(a.end),
  renewalDate: a.renewal === null ? null : day(a.renewal),
  renewalDue: a.renewal !== null && a.renewal <= 60,
  clauses: CLAUSES(a.kind),
  rates: RATES.filter((r) => r.effectiveTo === null)
    .slice(i * 4, i * 4 + 6)
    .map(({ rateId, item, rate, unit, effectiveFrom, effectiveTo }) => ({ rateId, item, rate, unit, effectiveFrom, effectiveTo })),
  signedAt: a.status === 'PENDING_SIGNATURE' ? null : at(a.start, 12),
  countersignedAt: a.status === 'COUNTERSIGNED' ? at(a.start + 2, 16) : null,
  signatoryMasked: a.status === 'PENDING_SIGNATURE' ? null : 'XXXX XXXX 7342',
}));
const card = ({ clauses: _c, rates: _r, signedAt: _s, countersignedAt: _cs, signatoryMasked: _m, ...c }: Agreement): AgreementCard => c;
const ESIGN = new Map<string, string>();

export const onboarding: Handlers = {
  getVendorApplicationsCheckGstin: ({ query }) => ({
    exists: String(query.gstin ?? '').toUpperCase() === COMPANY.gstin || APPLICATIONS.some((a) => a.gstin === query.gstin && a.submittedAt !== null),
  }),
  postVendorApplications: ({ body }): ApplicationView => {
    const a: Application = {
      applicationId: newId('APL'),
      applicationNo: `APP-26-${String(500 + APPLICATIONS.length * 7).padStart(4, '0')}`,
      companyName: String(body.companyName ?? ''),
      registeredAddress: String(body.registeredAddress ?? ''),
      companyEmail: String(body.companyEmail ?? ''),
      gstin: String(body.gstin ?? '').toUpperCase(),
      contactName: String(body.contactName ?? ''),
      contactEmail: String(body.contactEmail ?? ''),
      mobile: String(body.mobile ?? ''),
      categories: (body.categories ?? []) as string[],
      aadhaarMasked: null,
      aadhaarVerified: false,
      documents: [],
      certifications: [],
      submittedAt: null,
    };
    APPLICATIONS.push(a);
    return view(a);
  },
  getVendorApplicationsById: ({ params }): ApplicationView => view(app(params.id ?? '')),
  patchVendorApplicationsById: ({ params, body }): ApplicationView => {
    const a = app(params.id ?? '');
    if (a.submittedAt !== null) refuse('A submitted application cannot change.', 'CONFLICT');
    Object.assign(a, { ...body, gstin: String(body.gstin ?? a.gstin).toUpperCase() });
    return view(a);
  },
  postVendorApplicationsByIdResumeLink: ({ params }) => {
    const a = app(params.id ?? '');
    return { sentTo: a.contactEmail.replace(/^(.).*(@.*)$/, '$1•••$2') };
  },
  postVendorApplicationsByIdAadhaarOtp: ({ params, body }) => {
    app(params.id ?? '');
    if (!/^\d{12}$/.test(String(body.aadhaar ?? '').replace(/\s/g, ''))) refuse('Aadhaar has 12 digits.');
    ESIGN.set(`aadhaar:${params.id ?? ''}`, String(body.aadhaar).replace(/\s/g, '').slice(-4));
    return { sentTo: '+91 98•••• ••4102' };
  },
  postVendorApplicationsByIdAadhaarVerify: ({ params, body }): ApplicationView => {
    const a = app(params.id ?? '');
    if (!/^\d{6}$/.test(String(body.otp ?? ''))) refuse('Enter the 6-digit code.');
    if (body.otp === '000000') refuse('That code is wrong. Try again.', 'OTP_INVALID');
    a.aadhaarMasked = `XXXX XXXX ${ESIGN.get(`aadhaar:${a.applicationId}`) ?? '0000'}`;
    a.aadhaarVerified = true;
    return view(a);
  },
  postVendorApplicationsByIdDocuments: ({ params, body }): UploadedDocument => {
    const a = app(params.id ?? '');
    const file = body.file instanceof File ? body.file : null;
    const type = String(body.type ?? 'OTHER');
    const doc: UploadedDocument = {
      docId: newId('DOC'),
      type,
      fileName: file?.name ?? `${type.toLowerCase()}.pdf`,
      extracted: EXTRACT[type]?.(a) ?? [],
      problem: file !== null && /partial/i.test(file.name) ? 'Pages 2 and 3 are missing.' : null,
    };
    a.documents = [...a.documents.filter((d) => d.type !== type), doc];
    return doc;
  },
  deleteVendorApplicationsByIdDocumentsByDocId: ({ params }) => {
    const a = app(params.id ?? '');
    a.documents = a.documents.filter((d) => d.docId !== params.docId);
    return null;
  },
  postVendorApplicationsByIdCertifications: ({ params, body }): Certification => {
    const a = app(params.id ?? '');
    const file = body.file instanceof File ? body.file : null;
    const c: Certification = {
      certId: newId('CERT'),
      type: String(body.type ?? 'ISO_9001'),
      label: String(body.type ?? 'ISO 9001').replace(/_/g, ' '),
      fileName: file?.name ?? 'certificate.pdf',
      validUntil: String(body.validUntil ?? day(365)),
      verified: false,
    };
    a.certifications.push(c);
    return c;
  },
  postVendorApplicationsByIdSubmit: ({ params, body }) => {
    const a = app(params.id ?? '');
    if (body.consent !== true) refuse('Agree to the terms to submit.');
    if (!a.aadhaarVerified) refuse('Verify the signatory Aadhaar first.');
    a.submittedAt = nowIso();
    return { applicationNo: a.applicationNo };
  },
  getVendorApplicationsTrack: ({ query }): ApplicationTrack => {
    const no = String(query.applicationNo ?? '').trim().toUpperCase();
    const mine = APPLICATIONS.find((a) => a.applicationNo === no && a.submittedAt !== null);
    if (mine !== undefined) return trackOf(mine);
    if (no === SAMPLE_NO) return { ...sampleTrack(), returned: sampleReturned };
    return refuse(`No application ${no} for that email. The sample application is ${SAMPLE_NO}.`, 'NOT_FOUND');
  },
  postVendorApplicationsByIdDocumentsByDocIdReupload: ({ params }) => {
    const mine = APPLICATIONS.find((a) => a.applicationId === params.id);
    if (mine !== undefined) mine.documents = mine.documents.map((d) => (d.docId === params.docId ? { ...d, problem: null } : d));
    else sampleReturned = sampleReturned.filter((d) => d.docId !== params.docId);
    return { docId: params.docId, status: 'UPLOADED' };
  },
  postVendorApplicationsByIdReapply: ({ params }) => {
    const before = APPLICATIONS.find((a) => a.applicationId === params.id);
    const a: Application = {
      ...(before ?? {
        companyName: COMPANY.name,
        registeredAddress: 'Plot 41, IDA Uppal, Hyderabad 500039',
        companyEmail: 'hello@harvestline.example',
        gstin: '36AAHCH4821K2Z4',
        contactName: 'Arjun Mehta',
        contactEmail: 'arjun.mehta@harvestline.example',
        mobile: '9876504102',
        categories: ['FEED', 'HEALTH'],
        aadhaarMasked: null,
        aadhaarVerified: false,
        documents: [],
        certifications: [],
      }),
      applicationId: newId('APL'),
      applicationNo: `APP-26-${String(500 + APPLICATIONS.length * 7).padStart(4, '0')}`,
      submittedAt: null,
    };
    APPLICATIONS.push(a);
    return { applicationId: a.applicationId };
  },
  postVendorOnboardingAcknowledge: () => ({ acknowledgedAt: nowIso() }),
  postAuthMfaSmsSend: () => ({ sentTo: '+91 98•••• ••4102', expiresIn: 300 }),

  getVendorAgreements: (): AgreementCard[] => AGREEMENTS.map(card),
  getVendorAgreementsById: ({ params }): AgreementDetail => find(AGREEMENTS, (a) => a.agreementId === params.id, 'Agreement'),
  postVendorAgreementsByIdEsignInitiate: ({ params, body }): EsignStart => {
    const a = find(AGREEMENTS, (x) => x.agreementId === params.id, 'Agreement');
    if (a.status !== 'PENDING_SIGNATURE') refuse('This agreement is already signed.', 'CONFLICT');
    if (a.clauses.some((c) => c.risk) && body.riskClausesAcknowledged !== true) refuse('Acknowledge the highlighted clauses first.');
    const txnId = newId('ESN');
    ESIGN.set(txnId, a.agreementId);
    return { txnId, sentTo: '+91 98•••• ••4102' };
  },
  postVendorAgreementsByIdEsignComplete: ({ params, body }) => {
    const a = find(AGREEMENTS, (x) => x.agreementId === params.id, 'Agreement');
    if (ESIGN.get(String(body.txnId)) !== a.agreementId) refuse('Start the e-sign again.', 'ESIGN_EXPIRED');
    if (!/^\d{6}$/.test(String(body.otp ?? '')) || body.otp === '000000') refuse('That code is wrong. Try again.', 'OTP_INVALID');
    a.status = 'SIGNED';
    a.signedAt = nowIso();
    a.signatoryMasked = 'XXXX XXXX 7342';
    return { agreementId: a.agreementId, status: a.status };
  },
  getVendorAgreementsByIdDownload: ({ params }) => {
    const a = find(AGREEMENTS, (x) => x.agreementId === params.id, 'Agreement');
    return pdfFile(`farmx-agreement-${a.agreementId}`, a.title, [
      `Between FarmX and ${COMPANY.name} (GSTIN ${COMPANY.gstin})`,
      `Term: ${a.termStart} to ${a.termEnd}`,
      `Status: ${a.status.replace(/_/g, ' ').toLowerCase()}`,
      ...a.clauses.map((c) => `${c.heading}: ${c.text.slice(0, 80)}${c.text.length > 80 ? '...' : ''}`),
    ]);
  },
};
