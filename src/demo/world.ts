import { at, day, daysUntil, seeded } from './kit';

/**
 * The one sample vendor every demo screen shares: its company, catalogue, nodes, territories, team,
 * customers and stock. Fictional names; English only. Consignments, inventory, expiry, liquidation and
 * the dashboard all read the same batches, so their numbers agree.
 */

export const COMPANY = {
  vendorId: 'VND-0412',
  name: 'Harvest Line Agro Pvt Ltd',
  gstin: '36AAHCH4821K1Z5',
  pan: 'AAHCH4821K',
  city: 'Hyderabad',
  state: 'Telangana',
  bank: 'HDFC Bank ····4471',
};

export interface Product {
  itemId: string;
  sku: string;
  code: string;
  name: string;
  category: 'FEED' | 'VACCINE' | 'HEALTH' | 'MEDICINE' | 'EQUIPMENT';
  pack: string;
  mrp: number;
  price: number;
  /** Rupees FarmX pays the vendor per unit. */
  cost: number;
  gst: number;
  hsn: string;
  cold: boolean;
  /** 0 = no expiry. */
  shelfDays: number;
}

const p = (
  sku: string,
  code: string,
  name: string,
  category: Product['category'],
  pack: string,
  mrp: number,
  gst: number,
  hsn: string,
  shelfDays: number,
  cold = false,
): Product => ({
  itemId: `IT-${sku}`,
  sku,
  code,
  name,
  category,
  pack,
  mrp,
  price: Math.round(mrp * 0.93),
  cost: Math.round(mrp * 0.78),
  gst,
  hsn,
  cold,
  shelfDays,
});

export const PRODUCTS: readonly Product[] = [
  p('HL-FD-LM50', 'LM', 'Layer Mash Premium', 'FEED', '50 kg bag', 2350, 0, '23099010', 120),
  p('HL-FD-BS50', 'BS', 'Broiler Starter Crumble', 'FEED', '50 kg bag', 2650, 0, '23099010', 120),
  p('HL-FD-BF50', 'BF', 'Broiler Finisher Pellet', 'FEED', '50 kg bag', 2520, 0, '23099010', 120),
  p('HL-FD-PS25', 'PS', 'Pre-Starter Chick Crumble', 'FEED', '25 kg bag', 1480, 0, '23099010', 90),
  p('HL-VC-ND1K', 'ND', 'Lasota ND Vaccine', 'VACCINE', '1,000 doses', 420, 5, '30023000', 365, true),
  p('HL-VC-IB1K', 'IB', 'Gumboro IBD Vaccine', 'VACCINE', '1,000 doses', 560, 5, '30023000', 365, true),
  p('HL-VC-MK1K', 'MK', "Marek's HVT Vaccine", 'VACCINE', '1,000 doses', 890, 5, '30023000', 270, true),
  p('HL-HS-AD1L', 'AD', 'Vitamin AD3E Liquid', 'HEALTH', '1 L bottle', 640, 18, '23099090', 540),
  p('HL-HS-CA5L', 'CA', 'Calcium Plus Liquid', 'HEALTH', '5 L can', 1150, 18, '23099090', 540),
  p('HL-HS-EL1K', 'EL', 'Electrolyte Powder', 'HEALTH', '1 kg pouch', 380, 18, '23099090', 365),
  p('HL-HS-LT1L', 'LT', 'Liver Tonic', 'HEALTH', '1 L bottle', 520, 18, '23099090', 450),
  p('HL-HS-TB25', 'TB', 'Toxin Binder', 'HEALTH', '25 kg bag', 2900, 18, '23099090', 540),
  p('HL-MD-EN1L', 'EN', 'Enrofloxacin 10% Oral', 'MEDICINE', '1 L bottle', 780, 12, '30042099', 720),
  p('HL-MD-AM1K', 'AM', 'Amprolium Coccidiostat', 'MEDICINE', '1 kg pouch', 690, 12, '30049099', 720),
  p('HL-EQ-ND100', 'NP', 'Nipple Drinker Set', 'EQUIPMENT', '100 pieces', 3400, 18, '84368090', 0),
  p('HL-EQ-BH01', 'BH', 'Gas Brooder Heater', 'EQUIPMENT', '1 unit', 6800, 18, '84362900', 0),
];

export const productBySku = (sku: string) => PRODUCTS.find((x) => x.sku === sku) ?? (PRODUCTS[0] as Product);
export const productName = (x: Product) => `${x.name} ${x.pack}`;

export const CATEGORIES = [
  { code: 'FEED', label: 'Poultry feed' },
  { code: 'VACCINE', label: 'Vaccines' },
  { code: 'HEALTH', label: 'Health & supplements' },
  { code: 'MEDICINE', label: 'Medicines' },
  { code: 'EQUIPMENT', label: 'Farm equipment' },
] as const;

export interface Node {
  nodeId: string;
  name: string;
  city: string;
  status: 'OK' | 'DEGRADED';
  cold: boolean;
  capacity: number;
  zones: { zoneId: string; name: string }[];
}

export const NODES: readonly Node[] = [
  {
    nodeId: 'N-HYD',
    name: 'Hyderabad DC',
    city: 'Hyderabad',
    status: 'OK',
    cold: true,
    capacity: 9000,
    zones: [
      { zoneId: 'Z-HYD-A', name: 'Ambient A' },
      { zoneId: 'Z-HYD-B', name: 'Ambient B' },
      { zoneId: 'Z-HYD-C', name: 'Cold room' },
    ],
  },
  {
    nodeId: 'N-VJA',
    name: 'Vijayawada Depot',
    city: 'Vijayawada',
    status: 'OK',
    cold: true,
    capacity: 6000,
    zones: [
      { zoneId: 'Z-VJA-A', name: 'Ambient A' },
      { zoneId: 'Z-VJA-C', name: 'Cold room' },
    ],
  },
  {
    nodeId: 'N-WGL',
    name: 'Warangal Depot',
    city: 'Warangal',
    status: 'DEGRADED',
    cold: false,
    capacity: 4000,
    zones: [{ zoneId: 'Z-WGL-A', name: 'Ambient A' }],
  },
];
export const nodeById = (id: string) => NODES.find((n) => n.nodeId === id) ?? (NODES[0] as Node);
export const DEGRADED_NOTE = 'Forklift down since 06:40: dispatches run from Hyderabad DC until it is fixed.';

export const DISTRICTS = [
  { code: 'TG-HYD', label: 'Hyderabad', parent: 'Telangana' },
  { code: 'TG-RRD', label: 'Rangareddy', parent: 'Telangana' },
  { code: 'TG-MDL', label: 'Medchal-Malkajgiri', parent: 'Telangana' },
  { code: 'TG-SDP', label: 'Siddipet', parent: 'Telangana' },
  { code: 'TG-WGL', label: 'Warangal', parent: 'Telangana' },
  { code: 'TG-KRN', label: 'Karimnagar', parent: 'Telangana' },
  { code: 'TG-KMM', label: 'Khammam', parent: 'Telangana' },
  { code: 'TG-NLG', label: 'Nalgonda', parent: 'Telangana' },
  { code: 'AP-KRI', label: 'Krishna', parent: 'Andhra Pradesh' },
  { code: 'AP-GNT', label: 'Guntur', parent: 'Andhra Pradesh' },
  { code: 'AP-EGD', label: 'East Godavari', parent: 'Andhra Pradesh' },
  { code: 'AP-WGD', label: 'West Godavari', parent: 'Andhra Pradesh' },
  { code: 'AP-CTR', label: 'Chittoor', parent: 'Andhra Pradesh' },
  { code: 'AP-PKS', label: 'Prakasam', parent: 'Andhra Pradesh' },
] as const;
export const districtLabel = (code: string) => DISTRICTS.find((d) => d.code === code)?.label ?? code;

export const REPS = [
  { repId: 'REP-01', name: 'Ravi Kumar', phone: '+91 98•••• 4102', districts: ['TG-HYD', 'TG-RRD', 'TG-MDL'] },
  { repId: 'REP-02', name: 'Priya Reddy', phone: '+91 97•••• 2210', districts: ['TG-WGL', 'TG-KRN', 'TG-SDP'] },
  { repId: 'REP-03', name: 'Suresh Naidu', phone: '+91 99•••• 8834', districts: ['AP-KRI', 'AP-GNT', 'AP-PKS'] },
  { repId: 'REP-04', name: 'Anitha Rao', phone: '+91 96•••• 5507', districts: ['AP-EGD', 'AP-WGD'] },
  { repId: 'REP-05', name: 'Kiran Varma', phone: '+91 90•••• 7781', districts: ['TG-NLG', 'TG-KMM', 'AP-CTR'] },
] as const;
export const repFor = (district: string) => REPS.find((r) => (r.districts as readonly string[]).includes(district)) ?? REPS[0];

const FARM_NAMES = [
  'Sai Krishna Poultry', 'Venkateswara Layer Farm', 'Green Valley Broilers', 'Lakshmi Hatcheries', 'Sri Rama Poultry',
  'Anjaneya Broiler Farm', 'Balaji Layers', 'Golden Egg Farms', 'Shiva Poultry', 'Durga Broilers', 'Padma Layer Farm',
  'Royal Chicks', 'Sunrise Poultry', 'Nandi Farms', 'Kaveri Broilers', 'Godavari Layers', 'Krishna Valley Farms',
  'Deccan Poultry', 'Sapthagiri Farms', 'Vasavi Broilers', 'Annapurna Layers', 'Tirumala Poultry', 'Jyothi Farms',
  'Pragathi Broilers',
];
const OWNERS = [
  'K. Ramesh', 'P. Srinivas', 'M. Lakshmi', 'B. Venkat', 'G. Naresh', 'T. Sravani', 'D. Mahesh', 'S. Anil', 'Ch. Rajesh',
  'N. Swathi', 'V. Prasad', 'R. Kavitha',
];

export interface Farm {
  farmId: string;
  name: string;
  owner: string;
  district: string;
  birds: number;
  type: 'Layer' | 'Broiler' | 'Breeder';
}

const fr = seeded(7);
export const FARMS: readonly Farm[] = FARM_NAMES.map((name, i) => ({
  farmId: `FARM-${String(3100 + i * 7)}`,
  name,
  owner: OWNERS[i % OWNERS.length] as string,
  district: (DISTRICTS[(i * 5) % DISTRICTS.length] as (typeof DISTRICTS)[number]).code,
  birds: fr.int(4, 60) * 500,
  type: name.includes('Layer') || name.includes('Egg') ? 'Layer' : name.includes('Hatch') ? 'Breeder' : fr.pick(['Broiler', 'Layer', 'Broiler'] as const),
}));

/** The vendor's own team (V-14a). The first four are the demo sign-ins. */
export const TEAM = [
  { userId: 'demo-admin', name: 'Demo Vendor Administrator', email: 'demo@vendor.test', role: 'admin' as const },
  { userId: 'demo-marketing', name: 'Demo Marketing', email: 'marketing@vendor.test', role: 'marketing' as const },
  { userId: 'demo-viewer', name: 'Demo Viewer', email: 'viewer@vendor.test', role: 'viewer' as const },
  { userId: 'demo-field', name: 'Demo Field Executive', email: 'field@vendor.test', role: 'field' as const },
  { userId: 'USR-2201', name: 'Arjun Mehta', email: 'arjun.mehta@harvestline.example', role: 'admin' as const },
  { userId: 'USR-2207', name: 'Neha Kapoor', email: 'neha.kapoor@harvestline.example', role: 'marketing' as const },
  { userId: 'USR-2214', name: 'Rahul Iyer', email: 'rahul.iyer@harvestline.example', role: 'viewer' as const },
];

/** A picture for evidence and receipts: an inline SVG, so nothing is fetched. */
export function photo(caption: string, hue = 140) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${String(hue)} 35% 32%)"/><stop offset="1" stop-color="hsl(${String(hue + 30)} 30% 16%)"/></linearGradient></defs>
<rect width="640" height="420" fill="url(#g)"/>
<g fill="hsl(${String(hue)} 25% 70%)" opacity=".85"><rect x="150" y="190" width="110" height="130" rx="10"/><rect x="270" y="170" width="110" height="150" rx="10"/><rect x="390" y="200" width="100" height="120" rx="10"/></g>
<rect x="120" y="318" width="400" height="16" rx="4" fill="hsl(${String(hue)} 15% 55%)"/>
<text x="24" y="392" font-family="Inter,Arial,sans-serif" font-size="20" fill="#fff" opacity=".92">${caption}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// ── Stock: consignments → batches (one product each) ──

export interface Batch {
  batchId: string;
  batch: string;
  sku: string;
  item: string;
  category: Product['category'];
  nodeId: string;
  zoneId: string;
  bin: string;
  consignmentId: string;
  receivedAt: string;
  expiresOn: string;
  shelfDays: number;
  received: number;
  sold: number;
  settled: number;
  damaged: number;
  cost: number;
  weeklyOfftake: number;
}

export interface Consignment {
  consignmentId: string;
  nodeId: string;
  receivedAt: string;
  ageDays: number;
}

const sr = seeded(2026);
const AGES = [3, 8, 14, 21, 29, 38, 47, 58, 71, 86, 104, 126, 152, 168, 186];
export const CONSIGNMENTS: Consignment[] = AGES.map((age, i) => ({
  consignmentId: `CN-${String(26140 - i * 9)}`,
  nodeId: (NODES[i % 3 === 2 ? 2 : i % 2] as Node).nodeId,
  receivedAt: at(-age, 9 + (i % 6), (i * 13) % 60),
  ageDays: age,
}));

const yymm = (iso: string) => iso.slice(2, 4) + iso.slice(5, 7);

export const BATCHES: Batch[] = CONSIGNMENTS.flatMap((c, ci) => {
  const count = 2 + (ci % 3);
  return Array.from({ length: count }, (_, li) => {
    const prod = PRODUCTS[(ci * 3 + li * 5) % PRODUCTS.length] as Product;
    const node = nodeById(c.nodeId);
    const zone = (prod.cold && node.cold ? node.zones.find((z) => z.name === 'Cold room') : node.zones[li % node.zones.length]) ?? (node.zones[0] as Node['zones'][number]);
    const madeAgo = c.ageDays + sr.int(8, 30);
    const shelf = prod.shelfDays === 0 ? 3650 : prod.shelfDays;
    const bulky = prod.category === 'FEED' || prod.code === 'TB';
    const received = bulky ? sr.int(16, 48) * 10 : prod.category === 'EQUIPMENT' ? sr.int(4, 16) * 5 : sr.int(12, 40) * 10;
    const soldShare = Math.min(0.96, (c.ageDays / 120) * (0.55 + sr.next() * 0.45));
    const damaged = sr.chance(0.16) ? sr.int(2, 9) : 0;
    const sold = Math.min(received - damaged, Math.round(received * soldShare));
    const settled = Math.round(sold * (c.ageDays > 21 ? 0.9 + sr.next() * 0.1 : 0.45 + sr.next() * 0.3));
    return {
      batchId: `BT-${String(5200 + ci * 10 + li)}`,
      batch: `${prod.code}${yymm(at(-madeAgo))}${String.fromCharCode(65 + li)}`,
      sku: prod.sku,
      item: productName(prod),
      category: prod.category,
      nodeId: node.nodeId,
      zoneId: zone.zoneId,
      bin: `${String.fromCharCode(65 + ((ci + li) % 4))}-${String(1 + ((ci * 2 + li) % 6)).padStart(2, '0')}-${String(1 + (li % 3))}`,
      consignmentId: c.consignmentId,
      receivedAt: c.receivedAt,
      expiresOn: day(shelf - madeAgo),
      shelfDays: shelf,
      received,
      sold,
      settled,
      damaged,
      cost: prod.cost,
      weeklyOfftake: Math.max(1, Math.round((sold / Math.max(1, c.ageDays)) * 7)),
    };
  });
});

export const unsoldOf = (b: Batch) => Math.max(0, b.received - b.sold - b.damaged);
export const daysLeftOf = (b: Batch) => daysUntil(`${b.expiresOn}T12:00:00`);
/** Ladder tier by days to expiry (V-10 / V-22): 0 = safe. */
export const ladderTierOf = (b: Batch) => {
  const d = daysLeftOf(b);
  return d < 0 ? 4 : d <= 30 ? 3 : d <= 60 ? 2 : d <= 90 ? 1 : 0;
};
export const ageOf = (b: Batch) => daysUntil(b.receivedAt) * -1;
/** Unsold units count as flagged once they near expiry or pass day 150. */
export const isFlagged = (b: Batch) => unsoldOf(b) > 0 && (ladderTierOf(b) > 0 || ageOf(b) >= 150);
export const batchById = (id: string) => BATCHES.find((b) => b.batchId === id);

/** Value and units per position state (the arc donut on V-03 / V-07). */
export function positionOf(batches: readonly Batch[]) {
  const sum = { settled: [0, 0], soldNotSettled: [0, 0], unsoldInDate: [0, 0], flagged: [0, 0] } as Record<string, [number, number]>;
  const add = (k: string, units: number, cost: number) => {
    const s = sum[k] as [number, number];
    s[0] += units * cost;
    s[1] += units;
  };
  for (const b of batches) {
    add('settled', b.settled, b.cost);
    add('soldNotSettled', b.sold - b.settled, b.cost);
    add(isFlagged(b) ? 'flagged' : 'unsoldInDate', unsoldOf(b), b.cost);
  }
  return (['settled', 'soldNotSettled', 'unsoldInDate', 'flagged'] as const).map((state) => ({
    state,
    value: (sum[state] as [number, number])[0].toFixed(2),
    units: (sum[state] as [number, number])[1],
  }));
}

/** "Q3 FY 2026-27" for today (Indian financial year from April). */
export function fiscalQuarter() {
  const d = new Date();
  const fyStart = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  const q = Math.floor(((d.getMonth() + 9) % 12) / 3) + 1;
  return `Q${String(q)} FY ${String(fyStart)}-${String((fyStart + 1) % 100).padStart(2, '0')}`;
}
