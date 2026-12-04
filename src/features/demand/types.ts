/* UI data needs of V-11 (Design Book p16). No schema is documented: confirm with the backend. */

/** GET /vendor/demand/skus (API #91). */
export interface DemandSku {
  sku: string;
  item: string;
  pack: string;
  /** Under 12 months of history: low confidence, labelled as such. */
  monthsOfHistory: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

/** GET /vendor/demand/skus/{sku}/forecast (API #92). */
export interface Forecast {
  sku: string;
  /** "12-week moving average with festival uplift" */
  basis: string;
  accuracyPct: number;
  weeksOfCover: number;
  points: { period: string; actual: number | null; forecast: number | null; low: number | null; high: number | null }[];
}

/** GET …/territory-offtake (API #93): own sales only. */
export interface TerritoryOfftake {
  months: string[];
  rows: { territory: string; values: (number | null)[] }[];
}

/** GET …/seasonal-index (API #94): 100 = an average month. */
export interface SeasonalIndex {
  months: { month: string; index: number }[];
}

/** GET /vendor/demand/replenishment-suggestions (API #95). */
export interface Suggestion {
  suggestionId: string;
  node: string;
  sku: string;
  item: string;
  suggestedQty: number;
  reason: string;
  status: 'OPEN' | 'ACCEPTED' | 'REJECTED';
  /** Draft quotation created on accept (API #96). */
  quotationId: string | null;
}
