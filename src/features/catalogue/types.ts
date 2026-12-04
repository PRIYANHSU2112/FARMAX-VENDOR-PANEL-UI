import type { Decimal, IsoDateTime } from '@/api/types';

/* UI data needs of V-05 (Design Book p8). No schema is documented: confirm with the backend. */

export type ItemState = 'NEW' | 'CHANGED' | 'WAITING' | 'VERIFIED' | 'WAIVED';

/** GET /vendor/catalogue/items (API #48). */
export interface CatalogueRow {
  itemId: string;
  name: string;
  pack: string;
  category: string;
  state: ItemState;
  changedAt: IsoDateTime;
  openCorrections: number;
}

export interface ItemField {
  key: string;
  label: string;
  value: string | null;
  /** Vendor file, FarmX content team, lab report… */
  source: string;
  state: 'VERIFIED' | 'WAITING' | 'CHANGED';
}

/** GET /vendor/catalogue/items/{id} (API #49). */
export interface CatalogueItem extends CatalogueRow {
  fields: ItemField[];
  /** Published by FarmX: read-only for the vendor. */
  priceTiers: { label: string; minQty: number; price: Decimal }[];
}

/** GET …/storefront-preview (API #50). */
export interface StorefrontPreview {
  title: string;
  subtitle: string;
  imageUrl: string | null;
  badges: string[];
  highlights: string[];
  priceText: string | null;
}

/** GET/POST …/corrections (API #53, #54). */
export interface Correction {
  correctionId: string;
  fieldLabel: string;
  requested: string;
  reason: string;
  status: 'OPEN' | 'APPROVED' | 'REJECTED';
  createdAt: IsoDateTime;
  note: string | null;
}

/** GET …/versions (API #55). */
export interface ItemVersion {
  version: number;
  by: string;
  what: string;
  source: string;
  at: IsoDateTime;
}

/** GET …/versions/{v}/diff (API #56). */
export interface VersionDiff {
  version: number;
  changes: { field: string; before: string | null; after: string | null }[];
}

