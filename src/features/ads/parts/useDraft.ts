import { useSearchParams } from 'react-router';

import { useVendorQuery } from '@/api/vendor';

import type { BookingDetail } from '../types';

/** The draft booking of the wizard, named by `?booking=` (API #137). */
export function useDraft() {
  const [params] = useSearchParams();
  const bookingId = params.get('booking');
  const draft = useVendorQuery<BookingDetail>('getVendorAdsBookingsById', { params: { id: bookingId ?? '-' } }, bookingId !== null);
  return { bookingId, draft };
}
