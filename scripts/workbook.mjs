// Builds "FarmX – Vendor, Warehouse & Logistics API List.xlsx" next to the two documented CSV
// sheets: the original sheets copied cell for cell, VP columns added on the right, VP sheets added.
// The CSV files are only read (hash checked before and after). Run: npm run workbook (Node 22+).
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib';

import { AUX, OPS } from '../src/api/ops.ts';
import { NO_UI_REASON, OTHER_PAGES, SCREENS } from '../src/config/screens.ts';
import { API_CSV, SCREEN_CSV, parseCsv } from './csv.mjs';

const OUT = new URL('../../Documents/FarmX – Vendor, Warehouse & Logistics API List.xlsx', import.meta.url);
const REQUIREMENTS = new URL('../../admin-panel/scripts/requirements.txt', import.meta.url);
const SRC = new URL('../src/', import.meta.url);

const sha = (url) => createHash('sha256').update(readFileSync(url)).digest('hex');
const hashesBefore = [sha(API_CSV), sha(SCREEN_CSV)];
const apiRows = parseCsv(readFileSync(API_CSV, 'utf8'));
const screenRows = parseCsv(readFileSync(SCREEN_CSV, 'utf8'));

// ── What the code has built so far (screens marked `@screen <code>`, ops referenced by key) ──
function sourceFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const url = new URL(name, dir);
    if (statSync(url).isDirectory()) return sourceFiles(new URL(`${name}/`, dir));
    return /\.(ts|tsx)$/.test(name) && !/^(ops|screens)\.ts$/.test(name) ? [url] : [];
  });
}
const code = sourceFiles(SRC).map((f) => readFileSync(f, 'utf8')).join('\n');
const builtScreens = new Set([...code.matchAll(/@screen ((?:C|V)-\d+[a-d]?)\b/g)].map((m) => m[1]));
const opList = Object.entries(OPS).map(([key, op]) => ({ key, ...op }));
const usedInCode = new Set(opList.filter((o) => new RegExp(`\\b${o.key}\\b`).test(code)).map((o) => o.n));

const PHASE = {
  'C-01': 'P2', 'C-02': 'P2', 'C-03': 'P2', 'V-02b': 'P2', 'V-03': 'P2 (pilot)', 'V-07a': 'P2 (pilot)', 'V-07b': 'P2 (pilot)',
  'V-01a': 'P3', 'V-01b': 'P3', 'V-02a': 'P3', 'V-04a': 'P3', 'V-04b': 'P3', 'V-05': 'P3',
  'V-06a': 'P4', 'V-06b': 'P4', 'V-08': 'P4', 'V-12a': 'P4', 'V-10a': 'P4', 'V-10b': 'P4',
  'V-09a': 'P5', 'V-09b': 'P5', 'V-11': 'P5', 'V-12b': 'P5', 'V-13a': 'P5', 'V-13b': 'P5', 'V-14a': 'P5', 'V-14b': 'P5',
  'V-15': 'P6', 'V-16': 'P6', 'V-17a': 'P6', 'V-17b': 'P6', 'V-18': 'P6', 'V-19': 'P6', 'V-20a': 'P6', 'V-20b': 'P6', 'V-21': 'P6',
  'V-22': 'P7', 'V-23a': 'P7', 'V-23b': 'P7', 'V-24a': 'P7', 'V-24b': 'P7', 'V-25a': 'P7', 'V-25b': 'P7', 'V-26a': 'P7', 'V-26b': 'P7',
  'V-27': 'P8', 'V-28a': 'P8', 'V-28b': 'P8', 'V-29a': 'P8', 'V-29b': 'P8',
};

const ROLE_NAME = { admin: 'Vendor Administrator', marketing: 'Vendor Marketing', viewer: 'Vendor Viewer', field: 'Vendor Field Executive' };
const portal = SCREENS.filter((s) => s.audience !== 'field-app');
const screenLabel = (s) => `${s.code} ${s.title}${s.route ? ` (${s.route})` : ''}`;
const access = (s) =>
  s.audience === 'public' ? 'Public (no sign-in)' : s.audience === 'signed-in' ? 'Any signed-in vendor user' : s.roles.map((r) => ROLE_NAME[r]).join(', ');
const screenStatus = (s) =>
  s.audience === 'field-app' ? 'Not in web portal (Android field app)' : builtScreens.has(s.code) ? 'Built' : `Planned (${PHASE[s.code]})`;

/** Every (screen, section) that calls op n, web portal first. */
const uses = new Map();
for (const s of SCREENS)
  for (const sec of s.sections)
    for (const n of sec.ops) uses.set(n, [...(uses.get(n) ?? []), { s, sec }]);

const backend = (o) => {
  if (!o.live) return 'Not built';
  const diff = [o.live.method !== o.method && 'method differs', o.live.path !== `/v1${o.path}` && 'path differs'].filter(Boolean);
  return `Existing: ${o.live.method} ${o.live.path}${diff.length ? ` (${diff.join(', ')})` : ''}`;
};
const opStatus = (o) => {
  if (o.scope !== 'ui') return `No UI: ${NO_UI_REASON[o.n]}`;
  if (!usedInCode.has(o.n)) return 'Planned';
  return o.live ? 'UI built · API live (existing endpoint)' : 'UI built · waiting for backend';
};
const NOTES = {
  1: 'Answers authenticated / mfa_required / mfa_enrollment_required; mustChangePassword sends the user to V-02b.',
  5: 'TOTP only; finished with POST /v1/auth/me/mfa/totp/confirm (existing). The SMS route is #6 (not built).',
  8: 'The refresh token travels in the JSON body; the portal keeps tokens in memory only. A vendor cookie session is a missing API.',
  12: 'Existing route is POST, documented as PATCH. Mark-all uses POST /v1/notifications/read-all (existing).',
  15: '/v1/search exists but serves customers and staff only; vendor-scoped search is not built.',
  36: 'Also feeds the sidebar counts (C-03); the source of each count is not documented.',
  148: 'Documented "EN + Telugu layers": the portal builds English layers only (product-owner instruction: no Telugu).',
  14: 'Existing direct upload (multipart) instead of a presigned URL. It answers a public URL, so the portal uses it only for ad pictures; company documents go to their own endpoints (#28, #30, #33, #43, #65, #84, #110).',
  32: 'The public status lookup sends application number and contact email together (no enumeration by number alone).',
  117: 'Also the only source of the rep list (lead filters, assign, leave): no separate rep list endpoint is documented.',
  126: 'A read sent as POST (audience in the body): must have no side effects; the UI caches it by body.',
  129: 'A read sent as POST: no side effects; cached by body.',
  141: 'The UI sends a new start date (same run of days); confirm the body.',
  146: 'Pictures only for now: POST /v1/upload has type=image; motion needs a video type and the length limits.',
  152: 'A read sent as POST: no side effects; cached by body.',
  171: 'A read sent as POST for every tool (flash sale, combo, buy-X-get-Y): no side effects; cached by body.',
  176: 'A read sent as POST: no side effects; cached by body.',
  191: 'Seven dispositions as in the FarmX lead desk: CONVERTED, FOLLOW_UP_BOOKED, NEEDS_SAMPLE, NEEDS_VET, PRICE_OBJECTION, NOT_REACHABLE, NOT_A_FIT (confirm).',
  197: 'No read of the digest setting is documented: the toggle starts unset until GET or a field on /me exists.',
};
const unique = (xs) => [...new Set(xs.filter(Boolean))];

// ── Sheet 1: API List + VP columns ──
const API_VP = ['VP: In portal?', 'VP: Screen (route)', 'VP: UI section(s)', 'VP: UI element', 'VP: Data the UI needs', 'VP: Filters & paging', 'VP: Backend status', 'VP: Dev status', 'VP: Notes'];
const opByN = new Map(opList.map((o) => [o.n, o]));
const apiSheet = apiRows.map((row, i) => {
  if (i === 0) return { cells: row, vp: API_VP };
  const o = opByN.get(Number(row[0]));
  if (!o) return { cells: row, vp: ['No: Warehouse / Logistics panel (not Vendor Portal)'] };
  const u = (uses.get(o.n) ?? []).filter((x) => x.s.audience !== 'field-app');
  return {
    cells: row,
    vp: [
      o.scope === 'ui' ? 'Yes' : `No: ${NO_UI_REASON[o.n]}`,
      unique(u.map((x) => screenLabel(x.s))).join('\n'),
      unique(u.map((x) => `${x.s.code}: ${x.sec.title}`)).join('\n'),
      unique(u.map((x) => (x.sec.chart ? `${x.sec.kind} (${x.sec.chart})` : x.sec.kind))).join(', '),
      unique(u.map((x) => x.sec.shows)).join('\n'),
      unique(u.map((x) => [x.sec.filters, x.sec.paging && 'cursor paging'].filter(Boolean).join('; '))).join('\n'),
      backend(o),
      opStatus(o),
      NOTES[o.n] ?? '',
    ],
  };
});

// ── Sheet 2: Screen List + VP columns ──
const SCREEN_VP = ['VP: Route', 'VP: Design Book page', 'VP: Access', 'VP: UI sections', 'VP: KPIs & charts', 'VP: Filters', 'VP: API rows (#)', 'VP: Dev status', 'VP: Notes'];
const screenByCode = new Map(SCREENS.map((s) => [s.code, s]));
const screenSheet = screenRows.map((row, i) => {
  if (i === 0) return { cells: row, vp: SCREEN_VP };
  const s = screenByCode.get(row[0]);
  if (!s) return { cells: row, vp: ['Not Vendor Portal (Warehouse / Logistics panel)'] };
  return {
    cells: row,
    vp: [
      s.route ?? (s.code === 'C-03' ? 'Layout around every signed-in page' : 'Not in web portal'),
      s.page ? `p.${s.page}` : 'Not on a Part 3 board',
      access(s),
      s.sections.map((x) => `${x.title} [${x.kind}${x.chart ? `: ${x.chart}` : ''}]`).join('\n'),
      s.sections.filter((x) => x.kind === 'kpi' || x.chart).map((x) => `${x.title}: ${x.shows}`).join('\n'),
      unique(s.sections.map((x) => x.filters)).join('\n'),
      unique(s.sections.flatMap((x) => x.ops)).sort((a, b) => a - b).join(', '),
      screenStatus(s),
      s.audience === 'field-app' ? 'Android field app; the shared leads APIs are used on V-27 / V-28 in the web portal.' : '',
    ],
  };
});

// ── VP sheets ──
const modules = unique(SCREENS.map((s) => s.module));
const vpModules = [
  ['Order', 'Module (sidebar group)', 'Screens', 'Routes', 'Access', 'API rows (#)', 'Dev status'],
  ...modules.map((m, i) => {
    const ss = SCREENS.filter((s) => s.module === m);
    return [
      i + 1,
      m,
      ss.map((s) => `${s.code} ${s.title}`).join('\n'),
      ss.map((s) => s.route ?? '—').join('\n'),
      unique(ss.map(access)).join('\n'),
      unique(ss.flatMap((s) => s.sections.flatMap((x) => x.ops))).sort((a, b) => a - b).join(', '),
      unique(ss.map(screenStatus)).join('\n'),
    ];
  }),
];

const vpMap = [
  ['Screen', 'Screen title', 'Route', 'Section', 'UI element', 'Chart', 'API #', 'Method', 'Documented path', 'Path the UI calls', 'Backend status', 'Data the UI needs', 'Filters (query params)', 'Paging', 'Rules handled', 'Dev status'],
];
for (const s of SCREENS)
  for (const sec of s.sections) {
    const ops = sec.ops.length ? sec.ops : [null];
    for (const n of ops) {
      const o = n === null ? null : opByN.get(n);
      vpMap.push([
        s.code,
        s.title,
        s.route ?? '—',
        sec.title,
        sec.kind,
        sec.chart ?? '',
        o ? o.n : '—',
        o ? o.method : '',
        o ? o.path : 'No API (static or client-side)',
        o ? (o.live ? `${o.live.method} ${o.live.path}` : `${o.method} /v1${o.path} (when built)`) : '',
        o ? backend(o) : '',
        sec.shows,
        sec.filters ?? '',
        sec.paging ? 'cursor (?cursor=&limit= → meta.nextCursor), assumed house convention' : '',
        sec.rules ?? '',
        s.audience === 'field-app' ? 'Not in web portal' : o ? opStatus(o) : screenStatus(s),
      ]);
    }
  }
for (const [key, a] of Object.entries(AUX))
  vpMap.push(['(helper)', `Supports #${a.supports}`, '—', key, 'helper', '', '—', a.method, '—', `${a.method} ${a.path}`, 'Existing (not in API List)', a.purpose, '', '', '', new RegExp(`\\b${key}\\b`).test(code) ? 'Used' : 'Planned']);

const DEFINITIONS = {
  'V-03|Leads with SLA timers': 'SLA = acknowledge within 2 working hours (FR-LEAD-05).',
  'V-11|Forecast with 80% band': 'Band = 80% prediction interval; "low confidence" label when history < 12 months (BL-19).',
  'V-16|Fare breakdown': 'Fare = base × reach × season × fill × lead time, clamped to floor / ceiling (§16.4, FR-ADS-17).',
  'V-21|KPI row': 'CTR = clicks ÷ impressions; ROAS = attributed GMV ÷ spend; cells under 25 farms suppressed (FR-ADS-16).',
  'V-21|Territory table': 'Rows with fewer than 25 farms are hidden (privacy floor).',
  'V-15|Audience builder': 'Booking blocked below 25 farms (FR-ADS-03).',
  'V-10b|Unsold lots': 'Day 150 = flag; day 180 = return date; 15-day grace before storage accrues (§17.1, BL-09).',
  'V-13b|Expiry timeline': 'Alert bands at 90 / 60 / 30 days; expired suspends dependent listings and ads (FR-VDR-05).',
  'V-22|Expiry discount ladder editor': 'Tier days and % only inside agreed guardrails; Tier 3 needs Category Manager (FR-VDR-31).',
  'V-23a|Discount slider with guardrail band': 'Inside the guardrail = auto-approved; outside = proposal for approval (FR-LIQ-04).',
};
const vpKpis = [
  ['Screen', 'Section', 'Type', 'Metric(s) shown', 'API #', 'Filters', 'Definition / rule'],
  ...portal.flatMap((s) =>
    s.sections
      .filter((x) => x.kind === 'kpi' || x.chart)
      .map((x) => [s.code, x.title, x.chart ? `${x.kind === 'kpi' ? 'KPI tiles + ' : ''}${x.chart}` : 'KPI tiles', x.shows, x.ops.join(', '), x.filters ?? '', DEFINITIONS[`${s.code}|${x.title}`] ?? x.rules ?? '']),
  ),
];

const vpFilters = [
  ['Screen', 'Section', 'Controls (proposed query parameter)', 'Paging', 'API #', 'Note'],
  ...portal.flatMap((s) =>
    s.sections
      .filter((x) => x.filters || x.paging)
      .map((x) => [s.code, x.title, x.filters ?? '', x.paging ? 'Cursor: ?cursor=&limit= (meta.nextCursor)' : 'None', x.ops.join(', '), 'Parameter names proposed by the UI; not in the API List']),
  ),
];

const missing = [
  ['Type', 'Ref', 'Method', 'Path / item', 'Module', 'Screen(s)', 'What the UI needs', 'Filters / paging needed', 'Phase that needs it', 'Notes'],
];
const GAPS = [
  ['Contract gap', 'Schemas', 'No request / response schema for any vendor endpoint. The UI types follow the Design Book fields; backend to publish Swagger per house rule.'],
  ['Contract gap', 'Paging', 'No pagination contract. The UI assumes house cursor paging (?cursor=&limit= → meta.nextCursor, meta.limit).'],
  ['Contract gap', 'Filters', 'No filter / sort / date-range parameters. The UI sends the names listed in "VP Filters & Paging".'],
  ['Contract gap', 'Errors', 'No error codes. The UI reads the house envelope {error:{code,message,details,requestId}}; vendor codes needed for hold expired, sold out, below 25 farms, outside guardrail, wrong OTP, documents incomplete, correction open.'],
  ['Contract gap', 'Prefix', 'No version prefix or owning service. Proposed: /v1 + documented path through the gateway (new vendor service route).'],
  ['Contract gap', 'Money', 'Money format not documented. The UI accepts a Decimal string in rupees (admin convention); confirm rupees vs paise.'],
  ['Contract gap', 'Time', 'Dates as ISO 8601 UTC; SLA timers, hold countdown and grace clocks need server expiry timestamps in the responses.'],
  ['Contract gap', 'Idempotency', 'Money / booking / decision POSTs need Idempotency-Key support (#62, #67, #84, #100, #123, #130, #134, #135, #140, #141, #157, #158, #172, #174, #175, #177, #179, #182, #192, #194).'],
  ['Contract gap', 'Exports', 'Export responses (#78, #102/#103, #163, #196) not defined: file stream vs background job + link.'],
  ['Auth gap', 'Vendor session', 'POST /v1/auth/auth/admin/session refuses VENDOR users. A vendor cookie session (refresh token in an httpOnly cookie) is needed; until then a reload of the last tab needs sign-in again.'],
  ['Auth gap', 'SMS 2FA (#6)', 'SMS second factor is not built; only authenticator (TOTP) works.'],
  ['Auth gap', 'Vendor roles', 'The four vendor roles (Vendor Administrator, Vendor Marketing, Vendor Viewer, Vendor Field Executive) and their permissions are not seeded.'],
  ['Auth gap', '/me fields', 'GET /v1/auth/me has no vendor company fields (name, GSTIN, logo) or node scope for the shell.'],
  ['Auth gap', 'Origin', 'The vendor portal host must reach the gateway same-origin through a /v1 proxy (no wide CORS list).'],
  ['UI need without endpoint', 'V-03 Export', 'No dashboard export endpoint: the UI downloads the on-screen data as CSV.'],
  ['UI need without endpoint', 'V-26b Export', 'No liquidation report export endpoint: the UI downloads the table as CSV.'],
  ['UI need without endpoint', 'C-03 counts', 'Sidebar counts: source per item not documented (UI uses #36 where it has the number).'],
  ['UI need without endpoint', 'V-28a call state', 'Call status arrives by webhook (#190) on the server; the UI needs it on the lead (#185) or a push channel.'],
  ['UI need without endpoint', 'Vendor notifications', 'Vendor notification events (licence expiry, SLA breach, hold expiry, payout failed) are not documented for notification-service.'],
  ['Upload gap', 'Private vendor upload', 'POST /v1/upload answers public URLs. Correction evidence (V-05, #53) waits for a private vendor upload purpose; documents use their own multipart endpoints.'],
  ['Upload gap', 'Motion assets', 'Ad motion (video) needs a video type on the upload and the length limits of #146; the Studio takes pictures only.'],
  ['Master data gap', 'Age bands, production types', 'No master list for audience age bands and production types (V-15, V-21): fixed in the UI until one exists.'],
  ['Master data gap', 'Territory levels', 'GET /master/territories (#19) gives no level: the UI treats top-level items as districts (V-25a).'],
  ['Contract gap', 'POST reads', '#126, #129, #152, #171, #176 are reads sent as POST: they must be free of side effects so the UI may repeat them.'],
  ['Contract gap', 'Payments', 'Razorpay Checkout needs keyId, orderId, amount (paise) and name per order from #134 and #157; signatures are verified by #135 and #158 on the server. Keys are not configured.'],
  ['UI need without endpoint', 'Asset library', 'Only POST #146 exists: uploaded assets cannot be listed again later.'],
  ['UI need without endpoint', 'Combo fast movers', 'The fast mover of a combo can only come from #173 suggestions; no list of fast movers to pick from.'],
  ['UI need without endpoint', 'Digest setting', 'PUT #197 only: the current digest setting cannot be read.'],
  ['UI need without endpoint', 'Rep list', 'No rep list endpoint: names come from the weekly availability (#117).'],
  ['Scope note', 'Telugu layers', '#148 mentions Telugu layers: dropped by product-owner instruction; English text only (checked in the editor).'],
];
for (const o of opList)
  if (o.scope === 'ui' && !o.live) {
    const u = (uses.get(o.n) ?? []).filter((x) => x.s.audience !== 'field-app');
    missing.push([
      'Endpoint not built',
      `#${o.n}`,
      o.method,
      o.path,
      o.module,
      unique(u.map((x) => x.s.code)).join(', '),
      unique(u.map((x) => x.sec.shows)).join(' | '),
      unique(u.map((x) => [x.sec.filters, x.sec.paging && 'cursor paging'].filter(Boolean).join('; '))).join(' | '),
      unique(u.map((x) => PHASE[x.s.code])).join(', '),
      NOTES[o.n] ?? '',
    ]);
  }
for (const o of opList)
  if (o.live && (o.live.path !== `/v1${o.path}` || o.live.method !== o.method))
    missing.push(['Path or method differs', `#${o.n}`, o.method, o.path, o.module, unique((uses.get(o.n) ?? []).map((x) => x.s.code)).join(', '), `Existing: ${o.live.method} ${o.live.path}`, '', '', NOTES[o.n] ?? '']);
for (const [type, ref, text] of GAPS) missing.push([type, ref, '', '', '', '', text, '', '', '']);

// FR / BL / § references on boards and API rows.
function expandRefs(text) {
  const out = [];
  let prefix = '';
  for (const raw of (text ?? '').split(',')) {
    const t = raw.trim();
    if (!t || t === "'-") continue;
    const m = /^((?:FR-[A-Z]+|BL)-)(\d+)(?:\/(\d+))?/.exec(t);
    if (m) {
      prefix = m[1];
      out.push(m[1] + m[2]);
      if (m[3]) out.push(m[1] + m[3]);
    } else if (/^\d+$/.test(t) && prefix) out.push(prefix + t.padStart(2, '0'));
    else out.push(/^§[\d.]+(?:-[\d.]+)?/.exec(t)?.[0] ?? t);
  }
  return out;
}
const refScreens = new Map();
const refOps = new Map();
const add = (map, k, v) => map.set(k, unique([...(map.get(k) ?? []), v]));
for (const s of SCREENS) for (const r of expandRefs(`${s.reqs},${s.covers ?? ''}`)) add(refScreens, r, s.code);
for (const o of opList) for (const r of expandRefs(o.req)) add(refOps, r, o.n);
const requirements = readFileSync(REQUIREMENTS, 'utf8')
  .split(/\r?\n/)
  .map((l) => {
    const [id, prio, area, ...text] = l.split(' | ');
    return [id, prio, area, text.join(' | ')];
  })
  .filter((p) => /^FR-[A-Z]+-\d+$/.test(p[0]));
const VENDOR_PREFIX = /^FR-(VDR|ADS|LIQ|LEAD|SLS|SET|PRO)-/;
/** Vendor-prefixed requirements with no vendor screen, and why. */
const NOT_VENDOR = {
  'FR-ADS-18': 'Could-have; no board or API in the vendor documents (Future)',
  'FR-SET-03': 'Backend settlement rule (visible as the consignment donut states)',
  'FR-SET-09': 'FarmX finance exposure report (admin)',
  'FR-SET-11': 'Logistics fares and vet fees (not vendor)',
  'FR-SLS-01': 'FarmX field sales workspace (staff app)',
  'FR-SLS-02': 'FarmX field visits (staff app)',
  'FR-SLS-06': 'FarmX HR and payroll (admin)',
  'FR-SLS-07': 'FarmX travel and expense claims (admin)',
};
const frRows = requirements
  .filter(([id]) => VENDOR_PREFIX.test(id) || refScreens.has(id) || refOps.has(id))
  .map(([id, prio, area, text]) => {
    const ss = refScreens.get(id) ?? [];
    const os = refOps.get(id) ?? [];
    const portalScreens = unique([...ss, ...os.flatMap((n) => (uses.get(n) ?? []).map((x) => x.s.code))]).filter((c) => screenByCode.get(c)?.audience !== 'field-app');
    return [
      'CRD (requirements.txt)',
      id,
      `${prio} · ${area}: ${text}`,
      portalScreens.join(', '),
      unique(portalScreens.map((c) => screenByCode.get(c)?.route)).join(', '),
      os.join(', '),
      portalScreens.length ? 'Covered by a portal screen' : os.length || ss.length ? 'Field app / no web screen' : `Not on a vendor screen: ${NOT_VENDOR[id] ?? 'admin, backend or another app'}`,
    ];
  });
const knownIds = new Set(requirements.map((r) => r[0]));
const otherRefs = unique([...refScreens.keys(), ...refOps.keys()])
  .filter((r) => !knownIds.has(r))
  .sort()
  .map((r) => {
    const ss = refScreens.get(r) ?? [];
    const os = refOps.get(r) ?? [];
    const all = unique([...ss, ...os.flatMap((n) => (uses.get(n) ?? []).map((x) => x.s.code))]);
    return ['Board / API reference', r, /^FR-/.test(r) ? 'Not found in requirements.txt' : /^BL-/.test(r) ? 'Business rule (CRD)' : 'CRD section', all.join(', '), unique(all.map((c) => screenByCode.get(c)?.route)).join(', '), os.join(', '), all.length ? 'Referenced by a vendor screen' : 'Only on non-vendor rows'];
  });

const crossCheck = [
  ['Source', 'Ref', 'Title / text', 'Vendor Portal screen(s)', 'Route(s)', 'API rows (#)', 'Status'],
  ...Array.from({ length: 49 }, (_, i) => {
    const p = i + 1;
    const boards = SCREENS.filter((s) => s.page === p);
    if (boards.length === 0)
      return ['Design Book Part 3', `p.${p}`, OTHER_PAGES[p], '', '', '', p >= 34 ? 'Reviewed: Warehouse / Logistics, not Vendor Portal' : 'Reviewed: no screen on this page'];
    return [
      'Design Book Part 3',
      `p.${p}`,
      boards.map((s) => `${s.code} ${s.title}`).join('\n'),
      boards.map((s) => s.code).join(', '),
      unique(boards.map((s) => s.route)).join(', '),
      unique(boards.flatMap((s) => s.sections.flatMap((x) => x.ops))).sort((a, b) => a - b).join(', '),
      boards.every((s) => s.audience === 'field-app') ? 'Reviewed: Android field app (out of web scope)' : 'Covered by portal screens',
    ];
  }),
  ...screenRows.slice(1).map((r) => {
    const s = screenByCode.get(r[0]);
    return ['Screen List', r[0], r[2], s ? s.code : '', s?.route ?? '', s ? unique(s.sections.flatMap((x) => x.ops)).join(', ') : '', s ? screenStatus(s) : 'Not Vendor Portal (Warehouse / Logistics)'];
  }),
  ['API List', '#1–204', 'Vendor and common rows: see the VP columns of the "API List" sheet', '', '', '', `${opList.filter((o) => o.scope === 'ui').length} with a portal screen, ${opList.filter((o) => o.scope !== 'ui').length} without (reason given)`],
  ['API List', '#205–300', 'Warehouse and logistics rows', '', '', '', 'Not Vendor Portal'],
  ...frRows,
  ...otherRefs,
];

const inPortalOps = opList.filter((o) => o.scope === 'ui');
const devStatus = [
  ['Measure', 'Value', 'Note'],
  ['Portal screens', portal.length, 'C-01–C-03, V-01a–V-29b'],
  ['Portal screens built', portal.filter((s) => builtScreens.has(s.code)).length, 'Marked @screen in the code'],
  ['Field app screens (out of web scope)', SCREENS.length - portal.length, 'V-30a–d'],
  ['API rows #1–204', opList.length, ''],
  ['… with a portal screen', inPortalOps.length, ''],
  ['… live today (existing endpoint)', inPortalOps.filter((o) => o.live).length, 'Auth, /me, notifications, upload'],
  ['… waiting for backend', inPortalOps.filter((o) => !o.live).length, 'See "VP Missing APIs"'],
  ['… used by built UI', inPortalOps.filter((o) => usedInCode.has(o.n)).length, ''],
  ['… without a portal screen', opList.length - inPortalOps.length, 'Webhooks, mobile, field app'],
  [],
  ['Phase', 'Screens', 'Status'],
  ...unique(Object.values(PHASE).map((p) => p.replace(' (pilot)', ''))).map((p) => {
    const ss = portal.filter((s) => PHASE[s.code]?.startsWith(p));
    const built = ss.filter((s) => builtScreens.has(s.code)).length;
    return [p, ss.map((s) => s.code).join(', '), built === ss.length ? 'Built' : built ? `${built}/${ss.length} built` : 'Planned'];
  }),
  ['P9', 'Coverage gate, workbook dev status, final report', 'Built'],
];

// Fixed dates: a later run must not rewrite the history.
const changeLog = [
  ['Date', 'Change', 'Detail'],
  ['2026-12-04', 'Workbook created from the two CSV sheets', 'Sheets "API List" and "Screen List": every original cell copied unchanged; VP columns added on the right only.'],
  ['2026-12-04', 'VP sheets added', 'VP Modules, VP API-UI Map, VP KPIs & Charts, VP Filters & Paging, VP Missing APIs, VP Cross-check, VP Dev Status, VP Change Log.'],
  ['2026-12-04', 'Source CSVs untouched', `SHA-256 API List ${hashesBefore[0]}; Screen List ${hashesBefore[1]} (checked before and after this build).`],
  ['2026-12-04', 'Phase 2 built (STOP 2)', 'Foundation + pilot screens C-01, C-02, C-03, V-02b, V-03, V-07a, V-07b. Dev Status and the VP status columns are read from the code on every run.'],
  ['2026-12-04', 'Generator', 'vendor-portal/scripts/workbook.mjs (re-run to refresh dev status).'],
  ['2026-12-04', 'Phase 3 built', 'Public onboarding V-01a, V-01b, V-02a (light theme); agreements V-04a; product information V-04b; catalogue check V-05.'],
  ['2026-12-04', 'Phase 4 built', 'Purchasing V-06a, V-06b; live inventory V-08; damaged goods V-12a; expiry and unsold V-10a, V-10b.'],
  ['2026-12-04', 'Phase 5 built', 'Settlements V-09a, V-09b; demand V-11; reports V-12b; scorecard and licences V-13a, V-13b; team and reps V-14a, V-14b.'],
  ['2026-12-04', 'Phase 6 built', 'Ads: booking wizard V-15 to V-17b (15-minute hold, GST split, wallet or Razorpay), bookings V-18, Creative Studio V-19, campaigns V-20a, wallet V-20b, performance V-21.'],
  ['2026-12-04', 'Phase 7 built', 'Liquidation V-22 to V-26b: ladder editor, flash sale and proposal, combo, buy-X-get-Y, territory event, year-end, day-180 decision, report.'],
  ['2026-12-04', 'Phase 8 built', 'Leads V-27 to V-29b: queue and lead card, masked call with disposition guard, assisted order with OTP, funnel, availability, leave and disputes.'],
  ['2026-12-04', 'Phase 9', 'Coverage gate: every web screen built and routed, every screen part on its page, every in-scope endpoint used by key. Scaffold page removed. Gaps found while building added to "VP Missing APIs".'],
  ['2026-12-04', 'Demo mode (sample data)', 'The 182 endpoints the backend has not built answer from vendor-portal/src/demo/ on the dev server and in npm run build:demo (dist-demo/) only. A normal build has no sample data and fails if any leaks in. Backend status in the VP columns is unchanged: these endpoints are still missing.'],
];

// ── XLSX writer (inline strings, no dependency) ──
const xml = (v) =>
  String(v)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const colName = (i) => (i < 26 ? String.fromCharCode(65 + i) : colName(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)));
const isInt = (v) => typeof v === 'number' || /^(0|[1-9]\d{0,9})$/.test(v);

/** Styles: 0 body, 1 original header, 2 VP header, 3 body (wrap), 4 VP body (wrap, tinted). */
function sheetXml(rows, { vpFrom = Infinity } = {}) {
  const width = Math.max(...rows.map((r) => r.length));
  const widths = Array.from({ length: width }, (_, c) =>
    Math.min(60, Math.max(8, ...rows.slice(0, 400).map((r) => Math.min(80, String(r[c] ?? '').split('\n')[0].length + 2)))),
  );
  const body = rows
    .map((r, ri) => {
      const cells = r
        .map((v, ci) => {
          if (v === undefined || v === null || v === '') return '';
          const ref = `${colName(ci)}${ri + 1}`;
          const s = ri === 0 ? (ci >= vpFrom ? 2 : 1) : ci >= vpFrom ? 4 : 3;
          if (isInt(v) && ri > 0) return `<c r="${ref}" s="${s}"><v>${Number(v)}</v></c>`;
          return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
        })
        .join('');
      return `<row r="${ri + 1}">${cells}</row>`;
    })
    .join('');
  const last = `${colName(width - 1)}${rows.length}`;
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` +
    `<sheetData>${body}</sheetData><autoFilter ref="A1:${last}"/></worksheet>`
  );
}

const STYLES =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<fonts count="3"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>` +
  `<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFE7E5DF"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFFF3B1F"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFFFF1EC"/></patternFill></fill></fills>` +
  `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>` +
  `<xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>` +
  `<xf numFmtId="0" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function zip(files) {
  const local = [];
  const central = [];
  let offset = 0;
  for (const [name, text] of files) {
    const data = Buffer.from(text, 'utf8');
    const packed = deflateRawSync(data);
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(0x0800, 6);
    head.writeUInt16LE(8, 8);
    head.writeUInt16LE(0, 10);
    head.writeUInt16LE(0x5a21, 12); // 2025-01-01 (fixed: stable output)
    head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(packed.length, 18);
    head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBuf.length, 26);
    head.writeUInt16LE(0, 28);
    local.push(head, nameBuf, packed);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(20, 4);
    dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(0x0800, 8);
    dir.writeUInt16LE(8, 10);
    dir.writeUInt16LE(0, 12);
    dir.writeUInt16LE(0x5a21, 14);
    dir.writeUInt32LE(crc, 16);
    dir.writeUInt32LE(packed.length, 20);
    dir.writeUInt32LE(data.length, 24);
    dir.writeUInt16LE(nameBuf.length, 28);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, nameBuf);
    offset += 30 + nameBuf.length + packed.length;
  }
  const dirSize = central.reduce((a, b) => a + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dirSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, ...central, end]);
}

const merged = (sheet) => sheet.map((r) => [...r.cells, ...r.vp]);
const SHEETS = [
  ['API List', merged(apiSheet), apiRows[0].length],
  ['Screen List', merged(screenSheet), screenRows[0].length],
  ['VP Modules', vpModules],
  ['VP API-UI Map', vpMap],
  ['VP KPIs & Charts', vpKpis],
  ['VP Filters & Paging', vpFilters],
  ['VP Missing APIs', missing],
  ['VP Cross-check', crossCheck],
  ['VP Dev Status', devStatus],
  ['VP Change Log', changeLog],
];

const files = [
  [
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      SHEETS.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
      `</Types>`,
  ],
  [
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  ],
  [
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>` +
      SHEETS.map(([name], i) => `<sheet name="${xml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
      `</sheets><definedNames>` +
      SHEETS.map(([name, rows], i) => {
        const width = Math.max(...rows.map((r) => r.length));
        return `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(name)}'!$A$1:$${colName(width - 1)}$${rows.length}</definedName>`;
      }).join('') +
      `</definedNames></workbook>`,
  ],
  [
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      SHEETS.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
      `<Relationship Id="rId${SHEETS.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
  ],
  ['xl/styles.xml', STYLES],
  ...SHEETS.map(([, rows, vpFrom], i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(rows, { vpFrom })]),
];

writeFileSync(OUT, zip(files));

// ── Self-check: read the file back; the original cells must equal the CSV cells ──
function unzip(buf) {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(end + 10);
  let p = buf.readUInt32LE(end + 16);
  const out = new Map();
  for (let i = 0; i < count; i++) {
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extra = buf.readUInt16LE(p + 30);
    const comment = buf.readUInt16LE(p + 32);
    const at = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const dataAt = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
    out.set(name, inflateRawSync(buf.subarray(dataAt, dataAt + size)).toString('utf8'));
    p += 46 + nameLen + extra + comment;
  }
  return out;
}
const unxml = (s) => s.replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
function readGrid(sheet) {
  const grid = [];
  for (const [, r, cells] of sheet.matchAll(/<row r="(\d+)">(.*?)<\/row>/gs)) {
    const row = [];
    for (const [, ref, inner] of cells.matchAll(/<c r="([A-Z]+)\d+"[^>]*>(.*?)<\/c>/gs)) {
      const ci = [...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const v = /<v>(.*?)<\/v>/s.exec(inner)?.[1] ?? /<t xml:space="preserve">(.*?)<\/t>/s.exec(inner)?.[1] ?? '';
      row[ci] = unxml(v);
    }
    grid[Number(r) - 1] = row;
  }
  return grid;
}
const back = unzip(readFileSync(OUT));
for (const [i, csv] of [apiRows, screenRows].entries()) {
  const grid = readGrid(back.get(`xl/worksheets/sheet${i + 1}.xml`));
  csv.forEach((row, ri) =>
    row.forEach((cell, ci) => {
      const got = grid[ri]?.[ci] ?? '';
      if (got !== cell) throw new Error(`Sheet ${i + 1} cell ${colName(ci)}${ri + 1}: "${got}" ≠ CSV "${cell}"`);
    }),
  );
}
const hashesAfter = [sha(API_CSV), sha(SCREEN_CSV)];
if (hashesAfter.join() !== hashesBefore.join()) throw new Error('A CSV file changed during the build');

console.log(
  `Workbook written: ${SHEETS.length} sheets; original cells match the CSVs (${apiRows.length} + ${screenRows.length} rows); CSV hashes unchanged.\n` +
    SHEETS.map(([name, rows]) => `  ${name}: ${rows.length - 1} rows`).join('\n'),
);
