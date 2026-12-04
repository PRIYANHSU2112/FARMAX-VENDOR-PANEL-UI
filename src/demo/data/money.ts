import type {
  MatchLine,
  MatchState,
  PoDetail,
  PoDocument,
  PoRow,
  QuotationDetail,
  QuotationLine,
  QuotationRow,
  RateCardLine,
} from '@/features/purchasing/types';
import type { Deduction, PayoutRun, PayoutRunDetail, SettlementSummary, Statement, TaxInvoice } from '@/features/settlements/types';

import { at, day, dec, find, list, month, newId, nowIso, num, pdfFile, refuse, seeded, type Handlers } from '../kit';
import { COMPANY, nodeById, NODES, PRODUCTS, productName, type Product } from '../world';

const r = seeded(91);
const UNIT: Record<Product['category'], string> = {
  FEED: 'bag',
  VACCINE: 'vial pack',
  HEALTH: 'unit',
  MEDICINE: 'unit',
  EQUIPMENT: 'set',
};

// ── Rate card (V-06a): agreed, effective-dated, locked ──

export const RATES: RateCardLine[] = PRODUCTS.flatMap((p, i) => {
  const now: RateCardLine = {
    rateId: `RT-${String(400 + i)}`,
    sku: p.sku,
    item: p.name,
    pack: p.pack,
    rate: dec(p.cost),
    unit: UNIT[p.category],
    effectiveFrom: day(-118),
    effectiveTo: null,
  };
  return i % 5 === 0
    ? [now, { ...now, rateId: `RT-${String(300 + i)}`, rate: dec(Math.round(p.cost * 0.96)), effectiveFrom: day(-300), effectiveTo: day(-119) }]
    : [now];
});
const rateOf = (sku: string) => RATES.find((x) => x.sku === sku && x.effectiveTo === null)?.rate ?? '0.00';

// ── Quotations ──

const LADDERS = ['Standard ladder 10 / 20 / 35 %', 'Vaccines ladder 5 / 10 / 15 %'];
type Quotation = QuotationDetail & { createdAt: string };

const lineOf = (p: Product, i: number, suggested: number | null, state: QuotationLine['state'] = 'SUGGESTED'): QuotationLine => ({
  lineId: `QL-${p.code}-${String(i)}`,
  sku: p.sku,
  item: p.name,
  pack: p.pack,
  suggestedQty: suggested,
  quantity: suggested ?? r.int(4, 30) * 10,
  saleOrReturn: p.category !== 'EQUIPMENT',
  ladder: p.category === 'VACCINE' ? (LADDERS[1] as string) : p.category === 'EQUIPMENT' ? null : (LADDERS[0] as string),
  rate: rateOf(p.sku),
  state,
});
const valueOf = (lines: QuotationLine[]) =>
  dec(lines.filter((l) => l.state !== 'REMOVED').reduce((s, l) => s + l.quantity * num(l.rate), 0));

const QUOTE_SPEC: { status: QuotationRow['status']; source: QuotationRow['source']; ago: number; note: string | null }[] = [
  { status: 'DRAFT', source: 'FORECAST', ago: 1, note: null },
  { status: 'SUBMITTED', source: 'FORECAST', ago: 4, note: null },
  { status: 'RETURNED', source: 'MANUAL', ago: 9, note: 'Calcium Plus: 5 L cans only for Vijayawada; please split the quantity by node.' },
  { status: 'SUBMITTED', source: 'MANUAL', ago: 13, note: null },
  { status: 'ACCEPTED', source: 'FORECAST', ago: 22, note: null },
  { status: 'ACCEPTED', source: 'FORECAST', ago: 41, note: null },
  { status: 'CLOSED', source: 'MANUAL', ago: 63, note: null },
  { status: 'CLOSED', source: 'FORECAST', ago: 88, note: null },
];

export const QUOTATIONS: Quotation[] = QUOTE_SPEC.map((q, i) => {
  const lines = Array.from({ length: 3 + (i % 4) }, (_, n) => {
    const p = PRODUCTS[(i * 4 + n * 3) % PRODUCTS.length] as Product;
    const suggested = q.source === 'FORECAST' ? r.int(6, 40) * 10 : null;
    const state: QuotationLine['state'] = q.status === 'DRAFT' ? 'SUGGESTED' : n === 1 && q.source === 'FORECAST' ? 'AMENDED' : 'ACCEPTED';
    const line = lineOf(p, n, suggested, state);
    return state === 'AMENDED' && suggested !== null ? { ...line, quantity: suggested + 40 } : line;
  });
  return {
    quotationId: `QT-${String(7410 - i * 11)}`,
    number: `QTN/26-27/${String(184 - i * 3).padStart(4, '0')}`,
    source: q.source,
    lineCount: lines.length,
    value: valueOf(lines),
    status: q.status,
    submittedAt: q.status === 'DRAFT' ? null : at(-q.ago, 11, 40),
    lines,
    ladders: LADDERS,
    note: q.note,
    createdAt: at(-q.ago - 1, 16),
  };
});
const quotationRow = ({ lines: _l, ladders: _d, note: _n, createdAt: _c, ...row }: Quotation): QuotationRow => row;
const quotationDetail = ({ createdAt: _c, ...detail }: Quotation): QuotationDetail => detail;

// ── Purchase orders ──

type Po = PoDetail & { nodeId: string; docs: PoDocument[]; match: MatchState };
const DOC_LABEL: Record<PoDocument['type'], string> = {
  PROFORMA: 'Proforma invoice',
  CHALLAN: 'Delivery challan',
  GOODS_ON_APPROVAL: 'Goods-on-approval note',
  EWAY_BILL: 'E-way bill',
};
const PO_SPEC: { status: PoRow['status']; ago: number; approvals: number; docs: number; match: MatchState }[] = [
  { status: 'AWAITING_APPROVAL', ago: 1, approvals: 1, docs: 0, match: 'WAITING' },
  { status: 'APPROVED', ago: 3, approvals: 2, docs: 2, match: 'WAITING' },
  { status: 'APPROVED', ago: 5, approvals: 2, docs: 4, match: 'WAITING' },
  { status: 'DISPATCHED', ago: 8, approvals: 2, docs: 4, match: 'WAITING' },
  { status: 'RECEIVED', ago: 15, approvals: 2, docs: 4, match: 'VARIANCE' },
  { status: 'CLOSED', ago: 27, approvals: 2, docs: 4, match: 'WITHIN_TOLERANCE' },
  { status: 'CLOSED', ago: 39, approvals: 2, docs: 4, match: 'MATCHED' },
  { status: 'CLOSED', ago: 58, approvals: 2, docs: 4, match: 'MATCHED' },
  { status: 'CANCELLED', ago: 70, approvals: 1, docs: 0, match: 'WAITING' },
];
const DOC_TYPES: PoDocument['type'][] = ['PROFORMA', 'CHALLAN', 'GOODS_ON_APPROVAL', 'EWAY_BILL'];

const blockerOf = (po: Po): string | null => {
  if (po.status === 'AWAITING_APPROVAL') return `Waiting for approval ${String(po.approvalsDone + 1)} of ${String(po.approvalsNeeded)}`;
  if (po.status !== 'APPROVED') return null;
  const missing = po.docs.find((d) => d.status === 'MISSING' || d.status === 'REJECTED');
  return missing !== undefined ? `Upload the ${missing.label.toLowerCase()}` : 'Ready to dispatch';
};

export const POS: Po[] = PO_SPEC.map((s, i) => {
  const node = NODES[i % NODES.length] as (typeof NODES)[number];
  const lines = Array.from({ length: 2 + (i % 3) }, (_, n) => {
    const p = PRODUCTS[(i * 5 + n * 2) % PRODUCTS.length] as Product;
    const qty = (p.category === 'EQUIPMENT' ? r.int(2, 6) : r.int(8, 30)) * 10;
    const rate = num(rateOf(p.sku));
    return {
      lineId: `PL-${String(i)}-${String(n)}`,
      sku: p.sku,
      item: productName(p),
      batchExpectation: p.shelfDays === 0 ? 'No expiry' : `At least ${String(Math.round(p.shelfDays * 0.8))} days of shelf life`,
      qty,
      rate: dec(rate),
      taxPct: p.gst,
      amount: dec(qty * rate * (1 + p.gst / 100)),
    };
  });
  const docs = DOC_TYPES.map((type, n): PoDocument => {
    const done = n < s.docs;
    return {
      type,
      label: DOC_LABEL[type],
      status: done ? (s.status === 'CLOSED' || s.status === 'RECEIVED' ? 'ACCEPTED' : 'UPLOADED') : 'MISSING',
      fileName: done ? `${type.toLowerCase()}-${String(2210 + i)}.pdf` : null,
      uploadedAt: done ? at(-s.ago + 1, 12 + n) : null,
      reason: null,
    };
  });
  const cold = lines.some((l) => PRODUCTS.find((p) => p.sku === l.sku)?.cold === true);
  const po: Po = {
    poId: `PO-${String(3318 - i * 7)}`,
    number: `FX/PO/26-27/${String(9240 - i * 13)}`,
    node: node.name,
    nodeId: node.nodeId,
    status: s.status,
    approvalsDone: s.approvals,
    approvalsNeeded: 2,
    docsReady: s.docs,
    docsNeeded: 4,
    nextBlocker: null,
    match: s.match,
    value: dec(lines.reduce((t, l) => t + num(l.amount), 0)),
    createdAt: at(-s.ago, 10, 15),
    deliveryFrom: at(-s.ago + 4, 9),
    deliveryTo: at(-s.ago + 7, 18),
    coldChain: cold ? '2–8 °C end to end; a data logger travels with the load' : null,
    approver: s.approvals >= 2 ? 'S. Bhaskar, FarmX category manager' : null,
    lines,
    docs,
  };
  po.nextBlocker = blockerOf(po);
  return po;
});
const poRow = ({ deliveryFrom: _f, deliveryTo: _t, coldChain: _c, approver: _a, lines: _l, docs: _d, nodeId: _n, ...row }: Po): PoRow => row;
const poDetail = ({ docs: _d, nodeId: _n, ...detail }: Po): PoDetail => detail;

function matchOf(po: Po): MatchLine[] {
  return po.lines.map((l, n) => {
    const received = po.status === 'RECEIVED' || po.status === 'CLOSED';
    const short = po.match === 'VARIANCE' && n === 0 ? 12 : po.match === 'WITHIN_TOLERANCE' && n === 0 ? 2 : 0;
    const grnQty = received ? l.qty - short : null;
    const invoiceRate = received ? dec(num(l.rate) * (po.match === 'VARIANCE' && n === 1 ? 1.04 : 1)) : null;
    const variance = received && invoiceRate !== null ? dec(l.qty * num(invoiceRate) - (grnQty ?? 0) * num(l.rate)) : null;
    const state: MatchState = !received ? 'WAITING' : short === 0 && invoiceRate === l.rate ? 'MATCHED' : po.match === 'VARIANCE' && n < 2 ? 'VARIANCE' : 'WITHIN_TOLERANCE';
    return { lineId: l.lineId, item: l.item, poQty: l.qty, grnQty, invoiceQty: received ? l.qty : null, poRate: l.rate, invoiceRate, tolerancePct: 2, variance, state };
  });
}

// ── Settlements (V-09a/b) ──

type Run = PayoutRunDetail;
const RUN_DAYS = [1, 4, 8, 11, 15, 18, 22, 25, 29, 32, 36, 39, 43, 46, 50, 53];
export const RUNS: Run[] = RUN_DAYS.map((ago, i) => {
  const gross = r.int(60, 240) * 1000 + r.int(0, 999);
  const deductions = i % 3 === 0 ? r.int(4, 18) * 500 : r.int(0, 3) * 250;
  const tds = Math.round(gross * 0.001);
  const tcs = Math.round(gross * 0.005);
  const status: Run['status'] = i === 0 ? 'SCHEDULED' : i === 1 ? 'PROCESSING' : i === 2 ? 'HELD' : i === 5 ? 'FAILED' : 'PAID';
  const net = gross - deductions - tds - tcs;
  return {
    runId: `PR-${String(2620 - i)}`,
    runDate: i === 0 ? day(1) : day(-ago + 1),
    orders: r.int(30, 140),
    units: r.int(180, 900),
    gross: dec(gross),
    deductions: dec(deductions),
    tds: dec(tds),
    tcs: dec(tcs),
    net: dec(net),
    rail: net > 200000 ? 'RTGS' : 'NEFT',
    status,
    utr: status === 'PAID' ? `HDFCN5${String(2026120400 + i * 7331)}` : null,
    heldReason: status === 'HELD' ? 'Invoice HL/26-27/0187 does not match the run' : null,
    attempts:
      status === 'PAID'
        ? [{ at: at(-ago + 1, 16, 5), status: 'PAID', reason: null }]
        : status === 'FAILED'
          ? [
              { at: at(-ago + 1, 16, 5), status: 'FAILED', reason: 'Beneficiary bank did not answer (NEFT return R03)' },
              { at: at(-ago + 2, 10, 0), status: 'RETRYING', reason: 'Retry on the next working day' },
            ]
          : status === 'PROCESSING'
            ? [{ at: at(-ago + 1, 16, 2), status: 'RETRYING', reason: 'Sent to the bank; waiting for the UTR' }]
            : [],
  };
});
const runRow = ({ attempts: _a, ...row }: Run): PayoutRun => row;
const held = RUNS.find((x) => x.status === 'HELD');

export const INVOICES: TaxInvoice[] = [
  { number: 'HL/26-27/0193', ago: 1, status: 'CHECKING' as const, amount: 142380 },
  { number: 'HL/26-27/0187', ago: 5, status: 'MISMATCH' as const, amount: num(held?.gross) - 270 },
  { number: 'HL/26-27/0181', ago: 9, status: 'MATCHED' as const, amount: 98410 },
  { number: 'HL/26-27/0176', ago: 16, status: 'MATCHED' as const, amount: 187920 },
  { number: 'HL/26-27/0170', ago: 23, status: 'MATCHED' as const, amount: 76540 },
  { number: 'HL/26-27/0164', ago: 30, status: 'MATCHED' as const, amount: 121065 },
].map((x, i) => ({
  invoiceId: `INV-${String(880 - i * 6)}`,
  number: x.number,
  amount: dec(x.amount),
  fileName: `${x.number.replace(/\//g, '-')}.pdf`,
  uploadedAt: at(-x.ago, 15, 30),
  status: x.status,
  mismatch: x.status === 'MISMATCH' ? `Amount ₹${x.amount.toLocaleString('en-IN')} differs from run ${held?.runId ?? ''} (₹${num(held?.gross).toLocaleString('en-IN')})` : null,
  heldRuns: x.status === 'MISMATCH' && held !== undefined ? [held.runId] : [],
}));

const paid = RUNS.filter((x) => x.status === 'PAID');
const sum = (rows: readonly Run[], k: 'gross' | 'net' | 'deductions') => rows.reduce((s, x) => s + num(x[k]), 0);

function statement(m: string): Statement {
  const k = Number(m.slice(5, 7)) + Number(m.slice(0, 4)) * 12;
  const s = seeded(k);
  const sales = s.int(380, 720) * 1000;
  const reversals = s.int(4, 22) * 1000;
  const deductions = s.int(18, 60) * 500;
  const tds = Math.round(sales * 0.001);
  const tcs = Math.round(sales * 0.005);
  const opening = s.int(80, 260) * 1000;
  const payouts = Math.round((sales - reversals - deductions - tds - tcs) * (0.82 + s.next() * 0.12));
  const closing = opening + sales - reversals - deductions - tds - tcs - payouts;
  const top = PRODUCTS.slice(0, 6).map((p, i) => ({ product: p.name, sales: dec(Math.round(sales * [0.24, 0.2, 0.16, 0.12, 0.1, 0.08][i]!)) }));
  return {
    statementId: `ST-${m}`,
    month: m,
    opening: dec(opening),
    sales: dec(sales),
    reversals: dec(reversals),
    deductions: dec(deductions),
    tds: dec(tds),
    tcs: dec(tcs),
    payouts: dec(payouts),
    closing: dec(closing),
    byProduct: top,
    creditNoteId: reversals > 9000 ? `CN-DOC-${m}` : null,
    gstDocumentId: `GST-DOC-${m}`,
  };
}

function deductionsOf(m: string): Deduction[] {
  const s = seeded(Number(m.replace('-', '')));
  const when = (d: number) => {
    const iso = `${m}-${String(d).padStart(2, '0')}T10:00:00.000Z`;
    return new Date(iso).getTime() > Date.now() ? at(-1) : iso;
  };
  const rows: [Deduction['type'], string, number, number][] = [
    ['AD_CHARGES', 'Ad slot P1 Home hero, 3 days', s.int(18, 36) * 500, 4],
    ['AD_CHARGES', 'Ad slot P3 Category banner, 5 days', s.int(8, 20) * 500, 9],
    ['LIQUIDATION_FEES', 'Flash sale fee (Layer Mash Premium)', s.int(4, 12) * 250, 12],
    ['STORAGE', 'Storage after day 150 (2 lots)', s.int(6, 30) * 100, 18],
    ['OTHER', 'Return freight, damage incident', s.int(4, 12) * 100, 23],
  ];
  return rows.map(([type, label, amount, d], i) => ({
    deductionId: `DED-${m}-${String(i + 1)}`,
    type,
    label,
    amount: dec(amount),
    gst: dec(amount * 0.18),
    at: when(d),
    documentId: type === 'OTHER' ? null : `GST-${m}-${String(i + 1)}`,
  }));
}

export const SETTLEMENT = {
  settledToday: () => sum(paid.slice(0, 1), 'net'),
  inTodaysRun: () => sum(RUNS.filter((x) => x.status === 'SCHEDULED'), 'net'),
  deductions: () => sum(RUNS.slice(0, 6), 'deductions'),
  next: () => RUNS.find((x) => x.status === 'SCHEDULED'),
};

/** A draft quotation from an accepted replenishment suggestion (V-11, API #96). */
export function draftFromSuggestion(sku: string, qty: number) {
  const p = PRODUCTS.find((x) => x.sku === sku) ?? (PRODUCTS[0] as Product);
  const lines = [lineOf(p, 0, qty)];
  const q: Quotation = {
    quotationId: newId('QT'),
    number: `QTN/26-27/${String(200 + QUOTATIONS.length).padStart(4, '0')}`,
    source: 'FORECAST',
    lineCount: 1,
    value: valueOf(lines),
    status: 'DRAFT',
    submittedAt: null,
    lines,
    ladders: LADDERS,
    note: null,
    createdAt: nowIso(),
  };
  QUOTATIONS.unshift(q);
  return q.quotationId;
}

export const money: Handlers = {
  getVendorRateCard: (): RateCardLine[] => RATES,
  getVendorQuotations: (input) => list(QUOTATIONS.map((q) => ({ ...quotationRow(q), createdAt: q.createdAt })), input, 'createdAt'),
  getVendorQuotationsById: ({ params }): QuotationDetail => quotationDetail(find(QUOTATIONS, (q) => q.quotationId === params.id, 'Quotation')),
  postVendorQuotations: ({ body }): QuotationRow => {
    const forecast = body.source !== 'MANUAL';
    const lines = PRODUCTS.filter((_, i) => i % 3 === 0).map((p, n) => lineOf(p, n, forecast ? r.int(8, 36) * 10 : null));
    const q: Quotation = {
      quotationId: newId('QT'),
      number: `QTN/26-27/${String(200 + QUOTATIONS.length).padStart(4, '0')}`,
      source: forecast ? 'FORECAST' : 'MANUAL',
      lineCount: lines.length,
      value: valueOf(lines),
      status: 'DRAFT',
      submittedAt: null,
      lines,
      ladders: LADDERS,
      note: null,
      createdAt: nowIso(),
    };
    QUOTATIONS.unshift(q);
    return quotationRow(q);
  },
  patchVendorQuotationsById: ({ params, body }): QuotationDetail => {
    const q = find(QUOTATIONS, (x) => x.quotationId === params.id, 'Quotation');
    if (q.status !== 'DRAFT' && q.status !== 'RETURNED') refuse('Only a draft or returned quotation can change.', 'CONFLICT');
    const changes = (body.lines ?? []) as Pick<QuotationLine, 'lineId' | 'quantity' | 'saleOrReturn' | 'ladder' | 'state'>[];
    q.lines = q.lines.map((l) => {
      const c = changes.find((x) => x.lineId === l.lineId);
      return c === undefined ? l : { ...l, quantity: Number(c.quantity), saleOrReturn: c.saleOrReturn, ladder: c.ladder, state: c.state };
    });
    q.lineCount = q.lines.filter((l) => l.state !== 'REMOVED').length;
    q.value = valueOf(q.lines);
    return quotationDetail(q);
  },
  postVendorQuotationsByIdSubmit: ({ params }) => {
    const q = find(QUOTATIONS, (x) => x.quotationId === params.id, 'Quotation');
    if (q.status !== 'DRAFT' && q.status !== 'RETURNED') refuse('This quotation was already submitted.', 'CONFLICT');
    if (q.lines.every((l) => l.state === 'REMOVED' || l.quantity <= 0)) refuse('Add at least one line with a quantity.');
    q.status = 'SUBMITTED';
    q.submittedAt = nowIso();
    q.note = null;
    return quotationRow(q);
  },

  getVendorPurchaseOrders: (input) =>
    list(
      POS.map((po) => ({ ...poRow(po), nodeId: po.nodeId })),
      { ...input, query: { ...input.query, nodeId: input.query.node, node: undefined } },
      'createdAt',
    ),
  getVendorPurchaseOrdersById: ({ params }): PoDetail => poDetail(find(POS, (x) => x.poId === params.id, 'Purchase order')),
  getVendorPurchaseOrdersByIdDocuments: ({ params }): PoDocument[] => find(POS, (x) => x.poId === params.id, 'Purchase order').docs,
  postVendorPurchaseOrdersByIdDocuments: ({ params, body }) => {
    const po = find(POS, (x) => x.poId === params.id, 'Purchase order');
    const doc = find(po.docs, (d) => d.type === body.type, 'Document type');
    const file = body.file instanceof File ? body.file : null;
    doc.status = 'UPLOADED';
    doc.fileName = file?.name ?? `${String(body.type).toLowerCase()}.pdf`;
    doc.uploadedAt = nowIso();
    doc.reason = null;
    po.docsReady = po.docs.filter((d) => d.status === 'UPLOADED' || d.status === 'ACCEPTED').length;
    po.nextBlocker = blockerOf(po);
    return doc;
  },
  postVendorPurchaseOrdersByIdDispatch: ({ params, body }) => {
    const po = find(POS, (x) => x.poId === params.id, 'Purchase order');
    if (po.status !== 'APPROVED') refuse('Only an approved order can be dispatched.', 'CONFLICT');
    if (po.docsReady < po.docsNeeded) refuse('Upload every document before you dispatch.', 'DOCUMENTS_MISSING');
    if (String(body.vehicleNo ?? '').trim() === '') refuse('Vehicle number is required.');
    po.status = 'DISPATCHED';
    po.nextBlocker = null;
    return { poId: po.poId, status: po.status };
  },
  getVendorPurchaseOrdersByIdThreeWayMatch: ({ params }): MatchLine[] => matchOf(find(POS, (x) => x.poId === params.id, 'Purchase order')),

  getVendorSettlementsSummary: (): SettlementSummary => {
    const next = SETTLEMENT.next();
    return {
      settled: dec(sum(paid, 'net')),
      pending: dec(sum(RUNS.filter((x) => x.status === 'SCHEDULED' || x.status === 'HELD' || x.status === 'FAILED'), 'net')),
      inTransit: dec(sum(RUNS.filter((x) => x.status === 'PROCESSING'), 'net')),
      creditNotes: dec(12480),
      deductions: dec(sum(RUNS, 'deductions')),
      nextPayout: next === undefined ? null : { date: next.runDate, amount: next.net, rail: next.rail, accountMasked: COMPANY.bank },
    };
  },
  getVendorSettlementsPayoutRuns: (input) => list(RUNS.map(runRow), input, 'runDate'),
  getVendorSettlementsPayoutRunsById: ({ params }): PayoutRunDetail => find(RUNS, (x) => x.runId === params.id, 'Payout run'),
  getVendorSettlementsInvoices: (input) => list(INVOICES, input, 'uploadedAt'),
  postVendorSettlementsInvoices: ({ body }) => {
    const number = String(body.number ?? '').trim();
    const amount = num(String(body.amount ?? ''));
    if (number === '' || !(amount > 0)) refuse('Invoice number and amount are required.');
    const fixes = held !== undefined && held.status === 'HELD' && Math.abs(amount - num(held.gross)) < 1;
    const invoice: TaxInvoice = {
      invoiceId: newId('INV'),
      number,
      amount: dec(amount),
      fileName: body.file instanceof File ? body.file.name : `${number}.pdf`,
      uploadedAt: nowIso(),
      status: fixes ? 'MATCHED' : 'CHECKING',
      mismatch: null,
      heldRuns: [],
    };
    INVOICES.unshift(invoice);
    if (fixes && held !== undefined) {
      held.status = 'SCHEDULED';
      held.heldReason = null;
      held.runDate = day(1);
    }
    return invoice;
  },
  getVendorSettlementsStatement: ({ query }): Statement => statement(String(query.month ?? month(-1))),
  getVendorSettlementsDeductions: ({ query }): Deduction[] => deductionsOf(String(query.month ?? month(0))),
  getVendorSettlementsDocumentsById: ({ params }) => {
    const id = params.id ?? 'document';
    return pdfFile(`farmx-${id}`, `FarmX settlement document ${id}`, [
      `Vendor: ${COMPANY.name} (GSTIN ${COMPANY.gstin})`,
      `Node: ${nodeById('N-HYD').name}`,
      `Issued: ${day(0)}`,
      'Amounts in Rs; see the statement for the line detail.',
    ]);
  },
};
