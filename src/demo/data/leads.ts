import type { AssistedOrder, CallState, Disposition, LeadDetail, LeadDispute, LeadFunnel, LeadRow, LeadStatus } from '@/features/leads/types';

import { at, csvFile, dec, find, inMinutes, list, newId, nowIso, page, pdfFile, refuse, type Handlers } from '../kit';
import { COMPANY, FARMS, PRODUCTS, REPS, districtLabel, nodeById, type Product } from '../world';

const r2 = (n: number) => Math.round(n * 100) / 100;
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const DISPOSITION_LABEL: Record<Disposition, string> = {
  CONVERTED: 'Converted: order placed',
  FOLLOW_UP_BOOKED: 'Follow-up booked',
  NEEDS_SAMPLE: 'Needs a sample',
  NEEDS_VET: 'Needs a vet',
  PRICE_OBJECTION: 'Price objection',
  NOT_REACHABLE: 'Not reachable',
  NOT_A_FIT: 'Not a fit',
};
const band = (birds: number) => (birds < 5000 ? 'Under 5,000 birds' : birds < 10000 ? '5,000 to 10,000 birds' : birds < 25000 ? '10,000 to 25,000 birds' : '25,000+ birds');
const nodeFor = (district: string) => nodeById(district.startsWith('AP-') ? 'N-VJA' : ['TG-WGL', 'TG-KRN', 'TG-SDP'].includes(district) ? 'N-WGL' : 'N-HYD').name;
const ENQUIRY: Record<Product['category'], (p: Product, birds: number) => string> = {
  FEED: (p, birds) => `New flock of ${birds.toLocaleString('en-IN')} birds arrives next week. Wants ${p.name} and asked about the bulk price.`,
  VACCINE: (p) => `Vaccination at day 7 is due. Asked whether ${p.name} reaches the farm in a cold box.`,
  HEALTH: (p) => `Birds panting in the afternoon heat. Wants to know the dose of ${p.name} in drinking water.`,
  MEDICINE: (p) => `Vet suspects a gut infection. Asked for ${p.name} and a follow-up visit.`,
  EQUIPMENT: (p) => `Expanding the shed. Wants a quote for ${p.name} and the delivery time.`,
};

// ── Leads (V-27 to V-28b) ──

type Call = CallState & { startedMs: number };
type Lead = LeadDetail & { district: string; created: string; calls: Call[] };
const PLAN: [LeadStatus, number, number][] = [
  // status, minutes since the lead came in, product index
  ['NEW', 25, 1],
  ['NEW', 70, 4],
  ['ESCALATED', 170, 7],
  ['NEW', 12, 0],
  ['NEW', 95, 9],
  ['ACKNOWLEDGED', 240, 2],
  ['ACKNOWLEDGED', 300, 5],
  ['ACKNOWLEDGED', 1500, 12],
  ['ACKNOWLEDGED', 2900, 3],
  ['CALL_DONE', 2200, 8],
  ['CALL_DONE', 4300, 6],
  ['CALL_DONE', 5800, 10],
  ['CONVERTED', 7300, 1],
  ['CONVERTED', 8800, 0],
  ['CONVERTED', 11600, 4],
  ['CLOSED', 10100, 14],
  ['CLOSED', 13000, 11],
  ['NEW', 40, 13],
];
const LEADS: Lead[] = PLAN.map(([status, ago, pi], i) => {
  const farm = FARMS[(i * 7) % FARMS.length] as (typeof FARMS)[number];
  const p = PRODUCTS[pi % PRODUCTS.length] as Product;
  const rep = status === 'NEW' || status === 'ESCALATED' ? null : REPS.find((r) => (r.districts as readonly string[]).includes(farm.district)) ?? REPS[i % REPS.length] ?? null;
  const created = inMinutes(-ago);
  const due = new Date(new Date(created).getTime() + 120 * 60_000).toISOString();
  const parts = [
    { label: 'Farm size', points: farm.birds >= 25000 ? 30 : farm.birds >= 10000 ? 22 : 14 },
    { label: 'Buying history on FarmX', points: 8 + (hash(farm.farmId) % 18) },
    { label: 'Product match', points: 12 + (hash(p.sku) % 12) },
    { label: 'Asked for a call', points: 15 },
  ];
  const later = (minutes: number) => new Date(new Date(created).getTime() + minutes * 60_000).toISOString();
  const timeline: Lead['timeline'] = [{ at: created, title: 'Lead came in from Book a Sales Call', by: null }];
  if (rep !== null) timeline.push({ at: later(35), title: `Acknowledged and assigned to ${rep.name}`, by: rep.name });
  if (status === 'ESCALATED') timeline.push({ at: due, title: 'Not acknowledged in 2 working hours: escalated to the field manager', by: null });
  if (status === 'CALL_DONE' || status === 'CONVERTED' || status === 'CLOSED') timeline.push({ at: later(90), title: `Call: ${DISPOSITION_LABEL[status === 'CONVERTED' ? 'CONVERTED' : status === 'CLOSED' ? 'NOT_A_FIT' : 'FOLLOW_UP_BOOKED']}`, by: rep?.name ?? null });
  if (status === 'CONVERTED') timeline.push({ at: later(100), title: `Assisted order confirmed by the farmer`, by: rep?.name ?? null });
  return {
    leadId: `LEAD-${String(1041 + i * 3)}`,
    leadNo: `LD-26-${String(1041 + i * 3)}`,
    score: Math.min(98, parts.reduce((s, x) => s + x.points, 0)),
    farmBand: band(farm.birds),
    product: p.name,
    territory: districtLabel(farm.district),
    slot: status === 'NEW' || status === 'ACKNOWLEDGED' || status === 'ESCALATED' ? at(i % 3 === 0 ? 0 : 1, 10 + (i % 7)) : null,
    repId: rep?.repId ?? null,
    rep: rep?.name ?? null,
    status,
    slaDueAt: status === 'NEW' || status === 'ESCALATED' ? due : null,
    enquiry: ENQUIRY[p.category](p, farm.birds),
    scoreParts: parts,
    consent: { calls: i !== 4, recording: i % 4 !== 1, whatsapp: i % 3 !== 2 },
    timeline,
    escalation: [
      { level: 'Assigned rep: 2 working hours', at: due, done: status === 'ESCALATED' },
      { level: 'Field manager: 4 working hours', at: later(240), done: false },
      { level: 'FarmX lead desk: next working day', at: later(1440), done: false },
    ],
    call: null,
    productId: p.itemId,
    pack: p.pack,
    priceTiers: [
      { minQty: 1, price: dec(p.price) },
      { minQty: 10, price: dec(p.price * 0.97) },
      { minQty: 50, price: dec(p.price * 0.94) },
    ],
    district: farm.district,
    created,
    calls: [],
  };
});
const lead = (id: string | undefined) => find(LEADS, (l) => l.leadId === id, 'Lead');

/** The bridge call moves on by itself: dialling, ringing, about 9 seconds connected, ended. */
const callNow = (c: Call): CallState => {
  const s = (Date.now() - c.startedMs) / 1000;
  const state = c.state === 'FAILED' ? 'FAILED' : s < 2 ? 'DIALING' : s < 5 ? 'RINGING' : s < 14 ? 'CONNECTED' : 'ENDED';
  return { callId: c.callId, state, startedAt: s < 5 ? null : new Date(c.startedMs + 5000).toISOString(), endedAt: state === 'ENDED' ? new Date(c.startedMs + 14000).toISOString() : null, dispositionLogged: c.dispositionLogged };
};
const view = ({ district: _d, created: _c, calls, ...l }: Lead): LeadDetail => {
  const last = calls[calls.length - 1];
  return { ...l, call: last === undefined ? null : callNow(last) };
};
const row = (l: Lead): LeadRow => {
  const { leadId, leadNo, score, farmBand, product, territory, slot, repId, rep, status, slaDueAt } = l;
  return { leadId, leadNo, score, farmBand, product, territory, slot, repId, rep, status, slaDueAt };
};
const note = (l: Lead, title: string, by: string | null = 'Demo Vendor Administrator') => l.timeline.push({ at: nowIso(), title, by });

// ── Assisted orders (V-28b) ──

const ORDERS = new Map<string, AssistedOrder & { leadId: string; otpSent: boolean }>();

// ── Disputes (V-29b) ──

const DISPUTES: LeadDispute[] = [
  { disputeId: 'DSP-118', leadNo: 'LD-26-0987', reason: 'Duplicate of an earlier lead', status: 'UNDER_REVIEW', raisedAt: at(-3, 12) },
  { disputeId: 'DSP-112', leadNo: 'LD-26-0954', reason: 'Not a poultry farm', status: 'ACCEPTED', raisedAt: at(-11, 16) },
  { disputeId: 'DSP-104', leadNo: 'LD-26-0921', reason: 'Number does not reach the farm', status: 'REJECTED', raisedAt: at(-19, 10) },
];
const REASON: Record<string, string> = {
  NOT_A_FARM: 'Not a poultry farm',
  DUPLICATE: 'Duplicate of an earlier lead',
  WRONG_NUMBER: 'Number does not reach the farm',
  OUTSIDE_TERRITORY: 'Outside our territory',
  NO_INTENT: 'Farm did not ask for us',
};
let digest = false;

export const leads: Handlers = {
  getVendorLeads: (input) => {
    const { status, repId, productId, territory, q } = input.query;
    const needle = typeof q === 'string' ? q.toLowerCase() : '';
    const rows = LEADS.filter(
      (l) =>
        (status === undefined || l.status === status) &&
        (repId === undefined || l.repId === repId) &&
        (productId === undefined || l.productId === productId) &&
        (territory === undefined || l.district === territory) &&
        (needle === '' || `${l.leadNo} ${l.product} ${l.territory} ${l.rep ?? ''}`.toLowerCase().includes(needle)),
    ).sort((a, b) => b.score - a.score || (a.slot ?? '').localeCompare(b.slot ?? ''));
    return page(rows.map(row), input);
  },
  getVendorLeadsById: ({ params }) => view(lead(params.id)),
  postVendorLeadsByIdAcknowledge: ({ params }) => {
    const l = lead(params.id);
    if (l.status !== 'NEW' && l.status !== 'ESCALATED') refuse('This lead is already acknowledged.', 'CONFLICT');
    l.status = 'ACKNOWLEDGED';
    l.slaDueAt = null;
    l.escalation = l.escalation.map((e) => ({ ...e, done: false }));
    note(l, 'Acknowledged');
    return row(l);
  },
  postVendorLeadsByIdAssign: ({ params, body }) => {
    const l = lead(params.id);
    const rep = find(REPS, (r) => r.repId === body.repId, 'Rep');
    l.repId = rep.repId;
    l.rep = rep.name;
    if (l.status === 'NEW' || l.status === 'ESCALATED') {
      l.status = 'ACKNOWLEDGED';
      l.slaDueAt = null;
    }
    note(l, `Assigned to ${rep.name}`);
    return row(l);
  },
  postVendorLeadsByIdCalls: ({ params }): CallState => {
    const l = lead(params.id);
    if (!l.consent.calls) refuse('The farmer has not agreed to calls.', 'NO_CONSENT');
    const last = l.calls[l.calls.length - 1];
    if (last !== undefined && ['DIALING', 'RINGING', 'CONNECTED'].includes(callNow(last).state)) refuse('A call is already running.', 'CONFLICT');
    const c: Call = { callId: newId('CALL'), state: 'DIALING', startedAt: null, endedAt: null, dispositionLogged: false, startedMs: Date.now() };
    l.calls.push(c);
    note(l, 'Bridged call started (farmer’s number stays masked)');
    return callNow(c);
  },
  postVendorLeadsByIdDisposition: ({ params, body }) => {
    const l = lead(params.id);
    const c = l.calls.find((x) => x.callId === body.callId) ?? l.calls[l.calls.length - 1];
    if (c === undefined) return refuse('Start the call first.');
    if (callNow(c).state !== 'ENDED' && callNow(c).state !== 'FAILED') refuse('Wait for the call to end.', 'CONFLICT');
    const d = body.disposition as Disposition;
    if (!(d in DISPOSITION_LABEL)) refuse('Pick a disposition.');
    c.dispositionLogged = true;
    l.status = d === 'CONVERTED' ? 'CONVERTED' : d === 'NOT_A_FIT' ? 'CLOSED' : 'CALL_DONE';
    note(l, `Call: ${DISPOSITION_LABEL[d]}${typeof body.notes === 'string' && body.notes !== '' ? ` · ${body.notes}` : ''}`);
    return row(l);
  },
  postVendorLeadsByIdAssistedOrders: ({ params, body }): AssistedOrder => {
    const l = lead(params.id);
    const quantity = Number(body.quantity) || 0;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 5000) refuse('Quantity is a whole number from 1 to 5,000.');
    const tier = [...l.priceTiers].sort((a, b) => b.minQty - a.minQty).find((t) => quantity >= t.minQty) ?? l.priceTiers[0];
    const unit = Number(tier?.price ?? 0);
    const rx = PRODUCTS.find((p) => p.itemId === l.productId)?.category === 'MEDICINE';
    const order = {
      assistedOrderId: newId('AO'),
      quantity,
      unitPrice: dec(unit),
      total: dec(r2(unit * quantity)),
      rxCovered: !rx,
      rxNote: rx ? 'Needs a vet prescription: the FarmX vet desk calls the farmer before dispatch.' : null,
      node: nodeFor(l.district),
      deliveryWindow: l.district.startsWith('AP-') ? 'In 2 to 3 days' : 'Tomorrow, 10 am to 2 pm',
      leadId: l.leadId,
      otpSent: false,
    };
    ORDERS.set(order.assistedOrderId, order);
    const { leadId: _l, otpSent: _o, ...out } = order;
    return out;
  },
  postVendorAssistedOrdersByIdOtp: ({ params }) => {
    const o = ORDERS.get(String(params.id));
    if (o === undefined) return refuse('Build the order again.', 'NOT_FOUND');
    o.otpSent = true;
    return { sentTo: 'the farmer’s registered mobile', expiresIn: 300 };
  },
  postVendorAssistedOrdersByIdConfirm: ({ params, body }) => {
    const o = ORDERS.get(String(params.id));
    if (o === undefined) return refuse('Build the order again.', 'NOT_FOUND');
    if (!o.otpSent) refuse('Send the code to the farmer first.');
    if (!/^\d{6}$/.test(String(body.otp ?? '')) || body.otp === '000000') refuse('That code is wrong. Ask the farmer to read it again.', 'OTP_INVALID');
    const l = lead(o.leadId);
    l.status = 'CONVERTED';
    note(l, `Assisted order confirmed by the farmer: ${String(o.quantity)} × ${l.pack}, ${inr(Number(o.total))}`);
    ORDERS.delete(o.assistedOrderId);
    return { orderNo: `FX-${String(240000 + (hash(o.assistedOrderId) % 9999))}`, total: o.total };
  },
  getVendorLeadsFunnel: ({ query }): LeadFunnel => {
    const f = (typeof query.repId === 'string' ? 0.22 : 1) * (typeof query.territory === 'string' ? 0.12 : 1) * (typeof query.productId === 'string' ? 0.15 : 1);
    const shift = (hash(String(query.month ?? '')) % 15) / 100;
    const received = Math.max(1, Math.round(412 * f * (0.9 + shift)));
    const ack = Math.round(received * 0.86);
    const called = Math.round(received * 0.71);
    const converted = Math.round(received * 0.23);
    return {
      stages: [
        { label: 'Leads received', value: received },
        { label: 'Acknowledged in SLA', value: ack },
        { label: 'Called', value: called },
        { label: 'Converted', value: converted },
      ],
      reps: REPS.filter((r) => typeof query.repId !== 'string' || r.repId === query.repId).map((r, i) => {
        const n = Math.max(1, Math.round((received / (typeof query.repId === 'string' ? 1 : REPS.length)) * (0.8 + (i % 3) * 0.15)));
        const inSla = Math.round(n * (0.94 - i * 0.05));
        return { repId: r.repId, rep: r.name, leads: n, ackInSla: inSla, converted: Math.round(n * (0.27 - i * 0.02)), slaRate: Math.round((inSla / n) * 100) };
      }),
      dispositions: [
        { disposition: 'CONVERTED', share: 23 },
        { disposition: 'FOLLOW_UP_BOOKED', share: 21 },
        { disposition: 'NEEDS_SAMPLE', share: 9 },
        { disposition: 'NEEDS_VET', share: 7 },
        { disposition: 'PRICE_OBJECTION', share: 14 },
        { disposition: 'NOT_REACHABLE', share: 17 },
        { disposition: 'NOT_A_FIT', share: 9 },
      ],
      callTypes: [
        { type: 'Bridged call', count: called },
        { type: 'Missed, called back', count: Math.round(called * 0.18) },
        { type: 'Field visit', count: Math.round(converted * 0.4) },
      ],
    };
  },
  getVendorLeadsExport: ({ query }) => {
    const rows = LEADS.map((l) => ({ lead: l.leadNo, score: l.score, farm: l.farmBand, product: l.product, district: l.territory, rep: l.rep ?? '', status: l.status, slaDueAt: l.slaDueAt ?? '' }));
    const date = String(query.date ?? '');
    if (query.format !== 'PDF') return csvFile(`farmx-leads-${date}`, rows);
    return pdfFile(`farmx-leads-${date}`, `Leads on ${date}`, [
      COMPANY.name,
      `${String(LEADS.filter((l) => l.status === 'NEW').length)} new, ${String(LEADS.filter((l) => l.status === 'ESCALATED').length)} escalated, ${String(LEADS.filter((l) => l.status === 'CONVERTED').length)} converted`,
      ...LEADS.slice(0, 20).map((l) => `${l.leadNo}  score ${String(l.score)}  ${l.product}  ${l.territory}  ${l.status.replace(/_/g, ' ').toLowerCase()}`),
    ]);
  },
  putVendorLeadsDigest: ({ body }) => {
    digest = body.enabled === true;
    return { enabled: digest };
  },
  postVendorLeadsByIdDispute: ({ params, body }) => {
    const l = lead(params.id);
    const reason = REASON[String(body.reasonCode)];
    if (reason === undefined) return refuse('Pick a reason.');
    if (DISPUTES.some((d) => d.leadNo === l.leadNo && (d.status === 'OPEN' || d.status === 'UNDER_REVIEW'))) refuse('This lead already has an open dispute.', 'CONFLICT');
    const d: LeadDispute = { disputeId: newId('DSP'), leadNo: l.leadNo, reason, status: 'OPEN', raisedAt: nowIso() };
    DISPUTES.unshift(d);
    note(l, `Disputed: ${reason}`);
    return d;
  },
  getVendorLeadsDisputes: (input) => list(DISPUTES, input, 'raisedAt'),
};

/** Open leads and the ones past the 2-hour clock, for the dashboard and the menu counts. */
export const leadCounts = () => ({
  open: LEADS.filter((l) => l.status === 'NEW' || l.status === 'ESCALATED' || l.status === 'ACKNOWLEDGED').length,
  late: LEADS.filter((l) => l.slaDueAt !== null && new Date(l.slaDueAt).getTime() < Date.now()).length,
  rows: () => LEADS.filter((l) => l.status === 'NEW' || l.status === 'ESCALATED').map(row),
});

/** Leads for the global search. */
export const leadHits = () => LEADS.map((l) => ({ id: l.leadId, title: l.leadNo, subtitle: `${l.product} · ${l.territory}` }));
