import type { StatTone } from '@/components/data/StatTiles';
import { toNumber } from '@/lib/format';

import type { Disposition, LeadDetail, LeadStatus } from '../types';

export const STATUS: Record<LeadStatus, { label: string; tone: StatTone }> = {
  NEW: { label: 'New', tone: 'info' },
  ACKNOWLEDGED: { label: 'Acknowledged', tone: 'primary' },
  CALL_DONE: { label: 'Called', tone: 'primary' },
  ESCALATED: { label: 'Escalated', tone: 'danger' },
  CONVERTED: { label: 'Converted', tone: 'success' },
  CLOSED: { label: 'Closed', tone: 'muted' },
};

export const DISPOSITION: Record<Disposition, string> = {
  CONVERTED: 'Converted: order placed',
  FOLLOW_UP_BOOKED: 'Follow-up booked',
  NEEDS_SAMPLE: 'Needs a sample',
  NEEDS_VET: 'Needs a vet',
  PRICE_OBJECTION: 'Price objection',
  NOT_REACHABLE: 'Not reachable',
  NOT_A_FIT: 'Not a fit',
};

/** Locked tier price for a quantity: the highest tier whose minimum it reaches (null below the first tier). */
export function tierFor(qty: number, tiers: LeadDetail['priceTiers']) {
  return [...tiers].sort((a, b) => a.minQty - b.minQty).reduce<{ minQty: number; price: number } | null>((hit, t) => (qty >= t.minQty ? { minQty: t.minQty, price: toNumber(t.price) } : hit), null);
}
