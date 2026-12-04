import type { StatTone } from '@/components/data/StatTiles';

import type { BookingStatus, CreativeStatus } from '../types';

export const BOOKING: Record<BookingStatus, { label: string; tone: StatTone }> = {
  DRAFT: { label: 'Draft', tone: 'muted' },
  HELD: { label: 'Seats held', tone: 'info' },
  PENDING_AUTHORIZATION: { label: 'Waiting for authorization', tone: 'warning' },
  PENDING_VALIDATION: { label: 'Creative being checked', tone: 'warning' },
  RETURNED: { label: 'Returned to you', tone: 'danger' },
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  LIVE: { label: 'Live', tone: 'success' },
  COMPLETED: { label: 'Completed', tone: 'muted' },
  CANCELLED: { label: 'Cancelled', tone: 'muted' },
};

export const CREATIVE: Record<CreativeStatus, { label: string; tone: StatTone }> = {
  DRAFT: { label: 'Draft', tone: 'muted' },
  CHECKED: { label: 'Checks passed', tone: 'info' },
  APPROVED: { label: 'Approved', tone: 'success' },
  RETURNED: { label: 'Returned', tone: 'danger' },
};

/** The four steps of Book Ad Slot (V-15 → V-17b). */
export const BOOK_STEPS = [
  { label: 'Objective & audience', path: '/ads/book' },
  { label: 'Placement & dates', path: '/ads/book/placement' },
  { label: 'Creative & destination', path: '/ads/book/creative' },
  { label: 'Review & pay', path: '/ads/book/pay' },
] as const;

/** Link to a step of the wizard for one draft booking. */
export const stepUrl = (step: number, bookingId: string) => `${BOOK_STEPS[step]?.path ?? '/ads/book'}?booking=${encodeURIComponent(bookingId)}`;

/** Indian scripts are not allowed in ad text (English layers only). */
export const hasIndicScript = (text: string) => /[ऀ-෿]/.test(text);

// shortcut: production types are fixed here; read them from a master list once the backend serves one.
export const PRODUCTION = ['Dairy', 'Poultry', 'Aquaculture', 'Small ruminants', 'Field crops', 'Horticulture'];
