import type { StatTone } from '@/components/data/StatTiles';

import type { ItemState } from '../types';

export const STATE: Record<ItemState, { label: string; tone: StatTone }> = {
  NEW: { label: 'New', tone: 'info' },
  CHANGED: { label: 'Changed', tone: 'warning' },
  WAITING: { label: 'Waiting on you', tone: 'warning' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  WAIVED: { label: 'Waived', tone: 'muted' },
};
