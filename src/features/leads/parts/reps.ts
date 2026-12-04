import { useMemo } from 'react';

import { useVendorQuery } from '@/api/vendor';
import { mondayOf } from '@/features/reps/parts/week';
import type { RepWeek } from '@/features/reps/types';

import type { RepOption } from './LeadCard';

/** The vendor's field reps, read from this week's availability (API #117): no separate rep list is documented. */
export function useRepOptions(): RepOption[] {
  const week = useVendorQuery<RepWeek>('getVendorRepsAvailability', { query: { weekStart: mondayOf(new Date()) } });
  return useMemo(() => (week.data?.reps ?? []).map((r) => ({ repId: r.repId, name: r.name })), [week.data]);
}
