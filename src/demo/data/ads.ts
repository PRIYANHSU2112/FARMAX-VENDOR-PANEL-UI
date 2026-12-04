import type {
  AdsOverview,
  Audience,
  AudienceEstimate,
  BookingDetail,
  BookingRow,
  BookingStatus,
  BrandKit,
  CalendarDay,
  CampaignDetail,
  CreativeDetail,
  CreativeRow,
  Destination,
  EligibleProduct,
  FareQuote,
  Layer,
  LedgerRow,
  Objective,
  PayStart,
  PerfFunnel,
  PerfSummary,
  Placement,
  Precheck,
  RefundQuote,
  Rendition,
  ReviewSummary,
  Template,
  TerritoryPerf,
  Wallet,
} from '@/features/ads/types';
import { hasIndicScript } from '@/features/ads/parts/labels';

import { at, csvFile, day, daysUntil, dec, filtered, find, inMinutes, list, newId, nowIso, num, page, pdfFile, refuse, round, seeded, type Handlers } from '../kit';
import { CATEGORIES, COMPANY, DISTRICTS, PRODUCTS, type Product } from '../world';

const ME = 'Demo Vendor Administrator';
const DESK = 'FarmX ads desk';
const DAY_MS = 86_400_000;
/** Ad wallet balance in rupees: the ledger below moves it. */
let wallet = 0;
const r2 = (n: number) => Math.round(n * 100) / 100;
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const shortDate = (iso: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(`${iso.slice(0, 10)}T12:00:00`));
const HUE: Record<Product['category'], number> = { FEED: 36, VACCINE: 200, HEALTH: 140, MEDICINE: 330, EQUIPMENT: 260 };
const productOf = (id: string | undefined) => PRODUCTS.find((p) => p.itemId === id);
const ADVERTISABLE = PRODUCTS.filter((p) => p.category !== 'MEDICINE');
const ad = (i: number) => ADVERTISABLE[i % ADVERTISABLE.length] as Product;

const svg = (body: string, w = 400, h = 400) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${String(w)}" height="${String(h)}" viewBox="0 0 ${String(w)} ${String(h)}">${body}</svg>`)}`;
const LOGO = svg('<rect width="400" height="400" rx="88" fill="#F6F3EA"/><path d="M110 270c40-120 140-160 190-150-30 30-50 90-60 150" fill="none" stroke="#1F7A3A" stroke-width="30" stroke-linecap="round"/><text x="200" y="345" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="58" font-weight="700" fill="#1F7A3A">HL</text>');
/** A product pack on a transparent background, for the ad canvas. */
const packshot = (p: Product) => {
  const hue = HUE[p.category];
  const word = p.name.split(' ').slice(0, 2).join(' ').replace(/[<>&'"]/g, '');
  return svg(
    `<ellipse cx="200" cy="372" rx="120" ry="16" fill="#000" opacity=".25"/><rect x="90" y="40" width="220" height="320" rx="34" fill="hsl(${String(hue)} 45% 92%)"/><rect x="90" y="160" width="220" height="110" fill="hsl(${String(hue)} 55% 38%)"/><text x="200" y="208" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="26" font-weight="700" fill="#fff">${word}</text><text x="200" y="244" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="18" fill="#fff" opacity=".85">${p.pack.replace(/[<>&]/g, '')}</text><text x="200" y="110" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="30" font-weight="800" fill="hsl(${String(hue)} 55% 30%)">HARVEST LINE</text>`,
  );
};

// ── Placements, fares, seats (V-16) ──

const PLACEMENTS: Placement[] = [
  { placementId: 'PL-P1', code: 'P1', name: 'Home banner', description: 'Top carousel of the FarmX home screen', capacityPerDay: 6, formats: ['1200×628'], baseFare: '1800.00' },
  { placementId: 'PL-P2', code: 'P2', name: 'Category shelf', description: 'First tile on a category shelf', capacityPerDay: 4, formats: ['1080×1080'], baseFare: '1200.00' },
  { placementId: 'PL-P3', code: 'P3', name: 'Search results', description: 'Sponsored row above the search results', capacityPerDay: 5, formats: ['1080×1080'], baseFare: '950.00' },
  { placementId: 'PL-P4', code: 'P4', name: 'Product page', description: '“Farmers also buy” strip on product pages', capacityPerDay: 8, formats: ['1080×1080'], baseFare: '600.00' },
  { placementId: 'PL-P5', code: 'P5', name: 'Shop by Problem', description: 'Featured product on a disease guide', capacityPerDay: 3, formats: ['1200×628'], baseFare: '1400.00' },
  { placementId: 'PL-P6', code: 'P6', name: 'Order confirmed', description: 'Card shown after a farm places an order', capacityPerDay: 10, formats: ['1200×628'], baseFare: '450.00' },
  { placementId: 'PL-P7', code: 'P7', name: 'Push message', description: 'One push to farms that opted in', capacityPerDay: 2, formats: ['1080×1080', '1200×628'], baseFare: '2600.00' },
];
const placement = (id: string | null | undefined) => find(PLACEMENTS, (p) => p.placementId === id, 'Placement');

type Booking = BookingDetail;
const BOOKINGS: Booking[] = [];

function seats(p: Placement, date: string, exceptId?: string) {
  const r = seeded(hash(p.code + date));
  const weekend = [0, 6].includes(new Date(`${date}T12:00:00`).getDay());
  const ours = BOOKINGS.filter((b) => b.bookingId !== exceptId && b.placementId === p.placementId && b.dates.includes(date) && b.status !== 'DRAFT' && b.status !== 'CANCELLED').length;
  const sold = Math.min(p.capacityPerDay, r.int(0, p.capacityPerDay - 1) + (weekend ? 1 : 0) + ours);
  return { sold, capacity: p.capacityPerDay, soldOut: sold >= p.capacityPerDay };
}

/** Reach factor of the audience: 1.0 at 1,200 farms. */
const reach = (farms: number) => r2(0.85 + Math.min(0.5, farms / 8000));

function fareLine(p: Placement, date: string, farms: number, exceptId?: string): FareQuote['lines'][number] {
  const base = num(p.baseFare);
  const d = new Date(`${date}T12:00:00`);
  const season = r2(([9, 10, 11, 0, 1].includes(d.getMonth()) ? 1.1 : 0.95) * ([0, 6].includes(d.getDay()) ? 1.08 : 1));
  const { sold, capacity } = seats(p, date, exceptId);
  const fill = r2(1 + 0.45 * (sold / capacity));
  const ahead = daysUntil(`${date}T12:00:00`);
  const leadTime = ahead <= 7 ? 1.15 : ahead >= 30 ? 0.92 : 1;
  const factor = reach(farms);
  const raw = base * factor * season * fill * leadTime;
  const floor = base * 0.75;
  const ceiling = base * 1.8;
  return { date, base: dec(base), reach: factor, season, fill, leadTime, fare: dec(round(Math.min(ceiling, Math.max(floor, raw)), 10)), clamped: raw < floor ? 'FLOOR' : raw > ceiling ? 'CEILING' : null };
}

// ── Audience (V-15) ──

const MANDAL_NAMES: Record<string, string[]> = {
  'TG-HYD': ['Amberpet', 'Bahadurpura', 'Shaikpet'],
  'TG-RRD': ['Chevella', 'Shamshabad', 'Ibrahimpatnam'],
  'TG-MDL': ['Medchal', 'Ghatkesar', 'Shamirpet'],
  'TG-SDP': ['Gajwel', 'Dubbak', 'Husnabad'],
  'TG-WGL': ['Narsampet', 'Wardhannapet', 'Parkal'],
  'TG-KRN': ['Huzurabad', 'Choppadandi', 'Manakondur'],
  'TG-KMM': ['Sathupalli', 'Madhira', 'Wyra'],
  'TG-NLG': ['Miryalaguda', 'Devarakonda', 'Nakrekal'],
  'AP-KRI': ['Gudivada', 'Machilipatnam', 'Nuzvid'],
  'AP-GNT': ['Tenali', 'Narasaraopet', 'Mangalagiri'],
  'AP-EGD': ['Rajahmundry', 'Kakinada', 'Peddapuram'],
  'AP-WGD': ['Bhimavaram', 'Tanuku', 'Palakollu'],
  'AP-CTR': ['Madanapalle', 'Palamaner', 'Punganur'],
  'AP-PKS': ['Ongole', 'Chirala', 'Markapur'],
};
const MANDALS = DISTRICTS.flatMap((d) =>
  (MANDAL_NAMES[d.code] ?? []).map((mandal, i) => ({ district: d.code, mandal, farms: seeded(hash(mandal)).int(d.code === 'TG-HYD' ? 4 : 18, 140), type: i === 2 ? 'Dairy' : 'Poultry' })),
);
const SHARE: Record<string, number> = { Poultry: 0.72, Dairy: 0.12, Aquaculture: 0.05, 'Small ruminants': 0.04, 'Field crops': 0.05, Horticulture: 0.02 };
const AGE: Record<string, number> = { 'Any age': 1, '18–30': 0.18, '31–45': 0.41, '46–60': 0.29, '60+': 0.12 };
const MIN_FARMS = 25;

function audienceReach(a: Audience) {
  const prod = a.productionTypes.length === 0 ? 1 : a.productionTypes.reduce((s, t) => s + (SHARE[t] ?? 0.03), 0);
  const age = AGE[a.ageBand] ?? 1;
  const mandals = MANDALS.filter((m) => a.territories.includes(m.district))
    .map((m) => ({ mandal: m.mandal, farms: Math.round(m.farms * 9 * prod * age) }))
    .filter((m) => m.farms > 0)
    .sort((x, y) => y.farms - x.farms);
  return { farms: mandals.reduce((s, m) => s + m.farms, 0), mandals };
}
const farmsOf = (b: Booking) => (b.audience === null ? 1200 : audienceReach(b.audience).farms);

// ── Creatives and brand kit (V-19) ──

const KIT: BrandKit = { logoUrl: LOGO, colors: ['#1F7A3A', '#F2B705', '#F6F3EA'], fonts: ['Urbanist', 'Inter'] };
/** A text-free picture of an ad layout (gallery, thumbnails, renditions). */
const layoutPicture = (size: string, hue: number) => {
  const [w = 1200, h = 628] = size.split('×').map(Number);
  const W = 600;
  const H = Math.round((W * h) / w);
  const sq = w === h;
  const box = (x: number, y: number, bw: number, bh: number, fill: string, extra = '') =>
    `<rect x="${String(Math.round(x * W))}" y="${String(Math.round(y * H))}" width="${String(Math.round(bw * W))}" height="${String(Math.round(bh * H))}" fill="${fill}" ${extra}/>`;
  const [px, py, pw, ph] = sq ? [0.36, 0.3, 0.28, 0.38] : [0.62, 0.1, 0.24, 0.54];
  return svg(
    [
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${String(hue)} 38% 30%)"/><stop offset="1" stop-color="hsl(${String(hue + 25)} 34% 13%)"/></linearGradient></defs>`,
      `<rect width="${String(W)}" height="${String(H)}" fill="url(#g)"/>`,
      box(0, 0.72, 1, 0.28, KIT.colors[0] ?? '#1F7A3A'),
      box(0.06, 0.12, sq ? 0.7 : 0.44, 0.08, '#fff', 'rx="8" opacity=".92"'),
      box(0.06, 0.24, sq ? 0.5 : 0.3, 0.08, '#fff', 'rx="8" opacity=".65"'),
      box(px, py, pw, ph, `hsl(${String(hue)} 45% 90%)`, 'rx="14"'),
      box(px, py + ph * 0.42, pw, ph * 0.3, `hsl(${String(hue)} 55% 38%)`),
      box(0.06, 0.79, 0.36, 0.06, '#fff', 'rx="6" opacity=".9"'),
      box(0.06, 0.88, 0.2, 0.05, KIT.colors[1] ?? '#F2B705', 'rx="6"'),
      box(sq ? 0.82 : 0.86, 0.79, sq ? 0.12 : 0.09, sq ? 0.12 : 0.16, KIT.colors[2] ?? '#F6F3EA', 'rx="10"'),
    ].join(''),
    W,
    H,
  );
};

const TEMPLATES: Template[] = [
  { templateId: 'TPL-01', name: 'Product spotlight', objective: 'SALES', size: '1200×628' },
  { templateId: 'TPL-02', name: 'Offer card', objective: 'SALES', size: '1080×1080' },
  { templateId: 'TPL-03', name: 'Brand banner', objective: 'AWARENESS', size: '1200×628' },
  { templateId: 'TPL-04', name: 'Call us today', objective: 'LEADS', size: '1200×628' },
  { templateId: 'TPL-05', name: 'New launch', objective: 'LAUNCH', size: '1080×1080' },
  { templateId: 'TPL-06', name: 'Season reminder', objective: 'AWARENESS', size: '1080×1080' },
].map((t, i) => ({ ...t, previewUrl: layoutPicture(t.size, [36, 140, 200, 20, 260, 170][i] ?? 140) }));

function layout(t: Template, p: Product, headline: string): Pick<CreativeDetail, 'width' | 'height' | 'background' | 'layers'> {
  const [width = 1200, height = 628] = t.size.split('×').map(Number);
  const sq = width === height;
  const hue = HUE[p.category];
  const layers: Layer[] = [
    { layerId: 'band', kind: 'SHAPE', name: 'Colour band', locked: true, x: 0, y: sq ? 74 : 70, w: 100, h: sq ? 26 : 30, color: KIT.colors[0] ?? '#1F7A3A' },
    { layerId: 'headline', kind: 'TEXT', name: 'Headline', locked: false, x: 6, y: sq ? 8 : 12, w: sq ? 88 : 50, h: sq ? 20 : 34, text: headline, color: '#ffffff', size: sq ? 7 : 5.2 },
    { layerId: 'product', kind: 'IMAGE', name: 'Product photo', locked: false, x: sq ? 27 : 60, y: sq ? 28 : 4, w: sq ? 46 : 34, h: sq ? 46 : 64, imageUrl: packshot(p) },
    { layerId: 'name', kind: 'TEXT', name: 'Product name', locked: true, bound: 'NAME', x: 6, y: sq ? 77 : 73, w: 64, h: 10, text: p.name, color: '#ffffff', size: sq ? 4.4 : 3.4 },
    { layerId: 'price', kind: 'TEXT', name: 'Price', locked: true, bound: 'PRICE', x: 6, y: sq ? 87 : 85, w: 50, h: 9, text: `${inr(p.price)} · ${p.pack}`, color: KIT.colors[1] ?? '#F2B705', size: sq ? 4 : 3 },
    { layerId: 'logo', kind: 'IMAGE', name: 'Logo', locked: true, x: sq ? 80 : 86, y: sq ? 78 : 75, w: sq ? 14 : 10, h: sq ? 14 : 19, imageUrl: KIT.logoUrl ?? LOGO },
  ];
  return { width, height, background: `linear-gradient(135deg, hsl(${String(hue)} 38% 30%), hsl(${String(hue + 25)} 34% 13%))`, layers };
}

type Creative = CreativeDetail & { productId: string };
const RETURNED_BOOKING = 'BKG-0492';
const CREATIVES: Creative[] = (
  [
    ['CRV-301', 'Starter crumble: home banner', 'TPL-01', 1, 'APPROVED', 'Strong chicks from day one', -30],
    ['CRV-302', 'Lasota ND: season reminder', 'TPL-06', 4, 'APPROVED', 'Vaccinate at day 7, protect the flock', -21],
    ['CRV-303', 'Layer mash: offer card', 'TPL-02', 0, 'APPROVED', 'More eggs per bag this winter', -14],
    ['CRV-304', 'Brooder heater launch', 'TPL-05', 13, 'CHECKED', 'New: even warmth for every chick', -6],
    ['CRV-305', 'Electrolyte: summer care', 'TPL-01', 9, 'RETURNED', 'Cures heat stress in 24 hours', -4],
    ['CRV-306', 'Call our poultry desk', 'TPL-04', 7, 'DRAFT', 'Talk to our team about flock health', -1],
  ] as const
).map(([creativeId, name, templateId, pi, status, headline, ago]) => {
  const t = find(TEMPLATES, (x) => x.templateId === templateId, 'Template');
  const p = ad(pi);
  return {
    creativeId,
    name,
    objective: t.objective,
    status,
    updatedAt: at(ago, 15),
    thumbUrl: layoutPicture(t.size, HUE[p.category]),
    ...layout(t, p, headline),
    returnedBookingId: status === 'RETURNED' ? RETURNED_BOOKING : null,
    productId: p.itemId,
  };
});
const creative = (id: string | undefined) => find(CREATIVES, (c) => c.creativeId === id, 'Creative');
const creativeRow = ({ width: _w, height: _h, background: _b, layers: _l, returnedBookingId: _r, productId: _p, ...row }: Creative): CreativeRow => row;
const creativeView = ({ productId: _p, ...c }: Creative): CreativeDetail => c;

const BANNED = /\b(cures?|cured|guarantee[sd]?|100\s?%|no side effects?|best in india)\b/i;
function precheck(c: Creative): Precheck[] {
  const texts = c.layers.filter((l) => l.kind === 'TEXT');
  const all = texts.map((l) => l.text ?? '').join(' ');
  const area = Math.round(texts.reduce((s, l) => s + (l.w * l.h) / 100, 0));
  const banned = BANNED.exec(all)?.[0];
  const p = productOf(c.productId);
  const price = c.layers.find((l) => l.bound === 'PRICE');
  return [
    { key: 'TEXT_AREA', label: 'Text covers at most 35% of the picture', pass: area <= 35, detail: `${String(area)}% of the picture is text` },
    { key: 'ENGLISH', label: 'Ad text is in English', pass: !hasIndicScript(all), detail: null },
    { key: 'CLAIMS', label: 'No claim the product label does not carry', pass: banned === undefined, detail: banned === undefined ? null : `“${banned}” is not allowed in ads` },
    { key: 'PRICE', label: 'Price matches the catalogue', pass: p === undefined || price === undefined || (price.text ?? '').includes(inr(p.price)), detail: p === undefined ? null : `Catalogue price ${inr(p.price)}` },
    { key: 'LOGO', label: 'Brand logo is on the creative', pass: c.layers.some((l) => l.name === 'Logo' && l.imageUrl !== undefined), detail: null },
    { key: 'SIZE', label: 'Picture is at least 1080 px wide', pass: c.width >= 1080, detail: `${String(c.width)} × ${String(c.height)} px` },
  ];
}

// ── Bookings (V-15 to V-18) ──

const OBJECTIVES: Objective[] = [
  { key: 'SALES', label: 'Sell a product', description: 'Send farms to a product page and count the orders it brings.', destinations: ['PRODUCT_PAGE', 'STOREFRONT'], templateSets: ['Product spotlight', 'Offer card'] },
  { key: 'AWARENESS', label: 'Get your brand seen', description: 'Show your brand to farms across your districts.', destinations: ['STOREFRONT', 'PRODUCT_PAGE'], templateSets: ['Brand banner', 'Season reminder'] },
  { key: 'LEADS', label: 'Get sales calls', description: 'Farms ask for a call and your field team calls them back.', destinations: ['SALES_CALL'], templateSets: ['Call us today'] },
  { key: 'LAUNCH', label: 'Launch a new product', description: 'Introduce a new product to farms that buy the category.', destinations: ['PRODUCT_PAGE', 'STOREFRONT'], templateSets: ['New launch'] },
];
const DESTINATIONS = [
  { key: 'PRODUCT_PAGE', label: 'Product page', closed: null },
  { key: 'STOREFRONT', label: 'Your storefront', closed: null },
  { key: 'SALES_CALL', label: 'Book a sales call', closed: null },
  { key: 'WEBSITE', label: 'Your own website', closed: 'Ads open inside FarmX only.' },
];

const PATH: Record<BookingStatus, BookingStatus[]> = {
  DRAFT: ['DRAFT'],
  HELD: ['DRAFT', 'HELD'],
  PENDING_AUTHORIZATION: ['DRAFT', 'HELD', 'PENDING_AUTHORIZATION'],
  PENDING_VALIDATION: ['DRAFT', 'HELD', 'PENDING_AUTHORIZATION', 'PENDING_VALIDATION'],
  RETURNED: ['DRAFT', 'HELD', 'PENDING_AUTHORIZATION', 'PENDING_VALIDATION', 'RETURNED'],
  SCHEDULED: ['DRAFT', 'HELD', 'PENDING_AUTHORIZATION', 'PENDING_VALIDATION', 'SCHEDULED'],
  LIVE: ['DRAFT', 'HELD', 'PENDING_AUTHORIZATION', 'PENDING_VALIDATION', 'SCHEDULED', 'LIVE'],
  COMPLETED: ['DRAFT', 'HELD', 'PENDING_AUTHORIZATION', 'PENDING_VALIDATION', 'SCHEDULED', 'LIVE', 'COMPLETED'],
  CANCELLED: ['DRAFT', 'HELD', 'PENDING_AUTHORIZATION', 'PENDING_VALIDATION', 'SCHEDULED', 'CANCELLED'],
};
const BY: Partial<Record<BookingStatus, string>> = { DRAFT: ME, HELD: ME, PENDING_AUTHORIZATION: ME, PENDING_VALIDATION: DESK, RETURNED: DESK, SCHEDULED: DESK, CANCELLED: ME };
const NEXT: Partial<Record<BookingStatus, (b: Booking) => string>> = {
  DRAFT: () => 'Finish the booking',
  HELD: () => 'Pay before the hold ends',
  PENDING_AUTHORIZATION: () => 'FarmX authorizes within 1 working day',
  PENDING_VALIDATION: () => 'Creative check within 4 working hours',
  RETURNED: () => 'Fix the creative and resubmit',
  SCHEDULED: (b) => `Starts ${shortDate(b.from ?? day(0))}`,
  LIVE: (b) => `Ends ${shortDate(b.to ?? day(0))}`,
};

/** Recomputes the fields that follow from status, placement and dates. */
function sync(b: Booking) {
  b.dates.sort();
  b.placement = b.placementId === null ? null : placement(b.placementId).name;
  b.from = b.dates[0] ?? null;
  b.to = b.dates[b.dates.length - 1] ?? null;
  b.days = b.dates.length;
  b.nextStep = NEXT[b.status]?.(b) ?? null;
  b.canCancel = ['HELD', 'PENDING_AUTHORIZATION', 'PENDING_VALIDATION', 'RETURNED', 'SCHEDULED'].includes(b.status);
  b.canChangeDates = ['PENDING_AUTHORIZATION', 'PENDING_VALIDATION', 'RETURNED', 'SCHEDULED'].includes(b.status) && b.from !== null && daysUntil(`${b.from}T12:00:00`) >= 7;
  return b;
}
const step = (b: Booking, state: BookingStatus, note: string | null = null, by: string | null = BY[state] ?? null) => {
  b.status = state;
  b.timeline.push({ state, at: nowIso(), by, note });
  sync(b);
};

function reviewOf(b: Booking): ReviewSummary {
  const p = b.placementId === null ? null : placement(b.placementId);
  const farms = farmsOf(b);
  const lines = p === null ? [] : b.dates.map((d) => ({ date: d, placement: `${p.code} · ${p.name}`, fare: fareLine(p, d, farms, b.bookingId).fare }));
  const sum = lines.reduce((s, l) => s + num(l.fare), 0);
  const discounts = b.dates.length >= 7 ? [{ label: '7 or more days: 5% off', amount: dec(r2(sum * 0.05)) }] : [];
  const subtotal = r2(sum - discounts.reduce((s, d) => s + num(d.amount), 0));
  const cgst = r2(subtotal * 0.09);
  return { lines, discounts, subtotal: dec(subtotal), cgst: dec(cgst), sgst: dec(cgst), igst: '0.00', total: dec(subtotal + 2 * cgst), walletBalance: dec(wallet), holdExpiresAt: b.holdExpiresAt };
}

function refundOf(b: Booking): RefundQuote {
  const paid = num(b.paid);
  if (paid === 0) return { refund: '0.00', fee: '0.00', policy: 'Nothing was charged: cancelling releases the held seats.' };
  const ahead = b.from === null ? 99 : daysUntil(`${b.from}T12:00:00`);
  if (ahead >= 7) return { refund: dec(r2(paid * 0.95)), fee: dec(r2(paid * 0.05)), policy: '7 or more days before the start: the amount goes back to the wallet, less a 5% fee.' };
  if (ahead >= 2) return { refund: dec(r2(paid * 0.5)), fee: dec(r2(paid * 0.5)), policy: '2 to 6 days before the start: half the amount goes back to the wallet.' };
  return { refund: '0.00', fee: dec(paid), policy: 'Less than 2 days before the start: no refund.' };
}

const AUDIENCE: Audience = { territories: ['TG-HYD', 'TG-RRD', 'TG-MDL', 'TG-SDP'], ageBand: 'Any age', productionTypes: ['Poultry'], b2c: false };
(
  [
    // placement, start (days from today), days, status, product, creative, objective
    ['P1', -2, 7, 'LIVE', 1, 'CRV-301', 'SALES'],
    ['P3', 10, 7, 'SCHEDULED', 0, 'CRV-303', 'SALES'],
    ['P2', 5, 4, 'PENDING_AUTHORIZATION', 4, 'CRV-302', 'AWARENESS'],
    ['P5', 12, 3, 'PENDING_VALIDATION', 4, 'CRV-302', 'AWARENESS'],
    ['P4', 9, 3, 'RETURNED', 9, 'CRV-305', 'SALES'],
    ['P1', -40, 7, 'COMPLETED', 1, 'CRV-301', 'SALES'],
    ['P6', -25, 8, 'COMPLETED', 0, 'CRV-303', 'SALES'],
    ['P3', -15, 4, 'CANCELLED', 2, 'CRV-303', 'SALES'],
    ['P7', -60, 2, 'COMPLETED', 4, 'CRV-302', 'AWARENESS'],
    ['P2', -9, 5, 'COMPLETED', 0, 'CRV-303', 'SALES'],
    [null, 0, 0, 'DRAFT', 13, null, 'LAUNCH'],
  ] as const
).forEach(([code, start, days, status, pi, creativeId, objective], i) => {
  const n = String(480 + i * 3).padStart(4, '0');
  const p = code === null ? null : find(PLACEMENTS, (x) => x.code === code, 'Placement');
  const dates = Array.from({ length: days }, (_, d) => day(start + d));
  const b: Booking = {
    bookingId: `BKG-${n}`,
    number: `AD-26-${n}`,
    placement: null,
    from: null,
    to: null,
    days: 0,
    status,
    paid: '0.00',
    nextStep: null,
    objective,
    productIds: [ad(pi).itemId],
    audience: AUDIENCE,
    placementId: p?.placementId ?? null,
    dates,
    creativeId,
    destination: code === null ? null : 'PRODUCT_PAGE',
    holdExpiresAt: null,
    timeline: [],
    returnReason: status === 'RETURNED' ? { code: 'CLAIM_NOT_ON_LABEL', label: 'The headline makes a claim the label does not carry' } : null,
    invoiceId: null,
    canCancel: false,
    canChangeDates: false,
  };
  const path = PATH[status];
  b.timeline = path.map((state, k) => ({
    state,
    at: state === 'LIVE' ? at(start, 6) : state === 'COMPLETED' ? at(start + days, 0, 5) : at(Math.min(start, 0) - 16 + k * 2, 11 + k),
    by: BY[state] ?? null,
    note: state === 'RETURNED' ? 'See the reason below. Fix the creative, run the checks, then resubmit.' : null,
  }));
  if (status !== 'DRAFT') {
    const total = num(reviewOf(b).total);
    b.paid = dec(total);
    b.invoiceId = `ADI-26-${n}`;
    const paidAt = b.timeline.find((t) => t.state === 'PENDING_AUTHORIZATION');
    if (paidAt !== undefined) paidAt.note = `Paid ${inr(total)} from the wallet`;
  }
  BOOKINGS.push(sync(b));
});
const booking = (id: string | undefined) => find(BOOKINGS, (b) => b.bookingId === id, 'Booking');
const bookingRow = ({ bookingId, number, placement: name, from, to, days, status, paid, nextStep }: Booking): BookingRow => ({ bookingId, number, placement: name, from, to, days, status, paid, nextStep });

// ── Wallet and ledger (V-20b) ──

const BONUS = [
  { minAmount: '10000.00', bonusPct: 5 },
  { minAmount: '25000.00', bonusPct: 8 },
  { minAmount: '50000.00', bonusPct: 12 },
];
const bonusPct = (amount: number) => BONUS.filter((r) => amount >= num(r.minAmount)).reduce((m, r) => Math.max(m, r.bonusPct), 0);
const LEDGER: LedgerRow[] = [];
const post = (when: string, type: LedgerRow['type'], description: string, amount: number, invoiceId: string | null = null) => {
  wallet = r2(wallet + amount);
  LEDGER.unshift({ entryId: newId('WLT'), at: when, type, description, amount: dec(amount), balance: dec(wallet), invoiceId });
};
const events: Parameters<typeof post>[] = [
  [at(-78, 10), 'TOP_UP', 'Wallet top-up by Razorpay (UPI)', 90000],
  [at(-78, 10, 1), 'BONUS', 'Top-up bonus 12%', 10800],
  [at(-22, 16), 'TOP_UP', 'Wallet top-up by Razorpay (net banking)', 40000],
  [at(-22, 16, 1), 'BONUS', 'Top-up bonus 8%', 3200],
  [at(-11, 9), 'CREDIT', 'Slot-days credited: campaign paused for stock (2 days)', 2400],
];
for (const b of BOOKINGS) {
  const paidAt = b.timeline.find((t) => t.state === 'PENDING_AUTHORIZATION')?.at;
  if (paidAt !== undefined) events.push([paidAt, 'BOOKING', `Booking ${b.number} · ${b.placement ?? ''}`, -num(b.paid), b.invoiceId]);
  const cancelledAt = b.timeline.find((t) => t.state === 'CANCELLED')?.at;
  if (cancelledAt !== undefined) events.push([cancelledAt, 'REFUND', `Refund for ${b.number} (cancelled 7+ days ahead, 5% fee)`, r2(num(b.paid) * 0.95)]);
}
events.sort((x, y) => x[0].localeCompare(y[0])).forEach((e) => post(...e));

// ── Campaigns (V-20a) and performance (V-21) ──

const conditions = (stockOk: boolean, ended: boolean): CampaignDetail['conditions'] => [
  { key: 'CREATIVE', label: 'Creative approved', ok: true, detail: null },
  { key: 'STOCK', label: 'Product in stock at the serving node', ok: stockOk, detail: stockOk ? null : 'Warangal Depot has 14 units left; ads pause below 20.' },
  { key: 'LICENCE', label: 'Licences valid for the advertised product', ok: true, detail: null },
  { key: 'LISTING', label: 'Listing verified on Catalogue check', ok: true, detail: null },
  { key: 'DATES', label: 'Inside the booked dates', ok: !ended, detail: ended ? 'The last booked day has passed.' : null },
];
const CAMPAIGNS: CampaignDetail[] = [
  { campaignId: 'CMP-41', name: 'Broiler starter: winter push', status: 'LIVE', bookings: 3, spend: '58420.00', impressions: 48210, orders: 212, roas: 7.9, conditions: conditions(true, false), pauseReason: null, creditedSlotDays: 0 },
  { campaignId: 'CMP-38', name: 'Layer mash: more eggs per bag', status: 'LIVE', bookings: 2, spend: '31650.00', impressions: 27480, orders: 118, roas: 6.4, conditions: conditions(true, false), pauseReason: null, creditedSlotDays: 0 },
  { campaignId: 'CMP-36', name: 'Electrolyte: summer care', status: 'PAUSED', bookings: 1, spend: '9870.00', impressions: 6120, orders: 19, roas: 3.1, conditions: conditions(false, false), pauseReason: `Paused automatically on ${shortDate(day(-11))}: stock at Warangal Depot fell below 20 units. Slot-days lost while paused are credited to the wallet.`, creditedSlotDays: 2 },
  { campaignId: 'CMP-29', name: 'Lasota ND: vaccinate at day 7', status: 'ENDED', bookings: 2, spend: '22140.00', impressions: 30950, orders: 164, roas: 9.2, conditions: conditions(true, true), pauseReason: null, creditedSlotDays: 0 },
  { campaignId: 'CMP-22', name: 'Harvest Line in Andhra Pradesh', status: 'ENDED', bookings: 4, spend: '64800.00', impressions: 71230, orders: 241, roas: 5.6, conditions: conditions(true, true), pauseReason: null, creditedSlotDays: 0 },
];
const campaignRow = ({ conditions: _c, pauseReason: _p, creditedSlotDays: _d, ...row }: CampaignDetail) => row;

function scopeOf(q: Record<string, unknown>) {
  const to = typeof q.to === 'string' && q.to !== '' ? Date.parse(q.to) : Date.now();
  const from = typeof q.from === 'string' && q.from !== '' ? Date.parse(q.from) : to - 89 * DAY_MS;
  const days = Math.max(1, Math.min(366, Math.round((to - from) / DAY_MS) + 1));
  const placementF = typeof q.placementId === 'string' ? 0.12 + (hash(q.placementId) % 20) / 100 : 1;
  const territoryF = typeof q.territory === 'string' ? 0.05 + (hash(q.territory) % 9) / 100 : 1;
  const productionF = typeof q.productionType === 'string' ? (q.productionType === 'Poultry' ? 0.82 : SHARE[q.productionType] ?? 0.04) : 1;
  return { days, to, f: (days / 30) * placementF * territoryF * productionF, roasF: typeof q.placementId === 'string' ? 0.75 + (hash(q.placementId) % 50) / 100 : 1 };
}
function summaryOf(q: Record<string, unknown>): PerfSummary {
  const { f, roasF } = scopeOf(q);
  const impressions = Math.round(61200 * f);
  const clicks = Math.round(impressions * 0.029);
  const spend = r2(41000 * f);
  const gmv = r2(spend * 7.4 * roasF);
  return { impressions, uniqueFarms: Math.round(Math.min(impressions, 2140 * f ** 0.85)), clicks, ctr: impressions === 0 ? 0 : Math.round((clicks / impressions) * 10000) / 10000, salesCalls: Math.round(clicks * 0.061), gmv: dec(gmv), spend: dec(spend), roas: spend === 0 ? 0 : r2(gmv / spend) };
}
function territoryRows(q: Record<string, unknown>): TerritoryPerf[] {
  const { days, roasF } = scopeOf({ ...q, territory: undefined, productionType: undefined });
  const span = Math.min(1, days / 60) * (typeof q.placementId === 'string' ? 0.3 : 1);
  return MANDALS.filter((m) => (typeof q.territory !== 'string' || m.district === q.territory) && (typeof q.productionType !== 'string' || m.type === q.productionType)).map((m) => {
    const farms = Math.round(m.farms * 4 * span);
    const hidden = farms < MIN_FARMS;
    const impressions = farms * 11;
    const clicks = Math.round(impressions * 0.029);
    const orders = Math.round(clicks * 0.045 + farms / 60);
    return { rowId: `${m.district}-${m.mandal}`, mandal: m.mandal, productionType: m.type, farms: hidden ? null : farms, impressions: hidden ? null : impressions, clicks: hidden ? null : clicks, orders: hidden ? null : orders, gmv: hidden ? null : dec(round(orders * 2380 * roasF, 10)) };
  });
}

export const ads: Handlers = {
  getVendorAdsOverview: (): AdsOverview => ({
    spend: dec(BOOKINGS.filter((b) => b.status !== 'CANCELLED').reduce((s, b) => s + num(b.paid), 0)),
    bookings: BOOKINGS.filter((b) => b.status !== 'DRAFT').length,
    live: BOOKINGS.filter((b) => b.status === 'LIVE').length,
    wallet: dec(wallet),
  }),
  getVendorAdsObjectives: (): Objective[] => OBJECTIVES.map((o) => ({ ...o, destinations: o.destinations.map((k) => DESTINATIONS.find((d) => d.key === k)?.label ?? k) })),
  getVendorAdsEligibleProducts: (): EligibleProduct[] =>
    PRODUCTS.map((p) => ({
      productId: p.itemId,
      name: p.name,
      pack: p.pack,
      category: CATEGORIES.find((c) => c.code === p.category)?.label ?? p.category,
      imageUrl: packshot(p),
      eligible: p.category !== 'MEDICINE',
      reason: p.category === 'MEDICINE' ? 'Prescription medicines cannot be advertised.' : null,
    })),
  postVendorAdsAudienceEstimate: ({ body }): AudienceEstimate => {
    const a: Audience = { territories: (body.territories ?? []) as string[], ageBand: String(body.ageBand ?? 'Any age'), productionTypes: (body.productionTypes ?? []) as string[], b2c: body.b2c === true };
    const { farms, mandals } = audienceReach(a);
    const restricted = ((body.productIds ?? []) as string[]).some((id) => productOf(id)?.category === 'VACCINE');
    return {
      farms,
      minFarms: MIN_FARMS,
      mandals,
      startingFare: dec(round(Math.min(...PLACEMENTS.map((p) => num(p.baseFare))) * reach(farms) * 0.95, 10)),
      widening:
        farms < MIN_FARMS
          ? ['Add a district next to the ones you picked', 'Choose “Any age”', 'Add more production types']
          : farms < 400
            ? ['Add a nearby district to reach more farms at a lower fare per farm']
            : [],
      b2cLocked: restricted ? 'Vaccines are shown to registered farms only, not to home buyers.' : null,
    };
  },
  postVendorAdsBookings: ({ body }): BookingDetail => {
    const audience = body.audience as Audience | undefined;
    if (typeof body.objective !== 'string') refuse('Pick an objective.');
    if (!Array.isArray(body.productIds) || body.productIds.length === 0) refuse('Pick at least one product.');
    if ((body.productIds as unknown[]).some((id) => productOf(String(id))?.category === undefined || productOf(String(id))?.category === 'MEDICINE')) refuse('Pick products you can advertise.');
    if (audience === undefined || audience.territories.length === 0) return refuse('Pick at least one district.');
    if (audienceReach(audience).farms < MIN_FARMS) refuse(`Reach at least ${String(MIN_FARMS)} farms to book.`, 'AUDIENCE_TOO_SMALL');
    const n = String(600 + BOOKINGS.length);
    const b: Booking = {
      bookingId: newId('BKG'),
      number: `AD-26-${n}`,
      placement: null,
      from: null,
      to: null,
      days: 0,
      status: 'DRAFT',
      paid: '0.00',
      nextStep: null,
      objective: String(body.objective),
      productIds: body.productIds as string[],
      audience,
      placementId: null,
      dates: [],
      creativeId: null,
      destination: null,
      holdExpiresAt: null,
      timeline: [{ state: 'DRAFT', at: nowIso(), by: ME, note: null }],
      returnReason: null,
      invoiceId: null,
      canCancel: false,
      canChangeDates: false,
    };
    BOOKINGS.unshift(sync(b));
    return b;
  },
  patchVendorAdsBookingsById: ({ params, body }): BookingDetail => {
    const b = booking(params.id);
    if (b.status !== 'DRAFT' && b.status !== 'HELD') refuse('A paid booking cannot change here.', 'CONFLICT');
    if (typeof body.objective === 'string') b.objective = body.objective;
    if (Array.isArray(body.productIds)) b.productIds = body.productIds as string[];
    if (body.audience !== undefined) b.audience = body.audience as Audience;
    const moved = (typeof body.placementId === 'string' && body.placementId !== b.placementId) || (Array.isArray(body.dates) && body.dates.join() !== b.dates.join());
    if (typeof body.placementId === 'string') b.placementId = placement(body.placementId).placementId;
    if (Array.isArray(body.dates)) b.dates = [...(body.dates as string[])];
    if (moved && b.status === 'HELD') {
      b.holdExpiresAt = null;
      b.status = 'DRAFT';
    }
    return sync(b);
  },
  deleteVendorAdsBookingsById: ({ params }) => {
    const b = booking(params.id);
    if (b.status !== 'DRAFT' && b.status !== 'HELD') refuse('Only a booking that is not paid can be discarded.', 'CONFLICT');
    BOOKINGS.splice(BOOKINGS.indexOf(b), 1);
    return null;
  },
  getVendorAdsPlacements: () => PLACEMENTS,
  getVendorAdsPlacementsByIdCalendar: ({ params, query }): CalendarDay[] => {
    const p = placement(params.id);
    const month = /^\d{4}-\d{2}$/.test(String(query.month)) ? String(query.month) : day(0).slice(0, 7);
    const [y = 2026, m = 1] = month.split('-').map(Number);
    const total = new Date(y, m, 0).getDate();
    return Array.from({ length: total }, (_, i) => {
      const date = `${month}-${String(i + 1).padStart(2, '0')}`;
      const line = fareLine(p, date, 1200);
      const ratio = num(line.fare) / num(p.baseFare);
      return { date, fare: line.fare, bucket: ratio < 0.95 ? 'LOW' : ratio < 1.15 ? 'MID' : ratio < 1.4 ? 'HIGH' : 'PEAK', ...seats(p, date) };
    });
  },
  postVendorAdsFareQuote: ({ body }): FareQuote => {
    const p = placement(String(body.placementId));
    const b = BOOKINGS.find((x) => x.bookingId === body.bookingId);
    const farms = b === undefined ? 1200 : farmsOf(b);
    const lines = ((body.dates ?? []) as string[]).map((d) => fareLine(p, d, farms, b?.bookingId));
    return { lines, floor: dec(num(p.baseFare) * 0.75), ceiling: dec(num(p.baseFare) * 1.8), total: dec(lines.reduce((s, l) => s + num(l.fare), 0)) };
  },
  postVendorAdsBookingsByIdHold: ({ params, body }) => {
    const b = booking(params.id);
    const p = placement(String(body.placementId ?? b.placementId));
    const dates = ((body.dates ?? b.dates) as string[]).slice().sort();
    if (dates.length === 0) refuse('Pick at least one date.');
    const full = dates.find((d) => seats(p, d, b.bookingId).soldOut);
    if (full !== undefined) refuse(`${shortDate(full)} sold out a moment ago. Pick another date.`, 'SOLD_OUT');
    b.placementId = p.placementId;
    b.dates = dates;
    b.holdExpiresAt = inMinutes(15);
    step(b, 'HELD', `Seats held until ${new Date(b.holdExpiresAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`);
    return { holdExpiresAt: b.holdExpiresAt };
  },
  getVendorAdsBookingsByIdDestinations: ({ params }): Destination[] => {
    const b = booking(params.id);
    const allowed = OBJECTIVES.find((o) => o.key === b.objective)?.destinations ?? [];
    return DESTINATIONS.map((d) => ({ key: d.key, label: d.label, allowed: d.closed === null && allowed.includes(d.key), reason: d.closed ?? (allowed.includes(d.key) ? null : 'Not offered for this objective.') }));
  },
  putVendorAdsBookingsByIdCreative: ({ params, body }) => {
    const b = booking(params.id);
    if (typeof body.creativeId !== 'string' && typeof body.assetId !== 'string') refuse('Pick a creative or upload a picture.');
    const allowed = OBJECTIVES.find((o) => o.key === b.objective)?.destinations ?? [];
    if (!allowed.includes(String(body.destination))) refuse('Pick where the ad opens.');
    b.creativeId = typeof body.creativeId === 'string' ? creative(body.creativeId).creativeId : null;
    b.destination = String(body.destination);
    return sync(b);
  },
  getVendorAdsBookingsByIdReview: ({ params }) => reviewOf(booking(params.id)),
  postVendorAdsBookingsByIdPay: ({ params, body }): PayStart => {
    const b = booking(params.id);
    if (b.status !== 'HELD') refuse('Hold the dates first.', 'CONFLICT');
    if (b.holdExpiresAt !== null && new Date(b.holdExpiresAt).getTime() <= Date.now()) refuse('The seat hold ended. Go back and hold the dates again.', 'HOLD_EXPIRED');
    if (b.destination === null) refuse('Add the creative and destination first.');
    const total = num(reviewOf(b).total);
    const byWallet = body.method === 'WALLET';
    if (byWallet && total > wallet) refuse('The wallet balance is too low. Top up or pay by Razorpay.', 'INSUFFICIENT_BALANCE');
    b.paid = dec(total);
    b.invoiceId = newId('ADI');
    b.holdExpiresAt = null;
    // Demo: Razorpay is not opened (no keys); the payment succeeds at once either way.
    if (byWallet) post(nowIso(), 'BOOKING', `Booking ${b.number} · ${b.placement ?? ''}`, -total, b.invoiceId);
    step(b, 'PENDING_AUTHORIZATION', `Paid ${inr(total)} ${byWallet ? 'from the wallet' : 'by Razorpay'}`);
    return { status: 'PAID', razorpay: null };
  },
  postVendorAdsBookingsByIdPayVerify: () => ({ status: 'PAID' }),
  getVendorAdsBookings: (input) => page(filtered(BOOKINGS.map((b) => ({ ...b, createdAt: b.timeline[0]?.at ?? nowIso() })), input.query, 'createdAt').map(bookingRow), input),
  getVendorAdsBookingsById: ({ params }) => booking(params.id),
  postVendorAdsBookingsByIdResubmit: ({ params, body }) => {
    const b = booking(params.id);
    if (b.status !== 'RETURNED') refuse('Only a returned booking can be resubmitted.', 'CONFLICT');
    const c = creative(String(body.creativeId ?? b.creativeId));
    if (c.status !== 'CHECKED' && c.status !== 'APPROVED') refuse('Run the checks on the creative first; all of them must pass.', 'PRECHECK_FAILED');
    c.returnedBookingId = null;
    b.creativeId = c.creativeId;
    b.returnReason = null;
    step(b, 'PENDING_VALIDATION', 'Creative fixed and sent again', ME);
    return sync(b);
  },
  getVendorAdsBookingsByIdRefundQuote: ({ params }) => refundOf(booking(params.id)),
  postVendorAdsBookingsByIdCancel: ({ params }) => {
    const b = booking(params.id);
    if (!b.canCancel) refuse('This booking can no longer be cancelled.', 'CONFLICT');
    const q = refundOf(b);
    if (num(q.refund) > 0) post(nowIso(), 'REFUND', `Refund for ${b.number} (cancelled)`, num(q.refund));
    b.holdExpiresAt = null;
    step(b, 'CANCELLED', num(q.refund) > 0 ? `${inr(num(q.refund))} back to the wallet` : null);
    return { bookingId: b.bookingId, refund: q.refund };
  },
  postVendorAdsBookingsByIdChangeDates: ({ params, body }) => {
    const b = booking(params.id);
    if (!b.canChangeDates) refuse('Dates can change only 7 or more days before the start.', 'CONFLICT');
    const start = String(body.startDate ?? '');
    const offset = daysUntil(`${start}T12:00:00`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || offset < 7) refuse('Pick a start date at least 7 days from today.');
    const p = placement(b.placementId);
    const dates = b.dates.map((_, i) => day(offset + i));
    const full = dates.find((d) => seats(p, d, b.bookingId).soldOut);
    if (full !== undefined) refuse(`${shortDate(full)} is sold out. Pick another start date.`, 'SOLD_OUT');
    const before = num(b.paid);
    b.dates = dates;
    const after = num(reviewOf(b).total);
    const diff = r2(after - before);
    if (diff > 0) post(nowIso(), 'BOOKING', `Date change for ${b.number}: fare difference`, -diff, b.invoiceId);
    if (diff < 0) post(nowIso(), 'REFUND', `Date change for ${b.number}: fare difference`, -diff);
    b.paid = dec(after);
    b.timeline.push({ state: b.status, at: nowIso(), by: ME, note: `Dates moved to ${shortDate(dates[0] ?? start)} to ${shortDate(dates[dates.length - 1] ?? start)}` });
    return sync(b);
  },
  getVendorAdsInvoicesById: ({ params }) => {
    const b = find(BOOKINGS, (x) => x.invoiceId === params.id, 'Invoice');
    const total = num(b.paid);
    const taxable = r2(total / 1.18);
    return pdfFile(`farmx-ad-invoice-${b.number}`, `Tax invoice ${String(params.id)}`, [
      `Billed to: ${COMPANY.name}, GSTIN ${COMPANY.gstin}`,
      `Booking ${b.number}: ${b.placement ?? ''}, ${String(b.days)} day(s) from ${b.from ?? ''}`,
      `SAC 998365 (advertising services)`,
      `Taxable value: Rs ${taxable.toFixed(2)}`,
      `CGST 9%: Rs ${r2((total - taxable) / 2).toFixed(2)}   SGST 9%: Rs ${r2((total - taxable) / 2).toFixed(2)}`,
      `Total: Rs ${total.toFixed(2)}`,
    ]);
  },

  getVendorCreativesTemplates: () => TEMPLATES,
  getVendorBrandKit: () => KIT,
  putVendorBrandKit: ({ body }): BrandKit => {
    const colors = (body.colors ?? []) as string[];
    if (colors.some((c) => !/^#[0-9a-f]{6}$/i.test(c))) refuse('Colours are hex codes like #1F7A3A.');
    KIT.logoUrl = typeof body.logoUrl === 'string' ? body.logoUrl : null;
    KIT.colors = colors;
    KIT.fonts = (body.fonts ?? []) as string[];
    return KIT;
  },
  postVendorCreativesAssets: ({ body }) => {
    if (typeof body.url !== 'string') return refuse('The picture did not upload.');
    return { assetId: newId('AST'), url: body.url };
  },
  getVendorCreatives: (input) => list(CREATIVES.map(creativeRow), input, 'updatedAt'),
  postVendorCreatives: ({ body }) => {
    const t = find(TEMPLATES, (x) => x.templateId === body.templateId, 'Template');
    const p = productOf(String(body.productId)) ?? ad(0);
    const name = String(body.name ?? '').trim();
    if (name === '') refuse('Name the creative.');
    const c: Creative = { creativeId: newId('CRV'), name, objective: t.objective, status: 'DRAFT', updatedAt: nowIso(), thumbUrl: layoutPicture(t.size, HUE[p.category]), ...layout(t, p, `${p.name}: ask for it on FarmX`), returnedBookingId: null, productId: p.itemId };
    CREATIVES.unshift(c);
    return { creativeId: c.creativeId };
  },
  getVendorCreativesById: ({ params }) => creativeView(creative(params.id)),
  putVendorCreativesById: ({ params, body }) => {
    const c = creative(params.id);
    const layers = (body.layers ?? c.layers) as Layer[];
    const locked = c.layers.filter((l) => l.locked);
    if (locked.some((l) => JSON.stringify(layers.find((x) => x.layerId === l.layerId)) !== JSON.stringify(l))) refuse('Locked layers cannot change.', 'LAYER_LOCKED');
    c.layers = layers;
    c.updatedAt = nowIso();
    if (c.status !== 'RETURNED') c.status = 'DRAFT';
    return creativeView(c);
  },
  postVendorCreativesByIdPrecheck: ({ params }): Precheck[] => {
    const c = creative(params.id);
    const checks = precheck(c);
    if (checks.every((x) => x.pass) && c.status !== 'APPROVED') c.status = 'CHECKED';
    c.updatedAt = nowIso();
    return checks;
  },
  postVendorCreativesByIdRenditions: ({ params, body }): Rendition[] => {
    const c = creative(params.id);
    const picked = typeof body.placementId === 'string' ? PLACEMENTS.filter((p) => p.placementId === body.placementId) : PLACEMENTS;
    return picked.flatMap((p) =>
      p.formats.map((f) => {
        const [width = 1200, height = 628] = f.split('×').map(Number);
        return { placement: `${p.code} · ${p.name}`, width, height, url: layoutPicture(f, HUE[productOf(c.productId)?.category ?? 'FEED']) };
      }),
    );
  },

  getVendorAdsCampaigns: (input) => list(CAMPAIGNS.map(campaignRow), input),
  getVendorAdsCampaignsById: ({ params }) => find(CAMPAIGNS, (c) => c.campaignId === params.id, 'Campaign'),
  getVendorAdsWallet: (): Wallet => ({ balance: dec(wallet), bonusRules: BONUS }),
  getVendorAdsWalletLedger: (input) => list(LEDGER, input, 'at'),
  postVendorAdsWalletTopups: ({ body }): PayStart => {
    const amount = num(String(body.amount ?? '0'));
    if (amount < 1000) refuse('Top up at least ₹1,000.');
    if (amount > 1000000) refuse('Top up at most ₹10,00,000 at a time.');
    // Demo: Razorpay is not opened (no keys); the top-up and its bonus land at once.
    post(nowIso(), 'TOP_UP', 'Wallet top-up by Razorpay', amount);
    const pct = bonusPct(amount);
    if (pct > 0) post(nowIso(), 'BONUS', `Top-up bonus ${String(pct)}%`, r2((amount * pct) / 100));
    return { status: 'PAID', razorpay: null };
  },
  postVendorAdsWalletTopupsVerify: () => ({ status: 'PAID' }),
  getVendorAdsPerformanceSummary: ({ query }) => summaryOf(query),
  getVendorAdsPerformanceFunnel: ({ query }): PerfFunnel => {
    const s = summaryOf(query);
    const { days, to } = scopeOf(query);
    const n = Math.min(13, Math.max(2, Math.ceil(days / 7)));
    const r = seeded(hash(JSON.stringify(query)));
    return {
      steps: [
        { label: 'Impressions', value: s.impressions },
        { label: 'Unique farms', value: s.uniqueFarms },
        { label: 'Clicks', value: s.clicks },
        { label: 'Product views', value: Math.round(s.clicks * 0.74) },
        { label: 'Sales calls', value: s.salesCalls },
        { label: 'Orders', value: Math.round(s.clicks * 0.045) },
      ],
      weeks: Array.from({ length: n }, (_, i) => {
        const wobble = 0.75 + r.next() * 0.5;
        return { week: shortDate(new Date(to - (n - 1 - i) * 7 * DAY_MS).toISOString()), gmv: Math.round((num(s.gmv) / n) * wobble), spend: Math.round((num(s.spend) / n) * (0.9 + r.next() * 0.2)) };
      }),
    };
  },
  getVendorAdsPerformanceByTerritory: (input) => page(territoryRows(input.query), input),
  getVendorAdsPerformanceExport: ({ query }) => {
    const rows = territoryRows(query).map((t) => ({ mandal: t.mandal, productionType: t.productionType, farms: t.farms ?? 'under 25', impressions: t.impressions ?? '', clicks: t.clicks ?? '', orders: t.orders ?? '', gmv: t.gmv ?? '' }));
    if (query.format !== 'PDF') return csvFile('farmx-ad-performance', rows);
    const s = summaryOf(query);
    return pdfFile('farmx-ad-performance', 'Ad performance', [
      `${COMPANY.name}`,
      `Impressions ${s.impressions.toLocaleString('en-IN')}, unique farms ${s.uniqueFarms.toLocaleString('en-IN')}`,
      `Clicks ${s.clicks.toLocaleString('en-IN')} (CTR ${(s.ctr * 100).toFixed(1)}%), sales calls ${String(s.salesCalls)}`,
      `GMV Rs ${s.gmv}, spend Rs ${s.spend}, ROAS ${String(s.roas)}x`,
      'Mandals with fewer than 25 farms are hidden to protect farm privacy.',
    ]);
  },
};

/** Wallet, live bookings and the next premium P1 days, for the dashboard. */
export const adsSnapshot = () => {
  const p1 = placement('PL-P1');
  const nextPremium = Array.from({ length: 21 }, (_, i) => day(i + 2))
    .map((date) => ({ date, line: fareLine(p1, date, 1200), seat: seats(p1, date) }))
    .filter((d) => num(d.line.fare) / num(p1.baseFare) >= 1.15)
    .slice(0, 4)
    .map((d) => ({ date: d.date, placement: `${p1.code} · ${p1.name}`, fare: d.line.fare, free: !d.seat.soldOut }));
  return { walletBalance: dec(wallet), liveBookings: BOOKINGS.filter((b) => b.status === 'LIVE').length, nextPremium };
};
/** Campaigns for the global search. */
export const campaignHits = () => CAMPAIGNS.map((c) => ({ id: c.campaignId, title: c.name, subtitle: `Campaign · ${c.status.toLowerCase()}` }));
