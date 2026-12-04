/**
 * Every vendor screen of the Screen List, with the API List rows each part of it calls.
 * One source for navigation, the coverage test and the workbook (scripts/workbook.mjs).
 * `shows` = what the Design Book board and Screen List put on screen: the data the UI needs
 * (field names to be confirmed with the backend; no request/response schema is documented).
 */

/** The four vendor roles of CRD §20.2, matched by name from GET /me. */
export type VendorRole = 'admin' | 'marketing' | 'viewer' | 'field';

export type SectionKind =
  | 'kpi'
  | 'chart'
  | 'table'
  | 'form'
  | 'action'
  | 'viewer'
  | 'tracker'
  | 'card'
  | 'shell';

export type ChartKind =
  | 'donut'
  | 'stacked-bar'
  | 'row-bars'
  | 'forecast-band'
  | 'line-compare'
  | 'bar'
  | 'funnel'
  | 'heat-table'
  | 'sparkline'
  | 'timeline'
  | 'bin-map'
  | 'fare-calendar'
  | 'week-calendar'
  | 'traffic-light'
  | 'staircase';

export interface UiSection {
  readonly title: string;
  readonly kind: SectionKind;
  readonly chart?: ChartKind;
  /** API List row numbers this part calls. */
  readonly ops: readonly number[];
  readonly shows: string;
  /** Controls, with the query parameters the UI sends (proposed; not documented). */
  readonly filters?: string;
  readonly paging?: 'cursor';
  /** Documented states and rules handled here. */
  readonly rules?: string;
}

export interface ScreenDef {
  readonly code: string;
  readonly title: string;
  /** Sidebar group. */
  readonly module: string;
  /** null = not part of the web portal (field app). */
  readonly route: string | null;
  /** Design Book Part 3 page; null = not on a Part 3 board. */
  readonly page: number | null;
  readonly audience: 'public' | 'signed-in' | 'vendor' | 'field-app';
  /** Who sees it (vendor audience only). From the Screen List Role column and CRD §20.2. */
  readonly roles: readonly VendorRole[];
  /** Requirement chips on the Design Book board. */
  readonly reqs: string;
  /** Requirements this screen also meets, mapped by content (not on the board). */
  readonly covers?: string;
  readonly sections: readonly UiSection[];
}

const ADMIN: readonly VendorRole[] = ['admin'];
const ADS: readonly VendorRole[] = ['admin', 'marketing'];
const SALES: readonly VendorRole[] = ['admin', 'field'];

export const SCREENS: readonly ScreenDef[] = [
  // ── Auth & common ──
  {
    code: 'C-01',
    title: 'Sign in',
    module: 'Account',
    route: '/sign-in',
    page: null,
    audience: 'public',
    roles: [],
    reqs: 'FR-VDR-07, FR-REG-18',
    sections: [
      { title: 'Sign-in form', kind: 'form', ops: [1], shows: 'Email, password, forgot-password link', rules: 'Wrong credentials message; temporary password forces change (V-02b)' },
      { title: 'Two-step code', kind: 'form', ops: [7, 6], shows: 'Authenticator code (6 digits); SMS code fallback', rules: 'MFA is mandatory for vendor users' },
    ],
  },
  {
    code: 'C-02',
    title: 'Forgot / reset password',
    module: 'Account',
    route: '/forgot-password',
    page: null,
    audience: 'public',
    roles: [],
    reqs: '',
    sections: [
      { title: 'Forgot password', kind: 'form', ops: [3], shows: 'Email; neutral "if the account exists" confirmation' },
      { title: 'Reset password', kind: 'form', ops: [4], shows: 'Reset token from the link, new password + confirm, strength rules', rules: 'Expired link state' },
    ],
  },
  {
    code: 'C-03',
    title: 'App shell',
    module: 'Account',
    route: null,
    page: 6,
    audience: 'vendor',
    roles: ['admin', 'marketing', 'viewer', 'field'],
    reqs: 'FR-VDR-30, BL-06',
    sections: [
      { title: 'User card and sign-out', kind: 'shell', ops: [10, 9, 8], shows: 'Name, role, vendor scope, permission matrix; sign-out; silent token refresh', rules: 'Menu items hidden / locked by role' },
      { title: 'Sidebar menu with counts', kind: 'shell', ops: [36], shows: 'Module menu; counts (open leads, flagged batches, pending signatures) from the dashboard', rules: 'Count source per item not documented' },
      { title: 'Global search', kind: 'shell', ops: [15], shows: 'SKU, batch, consignment, PO, campaign, lead results', rules: 'Tenant-scoped; neutral empty state for other vendors\' data' },
      { title: 'Node switcher', kind: 'shell', ops: [16], shows: 'Nodes with status (open / degraded / closed) and failover node', rules: 'Node degraded banner' },
      { title: 'Ad wallet chip', kind: 'shell', ops: [155], shows: 'Wallet balance; opens Ad wallet' },
      { title: 'Notifications bell', kind: 'shell', ops: [11, 12], shows: 'Unread count, list, mark read / all read' },
      { title: 'File uploads', kind: 'shell', ops: [14], shows: 'Document, photo and creative uploads used by every form' },
    ],
  },

  // ── Public onboarding (light theme) ──
  {
    code: 'V-01a',
    title: 'Application: company, contact & Aadhaar',
    module: 'Onboarding',
    route: '/apply',
    page: 4,
    audience: 'public',
    roles: [],
    reqs: 'FR-VDR-01, FR-VDR-02, FR-VDR-03, FR-VDR-04, FR-VDR-05, FR-VDR-13, §9.1',
    sections: [
      { title: '5-step stepper and draft', kind: 'tracker', ops: [21, 22, 23, 24], shows: 'Steps: company, contact, categories, Aadhaar, documents; draft id; resume link by email', rules: 'Draft autosave' },
      { title: 'Company and contact form', kind: 'form', ops: [21, 22, 25], shows: 'Company name, registered address, company email, GSTIN, contact name, email, mobile', rules: 'Duplicate GSTIN -> sign in' },
      { title: 'Product category chips', kind: 'form', ops: [17], shows: 'Categories to supply' },
      { title: 'Aadhaar OTP', kind: 'form', ops: [26, 27], shows: 'Authorised signatory Aadhaar, OTP; stored masked, reused for e-sign', rules: 'Aadhaar shown masked' },
      { title: '"FarmX creates and prices every item" notice', kind: 'card', ops: [], shows: 'Static notice: vendors never set prices' },
    ],
  },
  {
    code: 'V-01b',
    title: 'Uploads: documents & certifications',
    module: 'Onboarding',
    route: '/apply/documents',
    page: 4,
    audience: 'public',
    roles: [],
    reqs: 'FR-VDR-02, FR-VDR-03, FR-VDR-04, FR-VDR-05',
    sections: [
      { title: 'Mandatory document checklist', kind: 'form', ops: [18, 28, 29], shows: 'Certificate of Incorporation (CIN), GST certificate, PAN, TAN, drug licence where required; extracted CIN / GSTIN / PAN with cross-check result', rules: 'Partial document error names missing pages' },
      { title: 'Certifications with validity date', kind: 'form', ops: [18, 30], shows: 'Certification type, file, valid until' },
      { title: 'Storefront badge preview', kind: 'card', ops: [], shows: 'Badges the storefront will show', rules: 'Unverified badges greyed' },
      { title: 'Submit with consent', kind: 'action', ops: [31], shows: 'Consent tick, submit', rules: 'Submit disabled until all mandatory documents are in' },
    ],
  },
  {
    code: 'V-02a',
    title: 'Application status tracker',
    module: 'Onboarding',
    route: '/apply/status',
    page: 5,
    audience: 'public',
    roles: [],
    reqs: 'FR-VDR-03, FR-VDR-06, §9.1',
    sections: [
      { title: '5-stage tracker', kind: 'tracker', chart: 'timeline', ops: [32], shows: 'Application number lookup; stage, date per stage', rules: 'Paused (waiting on vendor); Rejected; Approved' },
      { title: 'Registry checks', kind: 'table', ops: [32], shows: 'CIN (MCA), GSTIN (GST portal), drug licence (CDSCO / State) with result, source and timestamp' },
      { title: 'Returned document card', kind: 'form', ops: [33], shows: 'Document, return reason, re-upload' },
      { title: 'Apply again', kind: 'action', ops: [34], shows: 'Restart with old data pre-filled', rules: 'Only when rejected' },
    ],
  },
  {
    code: 'V-02b',
    title: 'First sign-in & 2FA setup',
    module: 'Account',
    route: '/first-sign-in',
    page: 5,
    audience: 'signed-in',
    roles: [],
    reqs: 'FR-VDR-07, FR-VDR-11, FR-REG-18',
    sections: [
      { title: 'New password', kind: 'form', ops: [2], shows: 'Temporary password, new password + confirm', rules: 'Temporary password dies on first use' },
      { title: 'Authenticator QR', kind: 'form', ops: [5], shows: 'QR + secret, first code to confirm' },
      { title: 'SMS fallback', kind: 'form', ops: [6], shows: 'Send SMS code to the registered mobile' },
      { title: 'Listing Guide acknowledgement', kind: 'action', ops: [35], shows: 'Listing Guide and verification terms; timestamped acknowledgement', rules: 'No skip option' },
    ],
  },

  // ── Home ──
  {
    code: 'V-03',
    title: 'ERP home',
    module: 'Home',
    route: '/',
    page: 6,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-24, FR-VDR-26, FR-VDR-27, FR-VDR-33, FR-ADS-01, FR-LIQ-01, FR-LEAD-05, FR-VDR-05',
    sections: [
      { title: 'Consignment position', kind: 'chart', chart: 'donut', ops: [36], shows: 'Settled, sold-not-settled, unsold in date, flagged: value, %, units', filters: 'Date range (from, to)', rules: 'Arc opens Consignments filtered' },
      { title: 'Settlement strip', kind: 'kpi', ops: [36], shows: 'Settled, pending, next payout date and amount' },
      { title: 'Book Ad Slot card', kind: 'card', ops: [36], shows: 'Ad wallet balance, live bookings; starts the booking wizard' },
      { title: 'Liquidation flagged list', kind: 'table', ops: [36], shows: 'Flagged batches with days to expiry and recommended tool' },
      { title: 'Leads with SLA timers', kind: 'table', ops: [36], shows: 'New leads, score, SLA time left (2 working hours)' },
      { title: 'Licences', kind: 'card', ops: [36], shows: 'Licences expiring in 90 / 60 / 30 days' },
      { title: 'Live stock by node', kind: 'chart', chart: 'bar', ops: [36], shows: 'Units / value on hand per node' },
      { title: 'Expiry traffic light', kind: 'chart', chart: 'traffic-light', ops: [36], shows: 'Green / amber / red value by expiry tier' },
      { title: 'Off-take vs last year', kind: 'chart', chart: 'line-compare', ops: [36], shows: 'Monthly units or value, this year vs last year' },
      { title: 'Export', kind: 'action', ops: [], shows: 'Download what is on screen (CSV)', rules: 'No dashboard export endpoint documented' },
    ],
  },

  // ── Agreements and catalogue ──
  {
    code: 'V-04a',
    title: 'Agreements',
    module: 'Agreements & catalogue',
    route: '/agreements',
    page: 7,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-08, FR-VDR-09, FR-VDR-22',
    sections: [
      { title: 'Agreement cards', kind: 'card', ops: [37], shows: 'Exclusivity, distribution, consignment: status, term, renewal date', rules: 'Pending signature; signed and countersigned; renewal alert' },
      { title: 'Document viewer', kind: 'viewer', ops: [38], shows: 'Agreement document, highlighted risk clauses, effective-dated rates' },
      { title: 'Acknowledge and Aadhaar e-sign', kind: 'form', ops: [39, 40], shows: 'Risk clause tick, e-sign start, OTP to complete', rules: 'E-sign needs the risk clause tick' },
      { title: 'Download signed PDF', kind: 'action', ops: [41], shows: 'Signed PDF' },
    ],
  },
  {
    code: 'V-04b',
    title: 'Send product information',
    module: 'Agreements & catalogue',
    route: '/product-info',
    page: 7,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-11, FR-VDR-12, FR-VDR-13, FR-PRO-04',
    sections: [
      { title: 'Template and Listing Guide', kind: 'action', ops: [42], shows: 'Template file and Listing Guide downloads' },
      { title: 'File upload', kind: 'form', ops: [43], shows: 'Product data file', rules: 'Price columns ignored notice' },
      { title: 'Upload history', kind: 'table', ops: [44], shows: 'File, uploaded at, by, rows good / waiting', paging: 'cursor' },
      { title: 'Row-by-row validation', kind: 'table', ops: [45, 46], shows: 'Row, product, field errors; fix and re-validate a row', filters: 'Good / waiting rows', rules: 'Good rows proceed, failed rows wait' },
    ],
  },
  {
    code: 'V-05',
    title: 'Catalogue check',
    module: 'Agreements & catalogue',
    route: '/catalogue',
    page: 8,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-13, FR-VDR-14, FR-VDR-15, FR-VDR-16, FR-VDR-17, FR-VDR-18, BL-02',
    sections: [
      { title: 'Item list', kind: 'table', ops: [48], shows: 'Item, pack, category, state, changed at', filters: 'State tabs New / Changed / Waiting / Verified / Waived (state); search (q); category', paging: 'cursor' },
      { title: 'Storefront preview', kind: 'viewer', ops: [50], shows: 'The draft item as the buyer will see it' },
      { title: 'Field table with verify per field', kind: 'table', ops: [49, 51, 52], shows: 'Field, value, source, state; published price tiers read-only', rules: 'Price row locked; Verify item disabled while a correction is open' },
      { title: 'Correction drawer', kind: 'form', ops: [53, 54, 20, 14], shows: 'Field, requested value, reason code, evidence file; correction list with approval status' },
      { title: 'Version history', kind: 'table', ops: [55, 56], shows: 'Who, what, source, date; field-by-field diff' },
    ],
  },

  // ── Supply ──
  {
    code: 'V-06a',
    title: 'Quotations & purchase orders',
    module: 'Supply',
    route: '/purchasing',
    page: 9,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-PRO-01, FR-PRO-02, FR-PRO-05, FR-VDR-19, FR-VDR-22',
    sections: [
      { title: 'Rate card', kind: 'table', ops: [57], shows: 'Agreed, effective-dated rates (locked)' },
      { title: 'Quotations', kind: 'table', ops: [58, 60], shows: 'Quotation, lines, value, status, submitted at', filters: 'Status; date range (from, to)', paging: 'cursor', rules: 'Draft from forecast' },
      { title: 'Quotation lines', kind: 'form', ops: [59, 61, 62], shows: 'Item, quantity, sale-or-return, ladder; rate from rate card (locked); accept / amend / remove; submit' },
      { title: 'Purchase orders', kind: 'table', ops: [63], shows: 'PO, approvals done, document readiness, next blocker, match status', filters: 'Status; node; date range', paging: 'cursor', rules: 'Variance flag after receipt' },
    ],
  },
  {
    code: 'V-06b',
    title: 'PO detail',
    module: 'Supply',
    route: '/purchasing/po/:id',
    page: 9,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-PRO-02, FR-PRO-03, FR-PRO-06',
    sections: [
      { title: 'Header and lines', kind: 'table', ops: [64], shows: 'Node, delivery window, cold-chain needs, approver; items, batch expectation, qty, rate, tax' },
      { title: 'Document checklist', kind: 'form', ops: [65, 66], shows: 'Proforma, challan, goods-on-approval note, e-way bill: status, upload' },
      { title: 'Dispatch form', kind: 'form', ops: [67], shows: 'Vehicle, driver, temperature logger', rules: 'Locked until all papers are uploaded' },
      { title: 'Three-way match', kind: 'table', ops: [68], shows: 'PO vs GRN vs invoice per line, tolerance, variance' },
    ],
  },
  {
    code: 'V-07a',
    title: 'Consignments',
    module: 'Supply',
    route: '/consignments',
    page: 10,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-24, FR-VDR-30, FR-PRO-04',
    sections: [
      { title: 'Aggregate donut', kind: 'chart', chart: 'donut', ops: [69], shows: 'Settled, sold-not-settled, unsold in date, flagged: value, %, units', rules: 'Click an arc to filter the list' },
      { title: 'Consignment list', kind: 'table', chart: 'row-bars', ops: [70], shows: 'Consignment, received at, node, value, 4-state stacked bar', filters: 'State (arc); search (q); date range (from, to)', paging: 'cursor' },
    ],
  },
  {
    code: 'V-07b',
    title: 'Consignment detail',
    module: 'Supply',
    route: '/consignments/:id',
    page: 10,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-24, FR-WMS-06, FR-WMS-07, FR-WMS-08, BL-17',
    sections: [
      { title: 'Lines by batch and expiry', kind: 'table', ops: [71], shows: 'Item, batch, expiry, units by state', filters: 'State' },
      { title: 'Receipt summary', kind: 'card', ops: [72], shows: 'Received / damaged / short with GPS-stamped photos' },
      { title: 'Damaged units election', kind: 'action', ops: [100], shows: 'Return or certified destruction', rules: 'Damaged units awaiting vendor election; risk notice' },
    ],
  },
  {
    code: 'V-08',
    title: 'Live inventory',
    module: 'Supply',
    route: '/inventory',
    page: 11,
    audience: 'vendor',
    roles: ['admin', 'viewer'],
    reqs: 'FR-VDR-25, FR-VDR-29, FR-VDR-30, FR-WMS-09, FR-WMS-10, BL-16, §21.1',
    sections: [
      { title: 'Node tabs with counts', kind: 'kpi', ops: [73, 16], shows: 'Units per node; node status', rules: 'Node degraded banner' },
      { title: 'Cold-room bin map', kind: 'chart', chart: 'bin-map', ops: [75], shows: 'Aisle / rack / shelf / bin with own stock by expiry state (other bins blank)', filters: 'Node, zone' },
      { title: 'Bin detail', kind: 'card', ops: [76], shows: 'Batches in bin, reserved units, latest scans', rules: 'Last-scan amber when stale' },
      { title: 'Inventory table', kind: 'table', ops: [74], shows: 'Item, batch, expiry, location, on hand, reserved, available, status', filters: 'Node; search (q); status', paging: 'cursor', rules: 'Read-only; quarantined batch locked; neutral empty search' },
      { title: 'Export', kind: 'action', ops: [78], shows: 'XLSX / PDF' },
      { title: 'Report a discrepancy', kind: 'form', ops: [77], shows: 'Item, batch, bin, expected vs seen, note', rules: 'Only Super Admin adjusts stock' },
    ],
  },
  {
    code: 'V-12a',
    title: 'Damaged goods',
    module: 'Supply',
    route: '/damaged-goods',
    page: 15,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-WMS-06, FR-WMS-08, BL-17',
    sections: [
      { title: 'Incident list', kind: 'table', ops: [98], shows: 'Incident, item, batch, units, responsibility, settlement effect, status', filters: 'Status (awaiting election); date range', paging: 'cursor' },
      { title: 'Evidence viewer', kind: 'viewer', ops: [99], shows: 'GPS / time-stamped photos, logger readings, captured by' },
      { title: 'Return / destruction election', kind: 'form', ops: [100], shows: 'Return or certified destruction', rules: 'Awaiting election' },
    ],
  },

  // ── Money ──
  {
    code: 'V-09a',
    title: 'Settlements: daily payout',
    module: 'Money',
    route: '/settlements',
    page: 12,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-26, FR-SET-02, FR-SET-04, FR-SET-07, FR-SET-08, BL-10',
    covers: 'FR-SET-01',
    sections: [
      { title: 'Six KPI tiles', kind: 'kpi', ops: [79], shows: 'Settled, pending, in transit, credit notes, deductions, next payout (rail + account)' },
      { title: 'Payout runs', kind: 'table', ops: [80, 81], shows: 'Run date, orders, units, gross, deductions, TDS / TCS, net, rail, status; failure and retry history', filters: 'Date range (from, to); status; rail', paging: 'cursor', rules: 'Failed run with retry' },
      { title: 'Tax invoice upload', kind: 'form', ops: [84, 85], shows: 'Invoice file, number, amount; list with mismatch flags and held runs', rules: 'Invoice mismatch holds run' },
    ],
  },
  {
    code: 'V-09b',
    title: 'Settlement statement',
    module: 'Money',
    route: '/settlements/statement',
    page: 12,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-SET-06, FR-SET-12, FR-SET-13',
    covers: 'FR-SET-10',
    sections: [
      { title: 'Opening to closing statement', kind: 'table', ops: [82], shows: 'Opening, sales, reversals, deductions, TDS / TCS, payouts, closing', filters: 'Month (month=YYYY-MM)' },
      { title: 'Sales by product', kind: 'chart', chart: 'bar', ops: [82], shows: 'Sales value per product for the month' },
      { title: 'Deductions with GST documents', kind: 'table', ops: [83], shows: 'Ad charges, liquidation fees, storage: amount, GST document' },
      { title: 'Downloads', kind: 'action', ops: [86], shows: 'Statement, credit note, GST document', rules: 'Hidden from Marketing users' },
    ],
  },

  // ── Stock health ──
  {
    code: 'V-10a',
    title: 'Expiry panel',
    module: 'Stock health',
    route: '/expiry',
    page: 13,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-20, FR-VDR-27, BL-08, §17.1',
    sections: [
      { title: 'Value at risk by tier', kind: 'chart', chart: 'stacked-bar', ops: [87], shows: 'Value at risk per tier; projected write-off this quarter' },
      { title: 'Vendor ladder', kind: 'card', ops: [88], shows: 'Ladder position and discount per batch' },
      { title: 'Batch table', kind: 'table', chart: 'traffic-light', ops: [88], shows: 'Batch, shelf life left, traffic light, ladder position, discount, weekly off-take, projected write-off', filters: 'Tier; node; search (q)', paging: 'cursor', rules: 'Expired stock blocked' },
    ],
  },
  {
    code: 'V-10b',
    title: 'Six-month unsold',
    module: 'Stock health',
    route: '/expiry/unsold',
    page: 13,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-21, FR-PRO-07, BL-09',
    sections: [
      { title: 'Unsold lots', kind: 'table', ops: [89], shows: 'Lot, age since receipt, day-150 flag date, day-180 return date, three choices, storage accrual', filters: 'Tabs Shelf life / Six-month unsold / Expired', paging: 'cursor' },
      { title: 'Expired stock', kind: 'table', ops: [90], shows: 'Expired / blocked stock awaiting disposition', paging: 'cursor' },
    ],
  },
  {
    code: 'V-11',
    title: 'Demand',
    module: 'Stock health',
    route: '/demand',
    page: 14,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-28, FR-VDR-29, FR-VDR-30, FR-PRO-05, BL-19, §21.1',
    sections: [
      { title: 'SKU picker', kind: 'table', ops: [91], shows: 'SKU, forecast confidence label', filters: 'Search (q)', paging: 'cursor', rules: 'Low-confidence label under 12 months of history' },
      { title: 'Forecast with 80% band', kind: 'chart', chart: 'forecast-band', ops: [92], shows: 'Actuals, forecast, 80% interval, accuracy, stated basis, weeks of cover' },
      { title: 'Territory heat table', kind: 'chart', chart: 'heat-table', ops: [93], shows: 'Off-take by territory x month (own sales only)' },
      { title: 'Seasonal index', kind: 'chart', chart: 'bar', ops: [94], shows: 'Index per month' },
      { title: 'Replenishment suggestions', kind: 'table', ops: [95, 96, 97], shows: 'Node, SKU, suggested qty, reason; accept (creates draft quotation) / reject', paging: 'cursor' },
    ],
  },
  {
    code: 'V-22',
    title: 'Liquidation toolkit: batches',
    module: 'Stock health',
    route: '/liquidation',
    page: 25,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LIQ-01, FR-LIQ-02, FR-LIQ-03, FR-LIQ-08, FR-LIQ-11, FR-VDR-31, §17.1, BL-02',
    sections: [
      { title: 'Flagged batch table', kind: 'table', ops: [164], shows: 'Batch, days to expiry, days since receipt (two clocks), off-take, ladder tier, projected write-off, recommended tool', filters: 'Recommended tool; tier; search (q)', paging: 'cursor', rules: 'Expired / quarantined rows locked' },
      { title: 'Expiry discount ladder editor', kind: 'form', ops: [165, 166], shows: 'Per category: tier days and % within agreed guardrails', rules: 'Tier 3 waits for Category Manager' },
      { title: 'Alerts', kind: 'card', ops: [164], shows: 'Batches crossing a tier this week' },
    ],
  },
  {
    code: 'V-23a',
    title: 'Flash sale',
    module: 'Stock health',
    route: '/liquidation/flash-sale',
    page: 26,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LIQ-03, FR-LIQ-04, FR-LIQ-05, FR-LIQ-08, BL-22, §17.1',
    covers: 'FR-VDR-23',
    sections: [
      { title: 'Discount slider with guardrail band', kind: 'form', ops: [165, 19, 172], shows: 'Batch, discount %, guardrail band, window, territory', rules: 'Auto-approve badge inside guardrail' },
      { title: 'Margin impact', kind: 'kpi', ops: [171], shows: 'Farmer price, FarmX fee, floor, vendor receipt per unit' },
      { title: 'Running programmes', kind: 'table', ops: [167, 168, 169, 170], shows: 'Programme, tool, state, window; pause / resume', paging: 'cursor' },
    ],
  },
  {
    code: 'V-23b',
    title: 'Flash sale proposal',
    module: 'Stock health',
    route: '/liquidation/flash-sale/proposal',
    page: 26,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LIQ-04, §20',
    sections: [
      { title: 'Out-of-range form', kind: 'form', ops: [171, 172], shows: 'Same form outside the guardrail', rules: 'Out of range -> pending approval' },
      { title: 'Proposal summary', kind: 'card', ops: [172], shows: 'Proposal, approver shown, status' },
    ],
  },
  {
    code: 'V-24a',
    title: 'Combo builder',
    module: 'Stock health',
    route: '/liquidation/combo',
    page: 27,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LIQ-03, FR-LIQ-05, FR-PRC-01/02, BL-22, §17.2',
    covers: 'FR-VDR-23',
    sections: [
      { title: 'Suggested pairings', kind: 'table', ops: [173], shows: 'Slow batch + fast mover pairs' },
      { title: 'Combo composer and economics', kind: 'form', ops: [171, 174], shows: 'Items, combo price, side-by-side economics', rules: 'Needs Category Manager approval' },
      { title: 'Customer card preview', kind: 'card', ops: [], shows: 'How the combo looks to the farmer' },
    ],
  },
  {
    code: 'V-24b',
    title: 'Buy-X-get-Y',
    module: 'Stock health',
    route: '/liquidation/bxgy',
    page: 27,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LIQ-03, §17.2',
    covers: 'FR-VDR-23',
    sections: [
      { title: 'Offer form', kind: 'form', ops: [171, 175], shows: 'Buy quantity, free quantity, per-farm cap, vendor receipt per bundle, preview', rules: 'Ends when the free pool runs out or the batch hits Tier 3' },
    ],
  },
  {
    code: 'V-25a',
    title: 'Territory clearance event',
    module: 'Stock health',
    route: '/liquidation/territory-event',
    page: 28,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LIQ-03, FR-LIQ-05, FR-LOY-09, BL-04',
    sections: [
      { title: 'District picker', kind: 'form', ops: [19], shows: 'Districts' },
      { title: 'Stock pool', kind: 'table', ops: [176], shows: 'Stock pool, value at event price, vendor-funded cost' },
      { title: 'Request event', kind: 'action', ops: [177], shows: 'Window, P6 promotion option', rules: 'Pending Category Manager' },
    ],
  },
  {
    code: 'V-25b',
    title: 'Year-end clearance calendar',
    module: 'Stock health',
    route: '/liquidation/year-end',
    page: 28,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LIQ-09, FR-LIQ-11, §17.2',
    sections: [
      { title: 'Year-end timeline', kind: 'chart', chart: 'timeline', ops: [178], shows: 'Calendar and fiscal year-end periods: state, plan-by date, forecast flagged stock', rules: 'Booked / pending / open with plan-by date' },
      { title: 'SKU list and booking', kind: 'form', ops: [179], shows: 'SKUs with stacking cap; book clearance' },
    ],
  },
  {
    code: 'V-26a',
    title: 'Day-180 decision',
    module: 'Stock health',
    route: '/liquidation/day-180',
    page: 29,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LIQ-06, FR-LIQ-07, FR-WMS-21, BL-09, BL-18',
    sections: [
      { title: 'Lots at day 180', kind: 'table', ops: [180], shows: 'Lot, grace clock', paging: 'cursor' },
      { title: 'Three option cards with fees', kind: 'card', ops: [181], shows: 'Return freight, destruction, storage fees; generated return proposal, debit note, e-way bill', rules: 'Storage accrues after grace' },
      { title: 'Submit decision', kind: 'action', ops: [182], shows: 'Accept return / extend term / certified destruction' },
    ],
  },
  {
    code: 'V-26b',
    title: 'Liquidation report',
    module: 'Stock health',
    route: '/liquidation/report',
    page: 29,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LIQ-10, FR-SET-13',
    sections: [
      { title: 'Five headline numbers', kind: 'kpi', ops: [183], shows: 'Units cleared, value cleared, realised discount, write-off avoided, fees' },
      { title: 'Results by tool', kind: 'chart', chart: 'bar', ops: [183], shows: 'Value cleared per tool' },
      { title: 'Fees charged', kind: 'table', ops: [183], shows: 'Fee type, amount', rules: 'Export (CSV of the table; no export endpoint documented)' },
    ],
  },

  // ── Ads ──
  {
    code: 'V-15',
    title: 'Book Ad Slot: objective & audience',
    module: 'Ads',
    route: '/ads/book',
    page: 18,
    audience: 'vendor',
    roles: ADS,
    reqs: 'FR-ADS-01, FR-ADS-02, FR-ADS-03, FR-ADS-09, FR-ADS-16, BL-21, §16.2',
    sections: [
      { title: 'Objective cards', kind: 'form', ops: [121], shows: 'Four objectives with allowed destinations and template sets' },
      { title: 'Product picker', kind: 'form', ops: [122, 123, 124, 125], shows: 'Own listed products eligible to advertise; draft booking saved per step; discard' },
      { title: 'Audience builder', kind: 'form', ops: [19, 126], shows: 'Territory, age band, production type, B2C; live farm count, mandal split, starting fare, widening suggestions', rules: 'Blocked below 25 farms with widening suggestions; B2C toggle locked with reason' },
    ],
  },
  {
    code: 'V-16',
    title: 'Book Ad Slot: placement & dates',
    module: 'Ads',
    route: '/ads/book/placement',
    page: 19,
    audience: 'vendor',
    roles: ADS,
    reqs: 'FR-ADS-04, FR-ADS-17, FR-ADS-19, §16.1, §16.4, BL-02, BL-21',
    sections: [
      { title: 'Placement tiles P1-P7', kind: 'form', ops: [127], shows: 'Placement, capacity, formats, base fare' },
      { title: 'Seat-map calendar', kind: 'chart', chart: 'fare-calendar', ops: [128], shows: 'Per day: live fare, fare bucket, seats sold, sold-out', filters: 'Month', rules: 'Sold-out days; fare buckets' },
      { title: 'Fare breakdown', kind: 'kpi', ops: [129], shows: 'Base x reach x season x fill x lead time, floor / ceiling, total' },
      { title: 'Selection summary and hold', kind: 'action', ops: [124, 130], shows: 'Selected slot-days, total; hold seats for 15 minutes' },
    ],
  },
  {
    code: 'V-17a',
    title: 'Book Ad Slot: creative & destination',
    module: 'Ads',
    route: '/ads/book/creative',
    page: 20,
    audience: 'vendor',
    roles: ADS,
    reqs: 'FR-ADS-04, FR-ADS-06, FR-ADS-08, FR-LEAD-01, BL-21',
    sections: [
      { title: 'Creative picker', kind: 'form', ops: [147, 146], shows: 'Creative from Studio or upload' },
      { title: 'Preview with Sponsored tag', kind: 'viewer', ops: [152], shows: 'Placement-size preview' },
      { title: 'Click destination', kind: 'form', ops: [131, 132], shows: 'Allowed destinations, disabled ones with reason; attach creative + destination', rules: 'Destinations disabled with reason' },
      { title: 'Hold countdown', kind: 'card', ops: [130], shows: 'Time left on the 15-minute hold' },
    ],
  },
  {
    code: 'V-17b',
    title: 'Book Ad Slot: review & pay',
    module: 'Ads',
    route: '/ads/book/pay',
    page: 20,
    audience: 'vendor',
    roles: ADS,
    reqs: 'FR-ADS-05, FR-VDR-32, BL-21',
    sections: [
      { title: 'Booking summary', kind: 'table', ops: [133], shows: 'Slot-days, fare lines, discounts, CGST / SGST split, wallet balance after payment' },
      { title: 'Wallet or Razorpay', kind: 'action', ops: [134, 135, 155], shows: 'Pay from wallet or Razorpay; verify payment; tax invoice on capture', rules: 'Hold expired -> re-quote; Razorpay failure -> retry' },
    ],
  },
  {
    code: 'V-18',
    title: 'Bookings & status tracker',
    module: 'Ads',
    route: '/ads/bookings',
    page: 21,
    audience: 'vendor',
    roles: ADS,
    reqs: 'FR-ADS-06, FR-ADS-07, FR-ADS-13, FR-ADS-14, BL-21, §16.4, §19.2, §20',
    sections: [
      { title: 'Ads overview', kind: 'kpi', ops: [120], shows: 'Spend, bookings count, wallet' },
      { title: 'Bookings table', kind: 'table', ops: [136], shows: 'Booking, placement, dates, status, paid amount, next step', filters: 'Status; placement; date range; search (q)', paging: 'cursor' },
      { title: 'Status timeline', kind: 'tracker', chart: 'timeline', ops: [137, 138], shows: 'States from pending authorization to completed / cancelled; who authorized / validated; coded return reasons; resubmit', rules: 'All booking states' },
      { title: 'Cancellation policy', kind: 'action', ops: [139, 140, 141], shows: 'Refund quote before confirming; cancel; change dates (7+ days before, fare difference applies)' },
      { title: 'Invoice', kind: 'action', ops: [142], shows: 'Ad GST invoice download' },
    ],
  },
  {
    code: 'V-19',
    title: 'Creative Studio',
    module: 'Ads',
    route: '/ads/studio',
    page: 22,
    audience: 'vendor',
    roles: ADS,
    reqs: '§16.3, FR-ADS-07, FR-ADS-08, FR-ADS-12, BL-02, BL-21',
    sections: [
      { title: 'Template list', kind: 'table', ops: [143], shows: 'Templates grouped by objective' },
      { title: 'Brand kit', kind: 'form', ops: [144, 145], shows: 'Logo, colours, fonts' },
      { title: 'Assets', kind: 'form', ops: [146], shows: 'Image / motion upload with size and length limits' },
      { title: 'Creatives', kind: 'table', ops: [147, 148], shows: 'Creative, objective, status; create from template (catalogue-linked name, pack, price)', paging: 'cursor', rules: 'English layers only (no Telugu, product-owner instruction)' },
      { title: 'Editor with layer list', kind: 'form', ops: [149, 150], shows: 'Layers with locks, editable text / image fields, live preview; save master', rules: 'Free-drag canvas and motion editing: Future' },
      { title: 'Automated pre-checks', kind: 'card', ops: [151, 138], shows: 'File size, text density, banned words, price consistency, Rx flag, offer expiry, prohibited claims', rules: 'Resubmit disabled until checks pass' },
      { title: 'Renditions', kind: 'card', ops: [152], shows: 'Auto-resized sizes per placement with Sponsored tag' },
    ],
  },
  {
    code: 'V-20a',
    title: 'Campaigns',
    module: 'Ads',
    route: '/ads/campaigns',
    page: 23,
    audience: 'vendor',
    roles: ADS,
    reqs: 'FR-ADS-13, FR-ADS-14, BL-20, BL-21, §16.4',
    sections: [
      { title: 'Campaign rows', kind: 'table', ops: [153], shows: 'Campaign, bookings, spend, impressions, orders, ROAS', filters: 'Status; date range', paging: 'cursor' },
      { title: 'Serving conditions', kind: 'card', ops: [154], shows: '8 serving conditions, pause reason, credited slot-days', rules: 'Paused with failing condition named' },
    ],
  },
  {
    code: 'V-20b',
    title: 'Ad wallet ledger',
    module: 'Ads',
    route: '/ads/wallet',
    page: 23,
    audience: 'vendor',
    roles: ADS,
    reqs: 'FR-ADS-05, FR-VDR-32',
    sections: [
      { title: 'Balance and bonus rules', kind: 'kpi', ops: [155], shows: 'Balance, bonus rules' },
      { title: 'Top-up', kind: 'form', ops: [157, 158], shows: 'Amount presets with bonus, Razorpay order, verify', rules: 'Bonus shown when amount qualifies' },
      { title: 'Ledger', kind: 'table', ops: [156, 142], shows: 'Top-ups, bookings, refunds, credits with running balance and invoice link', filters: 'Type; date range', paging: 'cursor' },
    ],
  },
  {
    code: 'V-21',
    title: 'Ad performance report',
    module: 'Ads',
    route: '/ads/performance',
    page: 24,
    audience: 'vendor',
    roles: ADS,
    reqs: 'FR-ADS-10, FR-ADS-11, FR-ADS-15, FR-ADS-16, FR-LEAD-07, BL-23, §21',
    sections: [
      { title: 'KPI row', kind: 'kpi', ops: [160], shows: 'Impressions, unique farms, clicks, CTR, sales-call bookings, attributed GMV, ROAS', filters: 'Date range; placement; territory; production type' },
      { title: 'Funnel', kind: 'chart', chart: 'funnel', ops: [161], shows: 'Impression -> click -> lead -> order' },
      { title: 'GMV vs spend', kind: 'chart', chart: 'line-compare', ops: [161], shows: 'Attributed GMV vs spend by week' },
      { title: 'Territory table', kind: 'table', ops: [162], shows: 'Mandal and production-type rows', paging: 'cursor', rules: 'Cells under 25 farms hidden' },
      { title: 'Export', kind: 'action', ops: [163], shows: 'XLSX / PDF; weekly schedule' },
    ],
  },

  // ── Leads ──
  {
    code: 'V-27',
    title: 'Leads queue & lead card',
    module: 'Leads',
    route: '/leads',
    page: 30,
    audience: 'vendor',
    roles: SALES,
    reqs: 'FR-LEAD-02, FR-LEAD-03, FR-LEAD-04, FR-LEAD-05, FR-LEAD-06, FR-LEAD-09, FR-SLS-04, §18.2-18.3',
    sections: [
      { title: 'Queue table', kind: 'table', ops: [184], shows: 'Score, farm band, product, slot, rep, SLA timer', filters: 'Status (new / acknowledged / breaching / escalated); rep; product; territory; search (q)', paging: 'cursor', rules: 'Sorted by score then slot; SLA breaching / escalated' },
      { title: 'Lead card', kind: 'card', ops: [185, 186, 187], shows: 'Farm band, product, enquiry, score breakdown, consent, timeline; acknowledge (stops 2-working-hour clock); assign rep' },
      { title: "Today's list export", kind: 'action', ops: [196], shows: 'CSV / PDF' },
      { title: 'Daily digest toggle', kind: 'action', ops: [197], shows: 'Digest on / off' },
    ],
  },
  {
    code: 'V-28a',
    title: 'On the bridge: call & disposition',
    module: 'Leads',
    route: '/leads/:id/call',
    page: 31,
    audience: 'vendor',
    roles: SALES,
    reqs: 'FR-LEAD-06, FR-LEAD-07',
    sections: [
      { title: 'Masked call panel', kind: 'action', ops: [188, 185], shows: 'Start bridged call, call state, timer, escalation ladder' },
      { title: 'Notes and seven dispositions', kind: 'form', ops: [191], shows: 'Disposition (7), notes', rules: 'Call cannot close without a disposition' },
    ],
  },
  {
    code: 'V-28b',
    title: 'Assisted order',
    module: 'Leads',
    route: '/leads/:id/order',
    page: 31,
    audience: 'vendor',
    roles: SALES,
    reqs: 'FR-SLS-03, FR-PRC-01/02, FR-RX-01, BL-03, BL-23',
    sections: [
      { title: 'Quantity with tier staircase', kind: 'form', chart: 'staircase', ops: [192], shows: 'Quantity -> locked tier price, Rx cover check, delivery node and window', rules: 'No price / discount field; prepaid only' },
      { title: 'Customer OTP', kind: 'form', ops: [193, 194], shows: 'Send / resend OTP; confirm creates the order, sends UPI link, marks lead Converted' },
    ],
  },
  {
    code: 'V-29a',
    title: 'Lead funnel',
    module: 'Leads',
    route: '/leads/funnel',
    page: 32,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LEAD-04, FR-LEAD-08, FR-LEAD-10',
    sections: [
      { title: 'Funnel stages', kind: 'chart', chart: 'funnel', ops: [195], shows: 'Leads by stage', filters: 'Month; rep; territory; product' },
      { title: 'Per-rep table', kind: 'table', ops: [195], shows: 'Rep, leads, acknowledged in SLA, converted, SLA rate' },
      { title: 'Disposition mix and call types', kind: 'chart', chart: 'bar', ops: [195], shows: 'Share per disposition; call types' },
    ],
  },
  {
    code: 'V-29b',
    title: 'Rep availability & disputes',
    module: 'Leads',
    route: '/leads/availability',
    page: 32,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LEAD-02, FR-SLS-04, FR-SLS-05, §18.1',
    sections: [
      { title: 'What farmers can book', kind: 'chart', chart: 'week-calendar', ops: [117, 118], shows: 'Weekly view per rep: open slots, call types, daily cap', rules: 'Daily cap' },
      { title: 'Leave', kind: 'form', ops: [119], shows: 'Block dates; leads reroute to the mapped back-up rep', rules: 'Leave reroutes' },
      { title: 'Disputes', kind: 'table', ops: [198, 199], shows: 'Lead, reason, status; raise dispute to FarmX Sales Lead Desk', paging: 'cursor' },
    ],
  },

  // ── Company ──
  {
    code: 'V-13a',
    title: 'Vendor scorecard',
    module: 'Company',
    route: '/scorecard',
    page: 16,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-10, §21.1',
    sections: [
      { title: 'Seven measure tiles', kind: 'kpi', chart: 'sparkline', ops: [108], shows: 'Measure, value, target, 6-month trend', rules: 'Below-target measures highlighted' },
      { title: 'Overall grade', kind: 'card', ops: [108], shows: 'Grade' },
      { title: 'What to fix', kind: 'table', ops: [108], shows: 'Recommended actions' },
    ],
  },
  {
    code: 'V-13b',
    title: 'Licence centre',
    module: 'Company',
    route: '/licences',
    page: 16,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-03, FR-VDR-04, FR-VDR-05, FR-VDR-30',
    sections: [
      { title: 'Expiry timeline', kind: 'chart', chart: 'timeline', ops: [109], shows: 'Licences on a 90 / 60 / 30-day timeline', rules: 'Expired -> listings and ads suspended banner' },
      { title: 'Documents with dependents', kind: 'table', ops: [109, 110], shows: 'Licence / certification, expiry band, dependent listings and ads, suspension status; renew upload', filters: 'Band; type' },
      { title: 'Registry checks', kind: 'table', ops: [111], shows: 'Monthly GST / MCA / drug-licence results with source and timestamp' },
    ],
  },
  {
    code: 'V-14a',
    title: 'Team & roles',
    module: 'Company',
    route: '/team',
    page: 17,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-07, FR-VDR-10, FR-VDR-30, §20.2',
    sections: [
      { title: 'User list', kind: 'table', ops: [112, 114, 115], shows: 'Name, email, role, MFA status, active; change role / activate / deactivate; remove (revokes sessions and schedules)', filters: 'Role; status; search (q)', paging: 'cursor' },
      { title: 'Invite dialog', kind: 'form', ops: [113], shows: 'Name, email, mobile, one of four fixed roles' },
      { title: 'Access matrix', kind: 'table', ops: [116, 10], shows: 'Module x role access (read-only)', rules: 'Locked modules shown per role' },
    ],
  },
  {
    code: 'V-14b',
    title: 'Rep availability',
    module: 'Company',
    route: '/reps',
    page: 17,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-LEAD-02, FR-LEAD-05',
    sections: [
      { title: 'Weekly calendar per rep', kind: 'chart', chart: 'week-calendar', ops: [117], shows: 'Booked / open / visit / blocked slots; lead SLA', filters: 'Week; rep', rules: 'First 3 working days are bookable' },
      { title: 'Availability editor', kind: 'form', ops: [118], shows: '30-minute windows, call types, covered pin codes, daily cap', rules: 'Leave blocks reroute leads' },
    ],
  },
  {
    code: 'V-12b',
    title: 'Reports centre',
    module: 'Company',
    route: '/reports',
    page: 15,
    audience: 'vendor',
    roles: ADMIN,
    reqs: 'FR-VDR-29, FR-VDR-30, §21.1',
    sections: [
      { title: 'Report list', kind: 'table', ops: [101], shows: 'Report, frequency, last run' },
      { title: 'Export', kind: 'action', ops: [102, 103], shows: 'XLSX / PDF; background job with download link (valid 24 h)', rules: 'Background export with download link' },
      { title: 'Schedules', kind: 'form', ops: [104, 105, 106, 107], shows: 'Report, frequency, recipients (portal users / company domain only); edit; delete', rules: 'Bounced schedule email' },
    ],
  },

  // ── Field app (Android, not part of the web portal) ──
  {
    code: 'V-30a',
    title: 'Lead inbox',
    module: 'Field app',
    route: null,
    page: 33,
    audience: 'field-app',
    roles: ['field'],
    reqs: 'FR-LEAD-05, FR-LEAD-09, FR-SLS-04',
    sections: [{ title: 'Inbox', kind: 'table', ops: [200, 201, 184, 186], shows: 'Availability toggle, tabs New / Today / Follow-ups, lead cards with SLA and Acknowledge', rules: 'Offline banner with cached list' }],
  },
  {
    code: 'V-30b',
    title: 'Lead card',
    module: 'Field app',
    route: null,
    page: 33,
    audience: 'field-app',
    roles: ['field'],
    reqs: 'FR-LEAD-03, FR-LEAD-06',
    sections: [{ title: 'Lead card', kind: 'card', ops: [185, 188, 189, 202, 203], shows: 'Farm band, product, enquiry, score reasons, consent note, Call / WhatsApp via bridge', rules: 'Own products only' }],
  },
  {
    code: 'V-30c',
    title: 'In-call',
    module: 'Field app',
    route: null,
    page: 33,
    audience: 'field-app',
    roles: ['field'],
    reqs: 'FR-LEAD-06',
    sections: [{ title: 'In-call', kind: 'form', ops: [191], shows: 'Call timer, recording-with-consent indicator, locked price tiers, mute / speaker / notes', rules: 'Disposition required after call' }],
  },
  {
    code: 'V-30d',
    title: 'Assisted order',
    module: 'Field app',
    route: null,
    page: 33,
    audience: 'field-app',
    roles: ['field'],
    reqs: 'FR-SLS-03, BL-03',
    sections: [{ title: 'Assisted order', kind: 'form', ops: [192, 193, 194, 204], shows: 'Order summary at tier price, Rx and delivery info, customer OTP boxes', rules: 'Confirm disabled until OTP; resend timer' }],
  },
];

/** Why an API List row has no web-portal screen (shown in the workbook). */
export const NO_UI_REASON: Readonly<Record<number, string>> = {
  13: 'Mobile apps only (push token)',
  47: 'System webhook (inbound email); no screen',
  159: 'System webhook (Razorpay); payment result is read through #135 / #158',
  190: 'System webhook (telephony); call result is read through the lead (#185)',
  189: 'Field app only (V-30b, Android)',
  200: 'Field app only (offline sync)',
  201: 'Field app only (availability toggle)',
  202: 'Field app only (my slots)',
  203: 'Field app only (my visits)',
  204: 'Field app only (my orders)',
};

/** Design Book Part 3 pages that are not vendor screen boards. */
export const OTHER_PAGES: Readonly<Record<number, string>> = {
  1: 'Cover: FarmX Labs, FXL/UX/DS/2026-01 v1.0 (4 Oct 2026)',
  2: 'Document control & contents ("How this book is organised")',
  3: 'Part 4 divider: Vendor portal (web + field rep app on Android)',
  34: 'Part 5 divider: Warehouse & logistics',
  35: 'W-01 Warehouse portal: node dashboard',
  36: 'W-02 Gate entry & weighbridge',
  37: 'W-03 Receive consignment',
  38: 'W-04 Unit QR labels',
  39: 'W-05 Warehouse handheld: put-away',
  40: 'W-06 Warehouse handheld: FEFO pick & damage capture',
  41: 'W-07 Storage grid & bin map',
  42: 'W-08 Cold-chain pack, staging & scan-out',
  43: 'W-09 Inter-node transfer, cycle count & exception',
  44: 'W-10 Quarantine, expiry & COA sampling',
  45: 'L-01 Logistics partner app: sign-up, documents, suspension',
  46: 'L-02 Job board, detail, accept',
  47: 'L-03 Route, navigation, cold-chain timer',
  48: 'L-04 Farm OTP, proof of delivery, next drop',
  49: 'L-05 Partial, refused, absent, damage, earnings',
};
