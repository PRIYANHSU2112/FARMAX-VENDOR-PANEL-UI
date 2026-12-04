import {
  Activity,
  Ban,
  Bell,
  Boxes,
  CircleCheck,
  CircleX,
  Clock,
  FileText,
  IndianRupee,
  Layers,
  LifeBuoy,
  Package,
  Phone,
  RotateCcw,
  ShoppingCart,
  Sprout,
  Star,
  Stethoscope,
  Tag,
  TriangleAlert,
  Truck,
  Users,
  Wallet,
  Warehouse,
  type LucideIcon,
} from 'lucide-react';

import type { KpiSpec, Tone } from './types';

// State words first (they say what to do), then the subject of the number. First match wins.
const RULES: [RegExp, LucideIcon][] = [
  [/inactive|disabled|suspend|block|revoked/i, Ban],
  [/cancel|reject|fail|declin|out of stock/i, CircleX],
  [/\blate\b|breach|overdue|expir|alert|critical|low stock|discrepan/i, TriangleAlert],
  [/refund|return|reversal/i, RotateCcw],
  [
    /pending|to review|in review|under review|waiting|awaiting|queued|draft|scheduled|\bdue\b/i,
    Clock,
  ],
  [/active|deliver|approv|complet|resolv|done|verified|paid|publish/i, CircleCheck],
  [/order|cart/i, ShoppingCart],
  [/sale|value|revenue|gmv|amount|price|cost|spend|earning|payout/i, IndianRupee],
  [/wallet|balance|credit|ledger|invoice/i, Wallet],
  [/ticket|support|complaint/i, LifeBuoy],
  [/call/i, Phone],
  [/\bvet|consult|\bcases?\b|disease/i, Stethoscope],
  [/farm|flock|shed|bird/i, Sprout],
  [/customer|user|farmer|staff|member|expert|driver/i, Users],
  [/dispatch|shipment|\btrips?\b|vehicle|transit/i, Truck],
  [/warehouse|depot|\bbins?\b|location|\bgates?\b/i, Warehouse],
  [/stock|batch|\blots?\b|inventory|sku/i, Boxes],
  [/product|item|catalog/i, Package],
  [/coupon|promo|offer|discount/i, Tag],
  [/review|rating/i, Star],
  [/notification|message|push|sms/i, Bell],
  [/article|news|content|document|report/i, FileText],
  [/\btotal\b|\ball\b|count/i, Layers],
];

const BY_TONE: Record<Tone, LucideIcon> = {
  orange: Layers,
  green: CircleCheck,
  violet: Activity,
  blue: Activity,
  amber: Clock,
  rose: TriangleAlert,
};

/** Icon for a number card: the one it names, else a keyword match on its label, else its tone's. */
export function kpiIcon(item: KpiSpec): LucideIcon {
  if (item.icon !== undefined) return item.icon;
  if (item.value.startsWith('₹')) return IndianRupee;
  return RULES.find(([re]) => re.test(item.label))?.[1] ?? BY_TONE[item.tone];
}

export type StatusTone = 'success' | 'warning' | 'info' | 'danger';

const STATUS: [RegExp, StatusTone][] = [
  [
    /^(ACTIVE|SUCCESS|PUBLISHED|DELIVERED|APPROVED|VERIFIED|VALID|PAID|PASS|PASSED|IN_STOCK|AVAILABLE|COMPLETED|RESOLVED|RELEASED|RECEIVED|PROCESSED|CONNECTED|GENUINE|ONLINE|OK|UP|DONE|CURRENT|POSTED|ACCEPTED|MATCHED|READ|OPEN_SLOT|REFUNDED_OK)$/,
    'success',
  ],
  [
    /^(PENDING|PENDING_REVIEW|REVIEW|DRAFT|SCHEDULED|PLACED|CONFIRMED|REQUESTED|LOW|EXPIRING|DUE|WARNING|WAITING|PAUSED|ON_LEAVE|INVITED|QUEUED|DEGRADED|LOW_BATTERY|UNDER_REVIEW|INITIATED|PLANNED|BOOKED|SENT|ON_HOLD|PROCESSING|RESCHEDULED|DOCUMENTS|APPLIED)$/,
    'warning',
  ],
  [
    /^(ALLOCATED|PACKED|DISPATCHED|IN_TRANSIT|IN_PROGRESS|INVESTIGATING|READY|ON_TRIP|IN_SERVICE|OPEN|FULL)$/,
    'info',
  ],
  [
    /^(FAILED|REJECTED|CANCELLED|SUSPENDED|BLOCKED|EXPIRED|RECALLED|QUARANTINE|OUT_OF_STOCK|BREACH|BREAKDOWN|OVERDUE|DISCONNECTED|OFFLINE|DOWN|UNMATCHED|REVOKED|NO_SHOW|DISCONTINUED|REVERSED|DISABLED|RETURNED|UNKNOWN|CRITICAL|URGENT)$/,
    'danger',
  ],
];

/** Meaning of a status code, exact match (green good, amber waiting, blue moving, red problem). */
export function statusTone(code: string): StatusTone | undefined {
  return STATUS.find(([re]) => re.test(code))?.[1];
}

/** Charts get humanized names ("Pending review"); turn them back into codes. */
const toCode = (name: string) =>
  name
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');

const CATEGORY = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
];

/**
 * Chart colour per point. Status names keep their meaning (grey for any other name among them);
 * plain names get `single`, or the fixed category order for 'category'.
 */
export function pointColors(data: { name: string }[], single: 'category' | string): string[] {
  const tones = data.map((d) => statusTone(toCode(d.name)));
  if (tones.some((t) => t !== undefined))
    return tones.map((t) => (t === undefined ? 'var(--chart-other)' : `var(--${t})`));
  return data.map((_, i) =>
    single === 'category' ? (CATEGORY[i] ?? 'var(--chart-other)') : single,
  );
}
