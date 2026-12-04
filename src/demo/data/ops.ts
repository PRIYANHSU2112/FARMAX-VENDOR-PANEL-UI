import type { VendorRole } from '@/config/screens';
import type { DemandSku, Forecast, SeasonalIndex, Suggestion, TerritoryOfftake } from '@/features/demand/types';
import type { CallType, RepWeek, Window } from '@/features/reps/types';
import type { ExportJob, ReportDef, Schedule } from '@/features/reports/types';
import type { Licence, LicenceBand, RegistryCheck, Scorecard } from '@/features/scorecard/types';
import type { Access, RolesMatrix, VendorUser } from '@/features/team/types';

import { at, csvFile, day, find, inMinutes, list, newId, nowIso, pdfFile, refuse, seeded, type Handlers } from '../kit';
import { BATCHES, DISTRICTS, FARMS, nodeById, PRODUCTS, productName, REPS, TEAM, unsoldOf, type Product } from '../world';
import { draftFromSuggestion } from './money';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate())} ${MONTHS[d.getMonth()] ?? ''}`;
};
const lastMonths = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (n - 1 - i));
    return MONTHS[d.getMonth()] as string;
  });

// ── Demand (V-11) ──

const HISTORY: Record<string, number> = { 'HL-VC-MK1K': 8, 'HL-EQ-BH01': 10, 'HL-HS-TB25': 14 };
const skuRow = (p: Product): DemandSku => {
  const months = HISTORY[p.sku] ?? 18 + (p.mrp % 13);
  return { sku: p.sku, item: p.name, pack: p.pack, monthsOfHistory: months, confidence: months < 12 ? 'LOW' : months < 20 ? 'MEDIUM' : 'HIGH' };
};
/** Weekly units: a base by category, a seasonal wave and some noise. */
const weekly = (p: Product, week: number) => {
  const s = seeded(p.mrp * 31 + week * 7);
  const base = p.category === 'FEED' ? 140 : p.category === 'VACCINE' ? 90 : p.category === 'EQUIPMENT' ? 12 : 55;
  return Math.round(base * (1 + 0.22 * Math.sin((week + p.mrp) / 4.2)) * (0.88 + s.next() * 0.24));
};

function forecastOf(p: Product): Forecast {
  const row = skuRow(p);
  const spread = row.confidence === 'HIGH' ? 0.12 : row.confidence === 'MEDIUM' ? 0.2 : 0.32;
  const points: Forecast['points'] = [];
  for (let w = -12; w <= 8; w++) {
    const period = shortDate(at(w * 7));
    if (w < 0) points.push({ period, actual: weekly(p, w), forecast: null, low: null, high: null });
    else {
      const f = Math.round(weekly(p, w) * 1.04);
      points.push({ period, actual: null, forecast: f, low: Math.round(f * (1 - spread)), high: Math.round(f * (1 + spread)) });
    }
  }
  const onHand = BATCHES.filter((b) => b.sku === p.sku).reduce((s, b) => s + unsoldOf(b), 0);
  return {
    sku: p.sku,
    basis: row.confidence === 'LOW' ? 'Category average scaled to 8 months of own sales' : '12-week moving average with festival uplift',
    accuracyPct: row.confidence === 'HIGH' ? 91 : row.confidence === 'MEDIUM' ? 84 : 72,
    weeksOfCover: Math.round((onHand / Math.max(1, weekly(p, 0))) * 10) / 10,
    points,
  };
}

const offtakeOf = (p: Product): TerritoryOfftake => {
  const months = lastMonths(6);
  return {
    months,
    rows: DISTRICTS.slice(0, 10).map((d, i) => ({
      territory: d.label,
      values: months.map((_, m) => (i === 7 && m < 2 ? null : Math.round(weekly(p, m * 4 - i) * (0.6 + ((i * 7) % 10) / 10)))),
    })),
  };
};
const SEASON = [92, 88, 96, 104, 112, 118, 108, 97, 94, 101, 110, 106];
const seasonOf = (p: Product): SeasonalIndex => ({
  months: MONTHS.map((month, i) => ({ month, index: SEASON[(i + (p.category === 'VACCINE' ? 3 : 0)) % 12] as number })),
});

const SUGGESTIONS: (Suggestion & { createdAt: string })[] = [
  ['HL-FD-LM50', 'N-HYD', 320, 'Cover drops to 1.4 weeks before the Sankranti peak'],
  ['HL-VC-ND1K', 'N-VJA', 180, 'Vaccination season in Krishna and Guntur starts in 3 weeks'],
  ['HL-FD-BS50', 'N-HYD', 260, 'Broiler placements up 18% week on week in Rangareddy'],
  ['HL-HS-EL1K', 'N-WGL', 140, 'Heat-stress forecast for Warangal next fortnight'],
  ['HL-HS-CA5L', 'N-VJA', 90, 'Layer flocks in peak lay across West Godavari'],
].map(([sku, nodeId, qty, reason], i) => {
  const p = PRODUCTS.find((x) => x.sku === sku) as Product;
  return {
    suggestionId: `SG-${String(610 + i)}`,
    node: nodeById(String(nodeId)).name,
    sku: p.sku,
    item: productName(p),
    suggestedQty: Number(qty),
    reason: String(reason),
    status: i === 4 ? 'ACCEPTED' : 'OPEN',
    quotationId: i === 4 ? 'QT-7366' : null,
    createdAt: at(-i),
  };
});

// ── Reports (V-12b) ──

const REPORTS: ReportDef[] = [
  ['sales-by-sku', 'Sales by SKU', 'Units, value and returns per SKU and node.', 'Daily'],
  ['stock-ageing', 'Stock ageing', 'Unsold stock by age band, with day-150 and day-180 lots.', 'Weekly'],
  ['settlement-register', 'Settlement register', 'Every payout run with TDS, TCS and deductions.', 'Per run'],
  ['expiry-risk', 'Expiry risk', 'Batches by shelf life left, ladder step and projected write-off.', 'Daily'],
  ['po-register', 'Purchase order register', 'POs with approvals, documents and three-way match.', 'Daily'],
  ['ad-performance', 'Ad performance', 'Impressions, clicks, orders and GMV by placement.', 'Daily'],
  ['lead-funnel', 'Lead funnel', 'Leads by stage, rep and disposition.', 'Weekly'],
  ['gst-summary', 'GST summary', 'Outward supplies and FarmX deductions for your GST return.', 'Monthly'],
].map(([reportKey, name, description, frequency], i) => ({
  reportKey: String(reportKey),
  name: String(name),
  description: String(description),
  frequency: String(frequency),
  lastRunAt: i === 7 ? null : at(-(i % 3), 6, 30),
  formats: i === 2 || i === 7 ? ['PDF', 'XLSX'] : ['XLSX', 'PDF'],
}));

const JOBS: (ExportJob & { startedAt: number; reportKey: string; format: string })[] = [];
const fileFor = (reportKey: string, format: string) => {
  const report = REPORTS.find((x) => x.reportKey === reportKey);
  const rows = BATCHES.slice(0, 30).map((b) => ({ batch: b.batch, item: b.item, node: nodeById(b.nodeId).name, received: b.received, sold: b.sold, unsold: unsoldOf(b) }));
  const file =
    format === 'PDF'
      ? pdfFile(reportKey, report?.name ?? reportKey, rows.slice(0, 32).map((x) => `${x.batch}  ${x.item}  ${x.node}  sold ${String(x.sold)}  unsold ${String(x.unsold)}`))
      : csvFile(reportKey, rows);
  return URL.createObjectURL(file.data as Blob);
};

const SCHEDULES: Schedule[] = [
  { scheduleId: 'SCH-41', reportKey: 'sales-by-sku', reportName: 'Sales by SKU', frequency: 'DAILY', format: 'XLSX', recipients: ['demo@vendor.test', 'arjun.mehta@harvestline.example'], bounced: [], nextRunAt: at(1, 7) },
  { scheduleId: 'SCH-44', reportKey: 'settlement-register', reportName: 'Settlement register', frequency: 'WEEKLY', format: 'PDF', recipients: ['accounts@harvestline.example'], bounced: ['accounts@harvestline.example'], nextRunAt: at(3, 8) },
  { scheduleId: 'SCH-47', reportKey: 'gst-summary', reportName: 'GST summary', frequency: 'MONTHLY', format: 'PDF', recipients: ['demo@vendor.test'], bounced: [], nextRunAt: at(27, 8) },
];
const nextRun = (f: string) => at(f === 'DAILY' ? 1 : f === 'WEEKLY' ? 7 : 30, 7);

// ── Scorecard and licences (V-13a/b) ──

const trend = (end: number, step: number) => Array.from({ length: 6 }, (_, i) => Math.round((end - step * (5 - i) + ((i * 7) % 3) - 1) * 10) / 10);
const SCORECARD: Scorecard = {
  period: `${MONTHS[new Date().getMonth() === 0 ? 11 : new Date().getMonth() - 1] ?? ''} ${String(new Date().getFullYear())}`,
  grade: 'B',
  score: 78,
  measures: [
    { key: 'fill', label: 'Fill rate', value: 94.2, target: 97, unit: '%', higherIsBetter: true, trend: trend(94.2, 0.6) },
    { key: 'otd', label: 'On-time delivery', value: 91.5, target: 95, unit: '%', higherIsBetter: true, trend: trend(91.5, 0.8) },
    { key: 'docs', label: 'Document accuracy', value: 98.1, target: 98, unit: '%', higherIsBetter: true, trend: trend(98.1, 0.3) },
    { key: 'catalogue', label: 'Catalogue accuracy', value: 96.4, target: 99, unit: '%', higherIsBetter: true, trend: trend(96.4, 0.5) },
    { key: 'lead', label: 'Lead first call', value: 2.6, target: 2, unit: 'hours', higherIsBetter: false, trend: trend(2.6, -0.3) },
    { key: 'expiry', label: 'Expiry write-off', value: 1.8, target: 1, unit: '%', higherIsBetter: false, trend: trend(1.8, -0.1) },
    { key: 'disputes', label: 'Open disputes', value: 2, target: 0, unit: 'count', higherIsBetter: false, trend: [5, 4, 4, 3, 3, 2] },
  ],
  actions: [
    { actionId: 'ACT-1', measure: 'Fill rate', action: 'Accept the 4 open replenishment suggestions', impact: '+1.8 points of fill rate', link: '/demand' },
    { actionId: 'ACT-2', measure: 'On-time delivery', action: 'Upload challan and e-way bill for FX/PO/26-27/9227 today', impact: 'Keeps the delivery window', link: '/purchasing?tab=orders' },
    { actionId: 'ACT-3', measure: 'Catalogue accuracy', action: 'Verify 3 changed fields on Calcium Plus Liquid', impact: '+0.9 points', link: '/catalogue' },
    { actionId: 'ACT-4', measure: 'Lead first call', action: 'Add a back-up rep for Warangal during leave', impact: 'No SLA breaches next week', link: '/leads/availability' },
  ],
};

const bandOf = (days: number): LicenceBand => (days < 0 ? 'EXPIRED' : days <= 30 ? 'D30' : days <= 60 ? 'D60' : days <= 90 ? 'D90' : 'OK');
export const LICENCES: Licence[] = [
  ['DRUG', 'Drug licence (Form 20B/21B)', 'TS/HYD/2023/41187', 26, 9, 3],
  ['FSSAI', 'FSSAI licence', '13623011000412', 58, 4, 1],
  ['FERT', 'Feed manufacturing registration', 'TG-FMR-0912', 87, 4, 2],
  ['GST', 'GST registration', '36AAHCH4821K1Z5', 3650, 16, 6],
  ['TRADE', 'Trade licence (GHMC)', 'GHMC/TL/2025/88412', 212, 16, 6],
  ['BIS', 'BIS certificate (drinkers)', 'CM/L-7410288', -6, 1, 0],
].map(([type, label, number, days, listings, ads], i) => {
  const d = Number(days);
  return {
    licenceId: `LIC-${String(301 + i)}`,
    type: String(type),
    label: String(label),
    number: String(number),
    expiresOn: day(d),
    daysLeft: d,
    band: bandOf(d),
    dependentListings: Number(listings),
    dependentAds: Number(ads),
    suspended: d < 0,
    renewal: i === 1 ? 'SUBMITTED' : 'NONE',
  };
});
const CHECKS: RegistryCheck[] = [
  ['GSTIN active on the GST portal', 'GSTN'],
  ['PAN linked to GSTIN', 'Income Tax'],
  ['Drug licence on the state register', 'Telangana DCA'],
  ['FSSAI licence valid', 'FoSCoS'],
  ['Bank account name match', 'Penny drop'],
  ['BIS certificate status', 'BIS'],
].map(([check, source], i) => ({
  checkId: `CHK-${String(i + 1)}`,
  check: String(check),
  source: String(source),
  result: i === 5 ? 'FAIL' : i === 2 ? 'PENDING' : 'PASS',
  checkedAt: at(-(i % 3), 5, 10),
}));

// ── Team (V-14a) ──

const USERS: VendorUser[] = [
  ...TEAM.map((t, i) => ({
    userId: t.userId,
    name: t.name,
    email: t.email,
    mobileMasked: `+91 9•••• ••${String(410 + i * 37).slice(-3)}`,
    role: t.role,
    mfa: 'ON' as const,
    status: 'ACTIVE' as const,
    lastSeenAt: inMinutes(-(i * 173 + 4)),
  })),
  ...REPS.map((r, i) => ({
    userId: `USR-${r.repId}`,
    name: r.name,
    email: `${r.name.toLowerCase().replace(/\s+/g, '.')}@harvestline.example`,
    mobileMasked: r.phone,
    role: 'field' as VendorRole,
    mfa: i === 3 ? ('OFF' as const) : ('ON' as const),
    status: i === 4 ? ('INVITED' as const) : ('ACTIVE' as const),
    lastSeenAt: i === 4 ? null : inMinutes(-(i * 97 + 30)),
  })),
];
const MODULES = [
  ['catalogue', 'Catalogue'],
  ['purchasing', 'Quotations & POs'],
  ['stock', 'Consignments & inventory'],
  ['settlements', 'Settlements'],
  ['ads', 'Ads'],
  ['liquidation', 'Liquidation'],
  ['leads', 'Leads'],
  ['team', 'Team'],
] as const;
const ACCESS: Record<VendorRole, Access[]> = {
  admin: ['FULL', 'FULL', 'FULL', 'FULL', 'FULL', 'FULL', 'FULL', 'FULL'],
  marketing: ['READ', 'NONE', 'READ', 'NONE', 'FULL', 'FULL', 'READ', 'NONE'],
  viewer: ['READ', 'READ', 'READ', 'NONE', 'READ', 'READ', 'READ', 'NONE'],
  field: ['NONE', 'NONE', 'NONE', 'NONE', 'NONE', 'NONE', 'FULL', 'NONE'],
};

// ── Rep calendar (V-14b / V-29b) ──

type Rep = RepWeek['reps'][number] & { leave: { from: string; to: string }[] };
const STD: Window[] = [1, 2, 3, 4, 5, 6].flatMap((weekday) => [
  { weekday, start: '10:00', end: '13:00' },
  { weekday, start: '15:00', end: '18:00' },
]);
const REP_STATE: Rep[] = REPS.map((r, i) => ({
  repId: r.repId,
  name: r.name,
  dailyCap: 8 + (i % 3) * 2,
  callTypes: (i % 2 === 0 ? ['VOICE', 'VIDEO', 'FARM_VISIT'] : ['VOICE', 'FARM_VISIT']) as CallType[],
  pinCodes: i === 0 ? ['500032', '500081', '500084', '501401'] : i === 2 ? ['520001', '520010', '522001'] : ['506001', '505001'],
  backupRep: REPS[(i + 1) % REPS.length]?.name ?? null,
  windows: i === 4 ? STD.filter((w) => w.weekday !== 6) : STD,
  slots: [],
  leave: i === 1 ? [{ from: day(9), to: day(11) }] : [],
}));

function weekOf(rep: Rep, weekStart: string): RepWeek['reps'][number] {
  const start = new Date(`${weekStart}T00:00:00`);
  const slots: Rep['slots'] = [];
  for (let d = 0; d < 6; d++) {
    const date = new Date(start);
    date.setDate(start.getDate() + d);
    const iso = `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const onLeave = rep.leave.some((l) => iso >= l.from && iso <= l.to);
    for (const w of rep.windows.filter((x) => x.weekday === d + 1)) {
      for (let h = Number(w.start.slice(0, 2)); h < Number(w.end.slice(0, 2)); h++) {
        const s = seeded(h * 31 + d * 7 + rep.repId.length * 13 + Number(rep.repId.slice(-1)) * 101 + date.getDate());
        const roll = s.next();
        const farm = FARMS[(h + d * 3 + Number(rep.repId.slice(-1))) % FARMS.length];
        const state = onLeave ? 'BLOCKED' : roll < 0.38 ? 'BOOKED' : roll < 0.5 ? 'VISIT' : 'OPEN';
        slots.push({
          slotId: `${rep.repId}-${iso}-${String(h)}`,
          date: iso,
          start: `${String(h).padStart(2, '0')}:00`,
          end: `${String(h + 1).padStart(2, '0')}:00`,
          state,
          label: state === 'BOOKED' ? (farm?.name ?? null) : state === 'VISIT' ? `Visit: ${farm?.name ?? ''}` : state === 'BLOCKED' ? 'Leave' : null,
        });
      }
    }
  }
  const { leave: _l, ...base } = rep;
  return { ...base, slots };
}

export const ops: Handlers = {
  getVendorDemandSkus: (input) => list(PRODUCTS.map(skuRow), input),
  getVendorDemandSkusBySkuForecast: ({ params }): Forecast => forecastOf(find(PRODUCTS, (x) => x.sku === params.sku, 'SKU')),
  getVendorDemandSkusBySkuTerritoryOfftake: ({ params }): TerritoryOfftake => offtakeOf(find(PRODUCTS, (x) => x.sku === params.sku, 'SKU')),
  getVendorDemandSkusBySkuSeasonalIndex: ({ params }): SeasonalIndex => seasonOf(find(PRODUCTS, (x) => x.sku === params.sku, 'SKU')),
  getVendorDemandReplenishmentSuggestions: (input) => list(SUGGESTIONS, input),
  postVendorDemandReplenishmentSuggestionsByIdAccept: ({ params }) => {
    const s = find(SUGGESTIONS, (x) => x.suggestionId === params.id, 'Suggestion');
    if (s.status !== 'OPEN') refuse('This suggestion was already answered.', 'CONFLICT');
    s.status = 'ACCEPTED';
    s.quotationId = draftFromSuggestion(s.sku, s.suggestedQty);
    return { quotationId: s.quotationId };
  },
  postVendorDemandReplenishmentSuggestionsByIdReject: ({ params, body }) => {
    const s = find(SUGGESTIONS, (x) => x.suggestionId === params.id, 'Suggestion');
    if (s.status !== 'OPEN') refuse('This suggestion was already answered.', 'CONFLICT');
    if (String(body.reason ?? '').trim() === '') refuse('Say why you reject it.');
    s.status = 'REJECTED';
    return { suggestionId: s.suggestionId, status: s.status };
  },

  getVendorReports: (): ReportDef[] => REPORTS,
  postVendorReportsByReportKeyExport: ({ params, body }): ExportJob => {
    const report = find(REPORTS, (x) => x.reportKey === params.reportKey, 'Report');
    const job = { jobId: newId('JOB'), status: 'QUEUED' as const, downloadUrl: null, expiresAt: null, error: null, startedAt: Date.now(), reportKey: report.reportKey, format: String(body.format ?? 'XLSX') };
    JOBS.push(job);
    report.lastRunAt = nowIso();
    return { jobId: job.jobId, status: job.status, downloadUrl: null, expiresAt: null, error: null };
  },
  getVendorReportsExportsByJobId: ({ params }): ExportJob => {
    const job = find(JOBS, (x) => x.jobId === params.jobId, 'Export');
    const waited = Date.now() - job.startedAt;
    if (job.status !== 'READY') {
      job.status = waited < 1500 ? 'QUEUED' : waited < 3500 ? 'RUNNING' : 'READY';
      if (job.status === 'READY') {
        job.downloadUrl = fileFor(job.reportKey, job.format);
        job.expiresAt = inMinutes(24 * 60);
      }
    }
    return { jobId: job.jobId, status: job.status, downloadUrl: job.downloadUrl, expiresAt: job.expiresAt, error: null };
  },
  getVendorReportsSchedules: (): Schedule[] => SCHEDULES,
  postVendorReportsSchedules: ({ body }): Schedule => {
    const report = find(REPORTS, (x) => x.reportKey === body.reportKey, 'Report');
    const recipients = (body.recipients ?? []) as string[];
    if (recipients.length === 0) refuse('Add at least one recipient.');
    const s: Schedule = {
      scheduleId: newId('SCH'),
      reportKey: report.reportKey,
      reportName: report.name,
      frequency: (body.frequency ?? 'WEEKLY') as Schedule['frequency'],
      format: (body.format ?? 'XLSX') as Schedule['format'],
      recipients,
      bounced: [],
      nextRunAt: nextRun(String(body.frequency)),
    };
    SCHEDULES.push(s);
    return s;
  },
  patchVendorReportsSchedulesById: ({ params, body }): Schedule => {
    const s = find(SCHEDULES, (x) => x.scheduleId === params.id, 'Schedule');
    const report = REPORTS.find((x) => x.reportKey === body.reportKey);
    Object.assign(s, {
      reportKey: report?.reportKey ?? s.reportKey,
      reportName: report?.name ?? s.reportName,
      frequency: body.frequency ?? s.frequency,
      format: body.format ?? s.format,
      recipients: body.recipients ?? s.recipients,
      bounced: [],
      nextRunAt: nextRun(String(body.frequency ?? s.frequency)),
    });
    return s;
  },
  deleteVendorReportsSchedulesById: ({ params }) => {
    const i = SCHEDULES.findIndex((x) => x.scheduleId === params.id);
    if (i < 0) refuse('Schedule was not found.', 'NOT_FOUND');
    SCHEDULES.splice(i, 1);
    return null;
  },

  getVendorScorecard: (): Scorecard => SCORECARD,
  getVendorLicences: (): Licence[] => LICENCES,
  getVendorLicencesRegistryChecks: (): RegistryCheck[] => CHECKS,
  postVendorLicencesByIdRenew: ({ params, body }) => {
    const l = find(LICENCES, (x) => x.licenceId === params.id, 'Licence');
    if (!(body.file instanceof File)) refuse('Attach the renewed licence.');
    l.renewal = 'SUBMITTED';
    return { licenceId: l.licenceId, renewal: l.renewal };
  },

  getVendorUsers: (input) => list(USERS, input),
  getVendorRolesMatrix: (): RolesMatrix => ({
    modules: MODULES.map(([key, label]) => ({ key, label })),
    access: Object.fromEntries(
      (Object.keys(ACCESS) as VendorRole[]).map((role) => [role, Object.fromEntries(MODULES.map(([key], i) => [key, ACCESS[role][i] as Access]))]),
    ) as RolesMatrix['access'],
  }),
  postVendorUsers: ({ body }): VendorUser => {
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) refuse('Enter a valid email.');
    if (USERS.some((u) => u.email === email)) refuse('This email already has an account.', 'CONFLICT');
    const user: VendorUser = {
      userId: newId('USR'),
      name: String(body.name ?? '').trim() || email,
      email,
      mobileMasked: String(body.mobile ?? '').length >= 4 ? `+91 •••• ••${String(body.mobile).slice(-3)}` : null,
      role: (body.role ?? 'viewer') as VendorRole,
      mfa: 'OFF',
      status: 'INVITED',
      lastSeenAt: null,
    };
    USERS.unshift(user);
    return user;
  },
  patchVendorUsersById: ({ params, body }): VendorUser => {
    const u = find(USERS, (x) => x.userId === params.id, 'User');
    if (u.userId === 'demo-admin' && (body.status === 'DEACTIVATED' || (body.role !== undefined && body.role !== 'admin')))
      refuse('Keep at least one active administrator.', 'CONFLICT');
    if (body.role !== undefined) u.role = body.role as VendorRole;
    if (body.status !== undefined) u.status = body.status as VendorUser['status'];
    return u;
  },
  deleteVendorUsersById: ({ params }) => {
    const i = USERS.findIndex((x) => x.userId === params.id);
    if (i < 0) refuse('User was not found.', 'NOT_FOUND');
    if (USERS[i]?.userId === 'demo-admin') refuse('You cannot remove your own account.', 'CONFLICT');
    USERS.splice(i, 1);
    return null;
  },

  getVendorRepsAvailability: ({ query }): RepWeek => {
    const weekStart = String(query.weekStart ?? day(0));
    const reps = REP_STATE.filter((r) => query.repId === undefined || r.repId === query.repId);
    return { reps: reps.map((r) => weekOf(r, weekStart)) };
  },
  putVendorRepsByIdAvailability: ({ params, body }) => {
    const rep = find(REP_STATE, (x) => x.repId === params.id, 'Rep');
    if (Array.isArray(body.windows)) rep.windows = body.windows as Window[];
    if (Array.isArray(body.callTypes)) rep.callTypes = body.callTypes as CallType[];
    if (Array.isArray(body.pinCodes)) rep.pinCodes = body.pinCodes as string[];
    if (body.dailyCap !== undefined) rep.dailyCap = Number(body.dailyCap);
    return { repId: rep.repId };
  },
  postVendorRepsByIdLeave: ({ params, body }) => {
    const rep = find(REP_STATE, (x) => x.repId === params.id, 'Rep');
    const from = String(body.from ?? '');
    const to = String(body.to ?? from);
    if (from === '' || to < from) refuse('Pick the first and last day of the leave.');
    rep.leave.push({ from, to });
    return { repId: rep.repId, from, to, backupRep: rep.backupRep };
  },
};
