import type { MasterItem } from '@/api/master';
import type { CatalogueItem, Correction, ItemField, ItemState, ItemVersion, StorefrontPreview, VersionDiff } from '@/features/catalogue/types';
import type { UploadDetail, UploadRow, ValidationRow } from '@/features/product-info/types';

import { at, csvFile, dec, find, list, newId, nowIso, page, pdfFile, refuse, type Handlers } from '../kit';
import { CATEGORIES, COMPANY, DISTRICTS, PRODUCTS, photo, type Product } from '../world';

// ── Master data (API #17–20) ──

const DOCUMENT_TYPES: MasterItem[] = [
  { code: 'GST_CERT', label: 'GST registration certificate', mandatory: true, kind: 'DOCUMENT' },
  { code: 'PAN', label: 'Company PAN card', mandatory: true, kind: 'DOCUMENT' },
  { code: 'CHEQUE', label: 'Cancelled cheque', mandatory: true, kind: 'DOCUMENT' },
  { code: 'INCORPORATION', label: 'Certificate of incorporation', mandatory: true, kind: 'DOCUMENT' },
  { code: 'DRUG_LICENCE', label: 'Drug licence (vaccines and medicines)', mandatory: false, kind: 'DOCUMENT' },
  { code: 'FSSAI', label: 'FSSAI licence (feed and supplements)', mandatory: false, kind: 'DOCUMENT' },
  { code: 'ISO_9001', label: 'ISO 9001', kind: 'CERTIFICATION' },
  { code: 'GMP', label: 'GMP certificate', kind: 'CERTIFICATION' },
  { code: 'BIS', label: 'BIS mark licence', kind: 'CERTIFICATION' },
];

const REASONS: Record<string, MasterItem[]> = {
  CATALOGUE_CORRECTION: [
    { code: 'WRONG_COMPOSITION', label: 'Composition is wrong' },
    { code: 'WRONG_DOSAGE', label: 'Dosage is wrong' },
    { code: 'WRONG_PACK', label: 'Pack size is wrong' },
    { code: 'CLAIM_NOT_ALLOWED', label: 'Claim is not allowed' },
    { code: 'WORDING', label: 'Spelling or wording' },
    { code: 'OTHER', label: 'Something else' },
  ],
  LEAD_DISPUTE: [
    { code: 'NOT_A_FARM', label: 'Not a poultry farm' },
    { code: 'DUPLICATE', label: 'Duplicate of an earlier lead' },
    { code: 'WRONG_NUMBER', label: 'Number does not reach the farm' },
    { code: 'OUTSIDE_TERRITORY', label: 'Outside our territory' },
    { code: 'NO_INTENT', label: 'Farm did not ask for us' },
  ],
};

// ── Catalogue (V-05) ──

const FACTS: Record<Product['category'], { composition: string; dosage: string; storage: string; claim: string }> = {
  FEED: { composition: 'Maize, soybean meal, rice bran, limestone, vitamin and mineral premix; crude protein 21%', dosage: 'Free choice from day 0 to day 21', storage: 'Cool, dry place off the floor', claim: 'Steady weight gain with a low feed conversion ratio' },
  VACCINE: { composition: 'Live attenuated virus, freeze-dried, at least 10^6 EID50 per dose', dosage: 'One drop per bird, eye or nose, at day 7', storage: '2 to 8 °C, never frozen', claim: 'Protects the flock against field outbreaks' },
  HEALTH: { composition: 'Vitamins A, D3, E and B-complex with electrolytes', dosage: '1 ml per 2 litres of drinking water for 5 days', storage: 'Below 25 °C, away from sunlight', claim: 'Helps birds recover from heat and transport stress' },
  MEDICINE: { composition: 'Enrofloxacin 10% w/v oral solution', dosage: '1 ml per litre of water for 3 to 5 days; 7-day withdrawal', storage: 'Below 30 °C', claim: 'Treats respiratory and gut infections on a vet’s advice' },
  EQUIPMENT: { composition: 'Food-grade polypropylene, UV-stabilised', dosage: 'Not applicable', storage: 'Indoors', claim: 'Easy to clean and lasts several flocks' },
};
const STATES: ItemState[] = ['WAITING', 'WAITING', 'CHANGED', 'NEW', 'VERIFIED', 'VERIFIED', 'WAITING', 'VERIFIED', 'WAIVED', 'WAITING', 'NEW', 'VERIFIED', 'CHANGED', 'VERIFIED', 'WAITING', 'VERIFIED'];

const fieldsOf = (p: Product, state: ItemState): ItemField[] => {
  const f = FACTS[p.category];
  const rows: [string, string, string | null, string][] = [
    ['name', 'Listing name', p.name, 'FarmX content team'],
    ['pack', 'Pack size', p.pack, 'Your product file'],
    ['composition', 'Composition', f.composition, 'Your product file'],
    ['dosage', 'Dosage and use', f.dosage, 'Your product file'],
    ['claim', 'Headline claim', f.claim, 'FarmX content team'],
    ['storage', 'Storage', f.storage, 'Your product file'],
    ['shelfLife', 'Shelf life', p.shelfDays === 0 ? 'No expiry' : `${String(p.shelfDays)} days from manufacture`, 'Lab report'],
    ['hsn', 'HSN code', p.hsn, 'Your product file'],
    ['gst', 'GST rate', `${String(p.gst)}%`, 'Your product file'],
  ];
  return rows.map(([key, label, value, source], i) => ({
    key,
    label,
    value,
    source,
    state: state === 'NEW' ? 'WAITING' : state === 'WAITING' && (i === 2 || i === 4) ? 'WAITING' : state === 'CHANGED' && key === 'composition' ? 'CHANGED' : 'VERIFIED',
  }));
};

type Item = CatalogueItem & { corrections: Correction[]; versions: (ItemVersion & { changes: VersionDiff['changes'] })[]; product: Product };
const ITEMS: Item[] = PRODUCTS.map((p, i) => {
  const state = STATES[i] ?? 'VERIFIED';
  const f = FACTS[p.category];
  const corrections: Correction[] =
    i === 0 || i === 6
      ? [{ correctionId: `COR-${String(300 + i)}`, fieldLabel: 'Composition', requested: `${f.composition} (revised label)`, reason: 'Composition is wrong', status: 'OPEN', createdAt: at(-3 - i, 14), note: null }]
      : i === 4
        ? [{ correctionId: 'COR-288', fieldLabel: 'Pack size', requested: p.pack, reason: 'Pack size is wrong', status: 'APPROVED', createdAt: at(-26, 11), note: 'Fixed in version 3.' }]
        : [];
  const versions = [
    { version: 1, by: 'FarmX content team', what: 'Listing drafted', source: 'Your product file', at: at(-60 + i, 11), changes: [{ field: 'Listing name', before: null, after: p.name }] },
    { version: 2, by: 'FarmX content team', what: 'Claim reworded', source: 'FarmX content team', at: at(-30 + i, 16), changes: [{ field: 'Headline claim', before: 'Best in the market', after: f.claim }] },
    ...(state === 'CHANGED'
      ? [{ version: 3, by: 'Product info upload', what: 'Composition changed by your new file', source: 'Your product file', at: at(-2, 12), changes: [{ field: 'Composition', before: f.composition.replace(/\d+%/, '19%'), after: f.composition }] }]
      : []),
  ];
  return {
    itemId: p.itemId,
    name: p.name,
    pack: p.pack,
    category: CATEGORIES.find((c) => c.code === p.category)?.label ?? p.category,
    state,
    changedAt: versions[versions.length - 1]?.at ?? at(-30),
    openCorrections: corrections.filter((c) => c.status === 'OPEN').length,
    fields: fieldsOf(p, state),
    priceTiers: [
      { label: '1 to 9 packs', minQty: 1, price: dec(p.price) },
      { label: '10 to 49 packs', minQty: 10, price: dec(p.price * 0.97) },
      { label: '50 packs or more', minQty: 50, price: dec(p.price * 0.94) },
    ],
    corrections,
    versions,
    product: p,
  };
});
const item = (id: string | undefined) => find(ITEMS, (x) => x.itemId === id, 'Item');
const row = ({ fields: _f, priceTiers: _p, corrections: _c, versions: _v, product: _pr, ...r }: Item) => r;
const detail = ({ corrections: _c, versions: _v, product: _p, ...d }: Item): CatalogueItem => d;
const touch = (i: Item) => {
  i.changedAt = nowIso();
  if (i.state !== 'WAIVED' && i.fields.every((f) => f.state === 'VERIFIED') && i.openCorrections === 0) i.state = 'VERIFIED';
};

// ── Product information uploads (V-04b) ──

const COLUMNS = ['sku', 'product', 'pack', 'composition', 'shelfLifeDays', 'storage', 'hsn', 'gstRate'] as const;
const valuesOf = (p: Product): Record<string, string> => ({
  sku: p.sku,
  product: p.name,
  pack: p.pack,
  composition: FACTS[p.category].composition,
  shelfLifeDays: String(p.shelfDays),
  storage: FACTS[p.category].storage,
  hsn: p.hsn,
  gstRate: String(p.gst),
});
const errorsOf = (v: Record<string, string>): ValidationRow['errors'] => {
  const errors: ValidationRow['errors'] = [];
  for (const f of ['product', 'pack', 'storage'] as const) if ((v[f] ?? '').trim() === '') errors.push({ field: f, message: 'Fill this in.' });
  if ((v.composition ?? '').trim().length < 6) errors.push({ field: 'composition', message: 'Write the full composition from the label.' });
  if (!/^\d+$/.test(v.shelfLifeDays ?? '') || Number(v.shelfLifeDays) > 1095) errors.push({ field: 'shelfLifeDays', message: 'Shelf life is a whole number of days, up to 1095 (0 if it does not expire).' });
  if (!/^\d{8}$/.test(v.hsn ?? '')) errors.push({ field: 'hsn', message: 'HSN code has 8 digits.' });
  if (!['0', '5', '12', '18', '28'].includes((v.gstRate ?? '').trim())) errors.push({ field: 'gstRate', message: 'GST rate is 0, 5, 12, 18 or 28.' });
  return errors;
};
const validate = (rowId: string, rowNo: number, values: Record<string, string>): ValidationRow => {
  const errors = errorsOf(values);
  return { rowId, rowNo, product: values.product || `Row ${String(rowNo)}`, state: errors.length === 0 ? 'GOOD' : 'WAITING', values, errors };
};
const counted = (u: UploadDetail): UploadDetail => ({ ...u, rowsGood: u.rows.filter((r) => r.state === 'GOOD').length, rowsWaiting: u.rows.filter((r) => r.state === 'WAITING').length });
const sheet = (products: readonly Product[], broken: (i: number, v: Record<string, string>) => Record<string, string>) =>
  products.map((p, i) => validate(`ROW-${p.sku}-${String(i)}`, i + 2, broken(i, valuesOf(p))));

const UPLOADS: UploadDetail[] = [
  counted({
    uploadId: 'UPL-212',
    fileName: 'harvest-line-vaccines-and-medicines.xlsx',
    uploadedAt: at(-4, 15, 20),
    uploadedBy: 'Arjun Mehta',
    status: 'DONE',
    rowsGood: 0,
    rowsWaiting: 0,
    rows: sheet(
      PRODUCTS.filter((p) => p.category === 'VACCINE' || p.category === 'MEDICINE'),
      (i, v) => (i === 1 ? { ...v, hsn: '3002' } : i === 3 ? { ...v, gstRate: '15', composition: '' } : v),
    ),
  }),
  counted({
    uploadId: 'UPL-187',
    fileName: 'harvest-line-feed-and-health.xlsx',
    uploadedAt: at(-38, 11, 5),
    uploadedBy: 'Arjun Mehta',
    status: 'DONE',
    rowsGood: 0,
    rowsWaiting: 0,
    rows: sheet(
      PRODUCTS.filter((p) => p.category === 'FEED' || p.category === 'HEALTH'),
      (_i, v) => v,
    ),
  }),
  { uploadId: 'UPL-171', fileName: 'product-facts-old-format.xls', uploadedAt: at(-52, 10, 40), uploadedBy: 'Arjun Mehta', status: 'FAILED', rowsGood: 0, rowsWaiting: 0, rows: [] },
];
const upload = (id: string | undefined) => find(UPLOADS, (u) => u.uploadId === id, 'Upload');

export const catalogue: Handlers = {
  getMasterProductCategories: (): MasterItem[] => CATEGORIES.map((c) => ({ ...c })),
  getMasterDocumentTypes: () => DOCUMENT_TYPES,
  getMasterTerritories: (): MasterItem[] => DISTRICTS.map((d) => ({ ...d })),
  getMasterReasonCodes: ({ query }) => REASONS[String(query.group ?? 'CATALOGUE_CORRECTION')] ?? [],

  getVendorProductInfoTemplate: ({ query }) =>
    query.file === 'listing-guide'
      ? pdfFile('farmx-listing-guide', 'FarmX listing guide', [
          'One row per product and pack size. Keep the SKU the same as on your invoice.',
          'Composition: copy it word for word from the printed label.',
          'Shelf life in days from manufacture; 0 when the product does not expire.',
          'HSN code: 8 digits. GST rate: 0, 5, 12, 18 or 28.',
          'Claims must match the label and your licence. FarmX rewrites the listing copy.',
          'Photos: front, back and label close-up, at least 1200 px on the long side.',
          'After upload, fix each row in red, then check every field on Catalogue check.',
        ])
      : csvFile('farmx-product-template', [Object.fromEntries(COLUMNS.map((c) => [c, '']))]),
  getVendorProductInfoUploads: (input) => list<UploadRow>(UPLOADS.map(({ rows: _r, ...u }) => u), input, 'uploadedAt'),
  getVendorProductInfoUploadsById: ({ params }): UploadDetail => upload(params.id),
  postVendorProductInfoUploads: ({ body }): UploadRow => {
    const file = body.file instanceof File ? body.file : null;
    if (file === null) return refuse('Choose a file to upload.');
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) refuse('Upload the FarmX template as .xlsx or .csv.', 'UNSUPPORTED_FILE');
    const picked = PRODUCTS.filter((_p, i) => i % 3 === UPLOADS.length % 3).slice(0, 5);
    const u = counted({
      uploadId: newId('UPL'),
      fileName: file.name,
      uploadedAt: nowIso(),
      uploadedBy: 'Demo Vendor Administrator',
      status: 'DONE',
      rowsGood: 0,
      rowsWaiting: 0,
      rows: sheet(picked, (i, v) => (i === 2 ? { ...v, shelfLifeDays: 'two years' } : v)),
    });
    UPLOADS.unshift(u);
    const { rows: _r, ...summary } = u;
    return summary;
  },
  patchVendorProductInfoUploadsByIdRowsByRowId: ({ params, body }): ValidationRow => {
    const u = upload(params.id);
    const before = find(u.rows, (r) => r.rowId === params.rowId, 'Row');
    const next = validate(before.rowId, before.rowNo, { ...before.values, ...(body.values as Record<string, string>) });
    Object.assign(u, counted({ ...u, rows: u.rows.map((r) => (r.rowId === next.rowId ? next : r)) }));
    return next;
  },

  getVendorCatalogueItems: (input) => {
    const { state, category, q } = input.query;
    const label = CATEGORIES.find((c) => c.code === category)?.label;
    const needle = typeof q === 'string' ? q.toLowerCase() : '';
    return page(
      ITEMS.filter((i) => (state === undefined || i.state === state) && (label === undefined || i.category === label) && (needle === '' || `${i.name} ${i.product.sku}`.toLowerCase().includes(needle))).map(row),
      input,
    );
  },
  getVendorCatalogueItemsById: ({ params }) => detail(item(params.id)),
  getVendorCatalogueItemsByIdStorefrontPreview: ({ params }): StorefrontPreview => {
    const i = item(params.id);
    const value = (k: string) => i.fields.find((f) => f.key === k)?.value ?? '';
    return {
      title: value('name'),
      subtitle: `${i.pack} · ${COMPANY.name}`,
      imageUrl: photo(i.name, [140, 28, 200, 330, 50][CATEGORIES.findIndex((c) => c.label === i.category)] ?? 140),
      badges: [...(i.product.cold ? ['Cold chain'] : []), 'ISO 9001', ...(i.state === 'VERIFIED' ? ['Vendor checked'] : [])],
      highlights: [value('claim'), value('dosage'), `Storage: ${value('storage')}`].filter((h) => h !== '' && h !== 'Not applicable'),
      priceText: `₹${i.priceTiers[0]?.price ?? '0'} per pack`,
    };
  },
  postVendorCatalogueItemsByIdFieldsByFieldKeyVerify: ({ params }) => {
    const i = item(params.id);
    const f = find(i.fields, (x) => x.key === params.fieldKey, 'Field');
    f.state = 'VERIFIED';
    touch(i);
    return { itemId: i.itemId, fieldKey: f.key, state: f.state };
  },
  postVendorCatalogueItemsByIdVerify: ({ params }) => {
    const i = item(params.id);
    if (i.openCorrections > 0) refuse('Wait until FarmX answers the open correction.', 'CONFLICT');
    i.fields.forEach((f) => (f.state = 'VERIFIED'));
    i.state = 'VERIFIED';
    i.changedAt = nowIso();
    return { itemId: i.itemId, state: i.state };
  },
  getVendorCatalogueItemsByIdCorrections: ({ params }) => item(params.id).corrections,
  postVendorCatalogueItemsByIdCorrections: ({ params, body }): Correction => {
    const i = item(params.id);
    const field = find(i.fields, (f) => f.key === body.fieldKey, 'Field');
    const reason = REASONS.CATALOGUE_CORRECTION?.find((r) => r.code === body.reasonCode);
    if (reason === undefined) return refuse('Pick a reason.');
    if (String(body.requestedValue ?? '').trim() === '') refuse('Write the correct value.');
    const c: Correction = { correctionId: newId('COR'), fieldLabel: field.label, requested: String(body.requestedValue), reason: reason.label, status: 'OPEN', createdAt: nowIso(), note: null };
    i.corrections.unshift(c);
    i.openCorrections += 1;
    if (i.state === 'VERIFIED') i.state = 'WAITING';
    return c;
  },
  getVendorCatalogueItemsByIdVersions: ({ params }): ItemVersion[] => item(params.id).versions.map(({ changes: _c, ...v }) => v).reverse(),
  getVendorCatalogueItemsByIdVersionsByVDiff: ({ params }): VersionDiff => {
    const v = find(item(params.id).versions, (x) => String(x.version) === params.v, 'Version');
    return { version: v.version, changes: v.changes };
  },
};

/** Items the vendor still has to check (menu count on Catalogue check). */
export const catalogueChecks = () => ITEMS.filter((i) => i.state !== 'VERIFIED' && i.state !== 'WAIVED').length;
