import type {
  ComboSuggestion,
  Day180Choice,
  Day180Detail,
  Day180Lot,
  FlaggedBatch,
  LadderCategory,
  LiqTool,
  LiquidationReport,
  PoolPreview,
  ProgrammeCreated,
  ProgrammeDetail,
  ProgrammeState,
  Simulation,
  YearEndPeriod,
} from '@/features/liquidation/types';

import { at, day, dec, find, list, newId, num, pdfFile, refuse, round, type Handlers } from '../kit';
import { BATCHES, CATEGORIES, COMPANY, PRODUCTS, ageOf, daysLeftOf, districtLabel, isFlagged, ladderTierOf, nodeById, productBySku, unsoldOf, type Batch } from '../world';

const FEE_PCT = 8;
const r2 = (n: number) => Math.round(n * 100) / 100;
const productOf = (b: Batch) => productBySku(b.sku);
const writeOffOf = (b: Batch) => {
  const d = daysLeftOf(b);
  return d < 0 ? unsoldOf(b) * b.cost : Math.max(0, unsoldOf(b) - b.weeklyOfftake * (d / 7)) * b.cost;
};

// ── Ladder (V-22): guardrails come from the agreement ──

const LADDER: LadderCategory[] = CATEGORIES.filter((c) => c.code !== 'EQUIPMENT').map((c) => ({
  category: c.code,
  label: c.label,
  tiers: [
    { tier: 1, daysToExpiry: 90, discountPct: c.code === 'VACCINE' ? 15 : 10, minPct: 5, maxPct: 20 },
    { tier: 2, daysToExpiry: 60, discountPct: c.code === 'VACCINE' ? 25 : 20, minPct: 10, maxPct: 30 },
    { tier: 3, daysToExpiry: 30, discountPct: c.code === 'MEDICINE' ? 30 : 35, minPct: 20, maxPct: c.code === 'MEDICINE' ? 40 : 50 },
  ],
  pendingApproval: c.code === 'MEDICINE',
}));
const guardrailOf = (category: string, tier: number) => {
  const tiers = LADDER.find((l) => l.category === category)?.tiers ?? [];
  return tiers.find((t) => t.tier === Math.max(1, Math.min(3, tier))) ?? { tier: 1, daysToExpiry: 90, discountPct: 10, minPct: 0, maxPct: 50 };
};

// ── Flagged batches (V-22): two clocks per batch ──

const toolFor = (b: Batch): LiqTool | null => {
  const t = ladderTierOf(b);
  if (t === 4) return null;
  if (ageOf(b) >= 165) return 'DAY_180';
  if (t === 3) return 'FLASH_SALE';
  if (t === 2) return b.weeklyOfftake < 6 ? 'COMBO' : 'FLASH_SALE';
  if (t === 1) return b.category === 'FEED' || b.category === 'HEALTH' ? 'BXGY' : 'TERRITORY_EVENT';
  return 'YEAR_END';
};
const nextTierOn = (b: Batch): string | null => {
  const d = daysLeftOf(b);
  const edge = [90, 60, 30, 0].find((e) => d > e);
  return edge !== undefined && d - edge <= 7 ? day(d - edge) : null;
};
export const flagged = (): FlaggedBatch[] =>
  BATCHES.filter(isFlagged)
    .map((b) => {
      const t = ladderTierOf(b);
      return {
        batchId: b.batchId,
        batch: b.batch,
        sku: b.sku,
        item: productOf(b).name,
        pack: productOf(b).pack,
        category: b.category,
        units: unsoldOf(b),
        daysToExpiry: daysLeftOf(b),
        daysSinceReceipt: ageOf(b),
        offtakePerWeek: b.weeklyOfftake,
        tier: (t >= 3 ? 3 : t) as FlaggedBatch['tier'],
        projectedWriteOff: dec(writeOffOf(b)),
        recommendedTool: toolFor(b),
        locked: t === 4 ? ('EXPIRED' as const) : null,
        nextTierOn: t === 4 ? null : nextTierOn(b),
      };
    })
    .sort((x, y) => x.daysToExpiry - y.daysToExpiry);
const flaggedById = (id: unknown) => find(flagged(), (f) => f.batchId === id, 'Batch');
const open = () => flagged().filter((f) => f.locked === null);

// ── Programmes (V-22 to V-25) ──

const pick = (i: number) => {
  const all = open();
  return all[i % Math.max(1, all.length)];
};
const programme = (id: string, name: string, tool: LiqTool, state: ProgrammeState, from: number, to: number, sold: number, picked: (FlaggedBatch | undefined)[], extra: Partial<ProgrammeDetail> = {}): ProgrammeDetail => ({
  programmeId: id,
  name,
  tool,
  state,
  from: day(from),
  to: day(to),
  unitsSold: sold,
  batches: picked.filter((f) => f !== undefined).map((f) => ({ batch: f.batch, item: f.item, units: f.units })),
  discountPct: null,
  territories: [],
  approver: null,
  note: null,
  ...extra,
});
const PROGRAMMES: ProgrammeDetail[] = [
  programme('PRG-0471', `Flash sale: ${pick(0)?.item ?? 'near-expiry stock'}`, 'FLASH_SALE', 'LIVE', -2, 3, 64, [pick(0)], { discountPct: 20, territories: ['Warangal', 'Karimnagar'] }),
  programme('PRG-0468', `Combo: ${pick(1)?.item ?? 'slow item'} with a best seller`, 'COMBO', 'SCHEDULED', 2, 16, 0, [pick(1)], { discountPct: 12 }),
  programme('PRG-0466', `Buy 10 get 1: ${pick(2)?.item ?? 'feed'}`, 'BXGY', 'LIVE', -6, 8, 41, [pick(2)], { discountPct: 9, territories: ['Hyderabad', 'Rangareddy'] }),
  programme('PRG-0463', 'Territory event: Krishna and Guntur', 'TERRITORY_EVENT', 'PENDING_APPROVAL', 9, 15, 0, [pick(3), pick(4)], { discountPct: 18, territories: ['Krishna', 'Guntur'], approver: 'FarmX regional manager, Andhra Pradesh' }),
  programme('PRG-0459', 'Calendar year-end clearance', 'YEAR_END', 'PAUSED', -1, 26, 12, [pick(5)], { discountPct: 15, note: 'Paused by you. Resume to put the prices back on.' }),
  programme('PRG-0452', `Flash sale: ${pick(6)?.item ?? 'vaccine'}`, 'FLASH_SALE', 'ENDED', -30, -23, 118, [pick(6)], { discountPct: 25 }),
  programme('PRG-0448', 'Tier 3 at 45%: medicines', 'FLASH_SALE', 'REJECTED', -18, -11, 0, [pick(7)], { discountPct: 45, approver: 'Category Manager, Poultry Health', note: 'Above the 40% guardrail for medicines in your agreement.' }),
];
const prog = (id: string | undefined) => find(PROGRAMMES, (p) => p.programmeId === id, 'Programme');
const row = ({ batches: _b, discountPct: _d, territories: _t, approver: _a, note: _n, ...r }: ProgrammeDetail) => r;
const created = (p: ProgrammeDetail): ProgrammeCreated => {
  PROGRAMMES.unshift(p);
  return { programmeId: p.programmeId, state: p.state, approver: p.approver };
};

// ── Economics (V-23 to V-24b) ──

const money = (farmerPrice: number, floor: number, inside: boolean, separately: Simulation['separately'] = null): Simulation => {
  const fee = r2((farmerPrice * FEE_PCT) / 100);
  const receipt = r2(farmerPrice - fee);
  return { farmerPrice: dec(farmerPrice), farmxFee: dec(fee), floor: dec(floor), vendorReceipt: dec(receipt), belowFloor: receipt < floor, insideGuardrail: inside, separately };
};
function simulate(body: Record<string, unknown>): Simulation {
  if (body.tool === 'COMBO') {
    const items = (body.items ?? []) as { batchId?: string; sku?: string; qty: number }[];
    const lines = items.map((i) => {
      const p = i.batchId !== undefined ? productBySku(flaggedById(i.batchId).sku) : productBySku(String(i.sku));
      return { price: p.price, cost: p.cost, qty: Number(i.qty) || 0 };
    });
    const separate = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const comboPrice = num(body.comboPrice as string);
    const off = separate === 0 ? 0 : (1 - comboPrice / separate) * 100;
    return money(comboPrice, r2(lines.reduce((s, l) => s + l.cost * l.qty, 0) * 0.6), off > 0 && off <= 40, { farmerPrice: dec(separate), vendorReceipt: dec(r2(separate * (1 - FEE_PCT / 100))) });
  }
  const f = flaggedById(body.batchId);
  const p = productBySku(f.sku);
  const price = p.price;
  const cost = p.cost;
  if (body.tool === 'BXGY') {
    const buy = Number(body.buy) || 0;
    const free = Number(body.free) || 0;
    const off = buy + free === 0 ? 0 : (free / (buy + free)) * 100;
    return money(r2(price * buy), r2(cost * (buy + free) * 0.6), off <= guardrailOf(f.category, f.tier).maxPct, { farmerPrice: dec(price * (buy + free)), vendorReceipt: dec(r2(price * (buy + free) * (1 - FEE_PCT / 100))) });
  }
  const pct = Number(body.discountPct) || 0;
  const g = guardrailOf(f.category, f.tier);
  return money(r2(price * (1 - pct / 100)), r2(cost * 0.6), pct >= (f.tier === 0 ? 0 : g.minPct) && pct <= g.maxPct);
}

// ── Year-end (V-25b) and day 180 (V-26a) ──

const YEAR = new Date().getFullYear();
const FY_END = new Date().getMonth() >= 3 ? YEAR + 1 : YEAR;
const topSkus = () => {
  const by = new Map<string, number>();
  for (const f of open()) by.set(f.sku, (by.get(f.sku) ?? 0) + f.units);
  return [...by.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([sku, units]) => {
      const p = productBySku(sku);
      return { sku, item: p.name, pack: p.pack, units, stackingCapPct: p.category === 'MEDICINE' ? 10 : 15 };
    });
};
const flaggedValue = () => dec(BATCHES.filter(isFlagged).reduce((s, b) => s + unsoldOf(b) * b.cost, 0));
const PERIODS: Omit<YearEndPeriod, 'flaggedStockValue' | 'skus'>[] = [
  { periodId: `YE-CY-${String(YEAR)}`, label: `Calendar year end ${String(YEAR)}`, kind: 'CALENDAR', from: `${String(YEAR)}-12-20`, to: `${String(YEAR)}-12-31`, state: 'OPEN', planBy: `${String(YEAR)}-12-12` },
  { periodId: `YE-SK-${String(YEAR + 1)}`, label: `Sankranti clearance ${String(YEAR + 1)}`, kind: 'CALENDAR', from: `${String(YEAR + 1)}-01-08`, to: `${String(YEAR + 1)}-01-15`, state: 'BOOKED', planBy: `${String(YEAR)}-12-28` },
  { periodId: `YE-FY-${String(FY_END)}`, label: `Financial year end ${String(FY_END - 1)}-${String(FY_END % 100).padStart(2, '0')}`, kind: 'FISCAL', from: `${String(FY_END)}-03-15`, to: `${String(FY_END)}-03-31`, state: 'OPEN', planBy: `${String(FY_END)}-03-01` },
];

const OPTIONS = (units: number, node: string): Day180Detail['options'] => [
  { choice: 'RETURN', fee: dec(1500 + units * 6), detail: `Freight from ${node} to your warehouse. The return proposal, debit note and e-way bill are made for you.` },
  { choice: 'EXTEND', fee: dec(r2(units * 0.6 * 30)), detail: 'Stays on sale 30 more days. Storage is ₹0.60 per unit per day from the end of grace.' },
  { choice: 'DESTROY', fee: dec(2500 + units * 4), detail: 'Destroyed by an authorised agency. The certificate reaches you within 5 working days.' },
];
const doc = (title: string, lot: Day180Lot, choice: Day180Choice) =>
  URL.createObjectURL((pdfFile(title.toLowerCase().replace(/\s+/g, '-'), title, [`${COMPANY.name}`, `Lot ${lot.lotId}: ${lot.item}, batch ${lot.batch}`, `${String(lot.units)} units`, `Decision: ${choice.toLowerCase()}`]).data as Blob));
const LOTS: (Day180Lot & { node: string })[] = BATCHES.filter((b) => unsoldOf(b) > 0 && ageOf(b) >= 150)
  .sort((a, b) => ageOf(b) - ageOf(a))
  .map((b, i) => ({
    lotId: `LOT-${b.batchId.slice(3)}`,
    item: b.item,
    batch: b.batch,
    units: unsoldOf(b),
    receivedAt: b.receivedAt,
    graceEndsAt: at(187 - ageOf(b), 18),
    decision: i === 1 ? ('EXTEND' as const) : null,
    node: nodeById(b.nodeId).name,
  }));
const DOCS = new Map<string, Day180Detail['documents']>();
const detailOf = (lot: (typeof LOTS)[number]): Day180Detail => {
  const { node, ...l } = lot;
  return {
    ...l,
    options: OPTIONS(l.units, node),
    storagePerDay: dec(r2(l.units * 0.6)),
    documents: DOCS.get(l.lotId) ?? [
      { kind: 'RETURN_PROPOSAL', url: null },
      { kind: 'DEBIT_NOTE', url: null },
      { kind: 'EWAY_BILL', url: null },
    ],
  };
};

// ── District → node that serves it (territory events) ──

const nodeFor = (district: string): string => (district.startsWith('AP-') ? 'N-VJA' : ['TG-WGL', 'TG-KRN', 'TG-SDP'].includes(district) ? 'N-WGL' : 'N-HYD');

export const liquidation: Handlers = {
  getVendorLiquidationBatches: (input) => {
    const q = input.query;
    let rows = flagged();
    if (q.locked === 'NONE') rows = rows.filter((r) => r.locked === null);
    if (q.nextTierWithinDays !== undefined) rows = rows.filter((r) => r.nextTierOn !== null);
    return list(rows, { ...input, query: { recommendedTool: q.tool, tier: q.tier, q: q.q, limit: q.limit, cursor: q.cursor } });
  },
  getVendorLiquidationLadder: () => LADDER,
  putVendorLiquidationLadder: ({ body }) => {
    const next = (body.categories ?? []) as { category: string; tiers: { tier: 1 | 2 | 3; daysToExpiry: number; discountPct: number }[] }[];
    for (const c of next) {
      const have = find(LADDER, (l) => l.category === c.category, 'Category');
      for (const t of c.tiers) {
        const g = find(have.tiers, (x) => x.tier === t.tier, 'Tier');
        if (t.discountPct < g.minPct || t.discountPct > g.maxPct) refuse(`${have.label} tier ${String(t.tier)}: the agreement allows ${String(g.minPct)}% to ${String(g.maxPct)}%.`, 'GUARDRAIL');
      }
    }
    const waiting: string[] = [];
    for (const c of next) {
      const have = find(LADDER, (l) => l.category === c.category, 'Category');
      for (const t of c.tiers) {
        const g = find(have.tiers, (x) => x.tier === t.tier, 'Tier');
        if (t.tier === 3 && t.discountPct !== g.discountPct) {
          have.pendingApproval = true;
          waiting.push(have.label);
        }
        g.daysToExpiry = t.daysToExpiry;
        g.discountPct = t.discountPct;
      }
    }
    return { pendingApproval: waiting };
  },
  getVendorLiquidationProgrammes: (input) => list(PROGRAMMES.map(row), input, 'from'),
  getVendorLiquidationProgrammesById: ({ params }) => prog(params.id),
  postVendorLiquidationProgrammesByIdPause: ({ params }) => {
    const p = prog(params.id);
    if (p.state !== 'LIVE' && p.state !== 'SCHEDULED') refuse('Only a live or scheduled programme can pause.', 'CONFLICT');
    p.state = 'PAUSED';
    p.note = 'Paused by you. Resume to put the prices back on.';
    return { programmeId: p.programmeId, state: p.state };
  },
  postVendorLiquidationProgrammesByIdResume: ({ params }) => {
    const p = prog(params.id);
    if (p.state !== 'PAUSED') refuse('Only a paused programme can resume.', 'CONFLICT');
    if (p.to < day(0)) refuse('The programme dates have passed.', 'CONFLICT');
    p.state = p.from > day(0) ? 'SCHEDULED' : 'LIVE';
    p.note = null;
    return { programmeId: p.programmeId, state: p.state };
  },
  postVendorLiquidationSimulate: ({ body }) => simulate(body),
  postVendorLiquidationFlashSales: ({ body }) => {
    const f = flaggedById(body.batchId);
    if (f.locked !== null) refuse('Expired stock cannot go on sale.', 'BATCH_LOCKED');
    const s = simulate({ tool: 'FLASH_SALE', batchId: f.batchId, discountPct: body.discountPct });
    if (s.belowFloor) refuse('Your receipt would fall below the floor price.', 'BELOW_FLOOR');
    const from = String(body.from ?? day(1));
    const needsOk = !s.insideGuardrail;
    return created(
      programme(newId('PRG'), `Flash sale: ${f.item}`, 'FLASH_SALE', needsOk ? 'PENDING_APPROVAL' : from <= day(0) ? 'LIVE' : 'SCHEDULED', 0, 0, 0, [f], {
        from,
        to: String(body.to ?? day(7)),
        discountPct: Number(body.discountPct) || 0,
        territories: typeof body.territory === 'string' ? [districtLabel(body.territory)] : [],
        approver: needsOk ? 'Category Manager' : null,
        note: needsOk ? 'Outside the ladder guardrail: the Category Manager approves within 1 working day.' : null,
      }),
    );
  },
  getVendorLiquidationCombosSuggestions: (): ComboSuggestion[] => {
    const slow = open().filter((f) => f.tier >= 1).sort((a, b) => a.offtakePerWeek - b.offtakePerWeek);
    const fast = [...PRODUCTS].filter((p) => p.category === 'FEED' || p.category === 'HEALTH').sort((a, b) => b.price - a.price);
    return slow.slice(0, 4).map((s, i) => {
      const f = fast.find((p) => p.sku !== s.sku && (i % 2 === 0 ? p.category === 'FEED' : p.category === 'HEALTH')) ?? (fast[0] as (typeof PRODUCTS)[number]);
      return {
        suggestionId: `CMB-${s.batchId}-${f.code}`,
        slow: { batchId: s.batchId, item: s.item, pack: s.pack, daysToExpiry: s.daysToExpiry, price: dec(productBySku(s.sku).price) },
        fast: { sku: f.sku, item: f.name, pack: f.pack, offtakePerWeek: 30 + ((i * 17) % 40), price: dec(f.price) },
      };
    });
  },
  postVendorLiquidationCombos: ({ body }) => {
    const s = simulate({ tool: 'COMBO', items: body.items, comboPrice: body.comboPrice });
    if (s.belowFloor) refuse('Your receipt would fall below the floor price.', 'BELOW_FLOOR');
    if (!s.insideGuardrail) refuse('A combo may cut at most 40% from the separate price.', 'GUARDRAIL');
    const slowId = ((body.items ?? []) as { batchId?: string }[]).find((i) => i.batchId !== undefined)?.batchId;
    const f = flaggedById(slowId);
    return created(programme(newId('PRG'), `Combo: ${f.item} with a best seller`, 'COMBO', 'SCHEDULED', 1, 15, 0, [f], { discountPct: Math.round((1 - num(s.farmerPrice) / num(s.separately?.farmerPrice ?? s.farmerPrice)) * 100) }));
  },
  postVendorLiquidationBxgy: ({ body }) => {
    const f = flaggedById(body.batchId);
    const s = simulate({ tool: 'BXGY', batchId: f.batchId, buy: body.buy, free: body.free });
    if (s.belowFloor) refuse('Your receipt would fall below the floor price.', 'BELOW_FLOOR');
    const buy = Number(body.buy) || 0;
    const free = Number(body.free) || 0;
    return created(
      programme(newId('PRG'), `Buy ${String(buy)} get ${String(free)}: ${f.item}`, 'BXGY', s.insideGuardrail ? 'SCHEDULED' : 'PENDING_APPROVAL', 1, 14, 0, [f], {
        discountPct: Math.round((free / Math.max(1, buy + free)) * 100),
        approver: s.insideGuardrail ? null : 'Category Manager',
        note: `Up to ${String(Number(body.perFarmCap) || 1)} offer(s) per farm.`,
      }),
    );
  },
  postVendorLiquidationTerritoryEventsPoolPreview: ({ body }): PoolPreview => {
    const districts = (body.districts ?? []) as string[];
    const nodes = new Set(districts.map(nodeFor));
    const rows = open()
      .filter((f) => nodes.has(BATCHES.find((b) => b.batchId === f.batchId)?.nodeId ?? ''))
      .map((f) => ({ batchId: f.batchId, item: f.item, batch: f.batch, units: f.units, valueAtEventPrice: dec(r2(f.units * (productBySku(f.sku).price) * 0.8)) }));
    const total = rows.reduce((s, r) => s + num(r.valueAtEventPrice), 0);
    return { rows, totalValue: dec(total), vendorFundedCost: dec(r2(total * 0.25)) };
  },
  postVendorLiquidationTerritoryEvents: ({ body }) => {
    const districts = (body.districts ?? []) as string[];
    if (districts.length === 0) refuse('Pick at least one district.');
    const names = districts.map(districtLabel);
    const picked = open().filter((f) => new Set(districts.map(nodeFor)).has(BATCHES.find((b) => b.batchId === f.batchId)?.nodeId ?? ''));
    return created(
      programme(newId('PRG'), `Territory event: ${names.slice(0, 2).join(' and ')}${names.length > 2 ? ` +${String(names.length - 2)}` : ''}`, 'TERRITORY_EVENT', 'PENDING_APPROVAL', 0, 0, 0, picked.slice(0, 6), {
        from: String(body.from ?? day(7)),
        to: String(body.to ?? day(13)),
        discountPct: 20,
        territories: names,
        approver: 'FarmX regional manager',
        note: body.promoteP6 === true ? 'Promoted on the order-confirmed card (P6) during the event.' : null,
      }),
    );
  },
  getVendorLiquidationYearEndCalendar: (): YearEndPeriod[] => PERIODS.map((p) => ({ ...p, flaggedStockValue: flaggedValue(), skus: topSkus() })),
  postVendorLiquidationYearEndSales: ({ body }) => {
    const period = find(PERIODS, (p) => p.periodId === body.periodId, 'Period');
    if (period.state !== 'OPEN') refuse('This period is already booked.', 'CONFLICT');
    const skus = (body.skus ?? []) as { sku: string; discountPct: number }[];
    if (skus.length === 0) refuse('Pick at least one SKU.');
    const over = skus.find((s) => s.discountPct > 15);
    if (over !== undefined) refuse(`${productBySku(over.sku).name}: year-end discounts stack up to 15% on top of the ladder.`, 'GUARDRAIL');
    period.state = 'PENDING';
    return created(
      programme(newId('PRG'), `${period.label} sale`, 'YEAR_END', 'PENDING_APPROVAL', 0, 0, 0, [], {
        from: period.from,
        to: period.to,
        discountPct: Math.max(...skus.map((s) => s.discountPct)),
        batches: skus.map((s) => ({ batch: s.sku, item: productBySku(s.sku).name, units: open().filter((f) => f.sku === s.sku).reduce((n, f) => n + f.units, 0) })),
        approver: 'Category Manager',
      }),
    );
  },
  getVendorLiquidationDay180Decisions: (input) => list(LOTS.map(({ node: _n, ...l }) => l), input, 'receivedAt'),
  getVendorLiquidationDay180DecisionsById: ({ params }) => detailOf(find(LOTS, (l) => l.lotId === params.id, 'Lot')),
  postVendorLiquidationDay180DecisionsById: ({ params, body }) => {
    const lot = find(LOTS, (l) => l.lotId === params.id, 'Lot');
    const choice = body.choice as Day180Choice;
    if (!['RETURN', 'EXTEND', 'DESTROY'].includes(choice)) refuse('Pick one of the three options.');
    if (lot.decision !== null) refuse('This lot already has a decision.', 'CONFLICT');
    lot.decision = choice;
    DOCS.set(lot.lotId, [
      { kind: 'RETURN_PROPOSAL', url: choice === 'RETURN' ? doc('Return proposal', lot, choice) : null },
      { kind: 'DEBIT_NOTE', url: doc('Debit note', lot, choice) },
      { kind: 'EWAY_BILL', url: choice === 'RETURN' ? doc('E-way bill', lot, choice) : null },
    ]);
    return detailOf(lot);
  },
  getVendorLiquidationReport: ({ query }): LiquidationReport => {
    const to = typeof query.to === 'string' && query.to !== '' ? Date.parse(query.to) : Date.now();
    const from = typeof query.from === 'string' && query.from !== '' ? Date.parse(query.from) : to - 89 * 86_400_000;
    const f = Math.max(1, Math.round((to - from) / 86_400_000) + 1) / 90;
    const byTool: { tool: LiqTool; value: number }[] = [
      { tool: 'FLASH_SALE', value: 184200 },
      { tool: 'COMBO', value: 62800 },
      { tool: 'BXGY', value: 91400 },
      { tool: 'TERRITORY_EVENT', value: 48600 },
      { tool: 'YEAR_END', value: 23900 },
      { tool: 'DAY_180', value: 12400 },
    ].map((t) => ({ tool: t.tool as LiqTool, value: round(t.value * f, 10) }));
    const value = byTool.reduce((s, t) => s + t.value, 0);
    const fees = [
      { type: `FarmX liquidation fee (${String(FEE_PCT)}%)`, amount: r2((value * FEE_PCT) / 100) },
      { type: 'Storage after day 150', amount: round(6840 * f, 10) },
      { type: 'Return freight', amount: round(4200 * f, 10) },
      { type: 'Certified destruction', amount: round(2650 * f, 10) },
    ];
    return {
      unitsCleared: Math.round(1460 * f),
      valueCleared: dec(value),
      realisedDiscountPct: 17.4,
      writeOffAvoided: dec(round(value * 0.71, 10)),
      fees: dec(fees.reduce((s, x) => s + x.amount, 0)),
      byTool: byTool.map((t) => ({ tool: t.tool, value: dec(t.value) })),
      feeRows: fees.map((x) => ({ type: x.type, amount: dec(x.amount) })),
    };
  },
};
