import type { Decimal, IsoDateTime } from '@/api/types';
import type { RazorpayOrder } from '@/lib/razorpay';

/* UI data needs of the ads module V-15 to V-21 (Design Book p19–27). No schema is documented: confirm with the backend. */

/** GET /vendor/ads/overview (API #120). */
export interface AdsOverview {
  spend: Decimal;
  bookings: number;
  live: number;
  wallet: Decimal;
}

/** GET /vendor/ads/objectives (API #121). */
export interface Objective {
  key: string;
  label: string;
  description: string;
  destinations: string[];
  templateSets: string[];
}

/** GET /vendor/ads/eligible-products (API #122): own listed products only. */
export interface EligibleProduct {
  productId: string;
  name: string;
  pack: string;
  category: string;
  imageUrl: string | null;
  eligible: boolean;
  reason: string | null;
}

export interface Audience {
  territories: string[];
  ageBand: string;
  productionTypes: string[];
  b2c: boolean;
}

/** POST /vendor/ads/audience/estimate (API #126). Below `minFarms` (25) a booking is blocked. */
export interface AudienceEstimate {
  farms: number;
  minFarms: number;
  mandals: { mandal: string; farms: number }[];
  startingFare: Decimal;
  widening: string[];
  /** Why B2C is locked, or null when it may be switched on. */
  b2cLocked: string | null;
}

export type BookingStatus =
  | 'DRAFT'
  | 'HELD'
  | 'PENDING_AUTHORIZATION'
  | 'PENDING_VALIDATION'
  | 'RETURNED'
  | 'SCHEDULED'
  | 'LIVE'
  | 'COMPLETED'
  | 'CANCELLED';

/** GET /vendor/ads/bookings (API #136). */
export interface BookingRow {
  bookingId: string;
  number: string;
  placement: string | null;
  from: string | null;
  to: string | null;
  days: number;
  status: BookingStatus;
  paid: Decimal;
  nextStep: string | null;
}

/** GET /vendor/ads/bookings/{id} (API #137): the draft choices of the wizard and the status history. */
export interface BookingDetail extends BookingRow {
  objective: string | null;
  productIds: string[];
  audience: Audience | null;
  placementId: string | null;
  dates: string[];
  creativeId: string | null;
  destination: string | null;
  holdExpiresAt: IsoDateTime | null;
  timeline: { state: BookingStatus; at: IsoDateTime; by: string | null; note: string | null }[];
  returnReason: { code: string; label: string } | null;
  invoiceId: string | null;
  canCancel: boolean;
  /** 7 or more days before the start; the fare difference applies. */
  canChangeDates: boolean;
}

/** GET /vendor/ads/placements (API #127). */
export interface Placement {
  placementId: string;
  code: string;
  name: string;
  description: string;
  capacityPerDay: number;
  formats: string[];
  baseFare: Decimal;
}

/** GET /vendor/ads/placements/{id}/calendar?month= (API #128). */
export interface CalendarDay {
  date: string;
  fare: Decimal;
  bucket: 'LOW' | 'MID' | 'HIGH' | 'PEAK';
  sold: number;
  capacity: number;
  soldOut: boolean;
}

/** POST /vendor/ads/fare-quote (API #129). */
export interface FareQuote {
  lines: { date: string; base: Decimal; reach: number; season: number; fill: number; leadTime: number; fare: Decimal; clamped: 'FLOOR' | 'CEILING' | null }[];
  floor: Decimal;
  ceiling: Decimal;
  total: Decimal;
}

/** GET /vendor/ads/bookings/{id}/destinations (API #131). */
export interface Destination {
  key: string;
  label: string;
  allowed: boolean;
  reason: string | null;
}

/** GET /vendor/ads/bookings/{id}/review (API #133). */
export interface ReviewSummary {
  lines: { date: string; placement: string; fare: Decimal }[];
  discounts: { label: string; amount: Decimal }[];
  subtotal: Decimal;
  cgst: Decimal;
  sgst: Decimal;
  igst: Decimal;
  total: Decimal;
  walletBalance: Decimal;
  holdExpiresAt: IsoDateTime | null;
}

/** POST /vendor/ads/bookings/{id}/pay (API #134), POST /vendor/ads/wallet/topups (API #157). */
export interface PayStart {
  status: 'PAID' | 'AWAITING_PAYMENT';
  razorpay: RazorpayOrder | null;
}

/** GET /vendor/ads/bookings/{id}/refund-quote (API #139). */
export interface RefundQuote {
  refund: Decimal;
  fee: Decimal;
  policy: string;
}

/** GET /vendor/creatives/templates (API #143). */
export interface Template {
  templateId: string;
  name: string;
  objective: string;
  size: string;
  previewUrl: string | null;
}

/** GET/PUT /vendor/brand-kit (API #144, #145). */
export interface BrandKit {
  logoUrl: string | null;
  colors: string[];
  fonts: string[];
}

export type CreativeStatus = 'DRAFT' | 'CHECKED' | 'APPROVED' | 'RETURNED';

/** GET /vendor/creatives (API #147). */
export interface CreativeRow {
  creativeId: string;
  name: string;
  objective: string;
  status: CreativeStatus;
  updatedAt: IsoDateTime;
  thumbUrl: string | null;
}

/** One layer of a template-based creative; positions are % of the canvas. */
export interface Layer {
  layerId: string;
  kind: 'TEXT' | 'IMAGE' | 'SHAPE';
  name: string;
  locked: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  color?: string;
  size?: number;
  imageUrl?: string;
  /** Filled from the catalogue: name, pack or price. */
  bound?: 'NAME' | 'PACK' | 'PRICE';
}

/** GET /vendor/creatives/{id} (API #149). */
export interface CreativeDetail extends CreativeRow {
  width: number;
  height: number;
  background: string;
  layers: Layer[];
  /** Booking that waits for this creative to pass the checks again (API #138). */
  returnedBookingId: string | null;
}

/** POST /vendor/creatives/{id}/precheck (API #151). */
export interface Precheck {
  key: string;
  label: string;
  pass: boolean;
  detail: string | null;
}

/** POST /vendor/creatives/{id}/renditions (API #152). */
export interface Rendition {
  placement: string;
  width: number;
  height: number;
  url: string;
}

/** GET /vendor/ads/campaigns (API #153). */
export interface Campaign {
  campaignId: string;
  name: string;
  status: 'LIVE' | 'PAUSED' | 'ENDED';
  bookings: number;
  spend: Decimal;
  impressions: number;
  orders: number;
  roas: number;
}

/** GET /vendor/ads/campaigns/{id} (API #154). */
export interface CampaignDetail extends Campaign {
  conditions: { key: string; label: string; ok: boolean; detail: string | null }[];
  pauseReason: string | null;
  creditedSlotDays: number;
}

/** GET /vendor/ads/wallet (API #155). */
export interface Wallet {
  balance: Decimal;
  bonusRules: { minAmount: Decimal; bonusPct: number }[];
}

/** GET /vendor/ads/wallet/ledger (API #156). */
export interface LedgerRow {
  entryId: string;
  at: IsoDateTime;
  type: 'TOP_UP' | 'BONUS' | 'BOOKING' | 'REFUND' | 'CREDIT';
  description: string;
  amount: Decimal;
  balance: Decimal;
  /** Ad GST invoice (API #142). */
  invoiceId: string | null;
}

/** GET /vendor/ads/performance/summary (API #160). */
export interface PerfSummary {
  impressions: number;
  uniqueFarms: number;
  clicks: number;
  ctr: number;
  salesCalls: number;
  gmv: Decimal;
  spend: Decimal;
  roas: number;
}

/** GET /vendor/ads/performance/funnel (API #161). */
export interface PerfFunnel {
  steps: { label: string; value: number }[];
  weeks: { week: string; gmv: number; spend: number }[];
}

/** GET /vendor/ads/performance/by-territory (API #162): null = fewer than 25 farms, hidden. */
export interface TerritoryPerf {
  rowId: string;
  mandal: string;
  productionType: string;
  farms: number | null;
  impressions: number | null;
  clicks: number | null;
  orders: number | null;
  gmv: Decimal | null;
}
