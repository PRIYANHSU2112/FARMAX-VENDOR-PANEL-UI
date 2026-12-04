import type { StatTone } from '@/components/data/StatTiles';

import type { LiqTool, ProgrammeState } from '../types';

export const TOOL: Record<LiqTool, { label: string; to: string }> = {
  FLASH_SALE: { label: 'Flash sale', to: '/liquidation/flash-sale' },
  COMBO: { label: 'Combo', to: '/liquidation/combo' },
  BXGY: { label: 'Buy X get Y', to: '/liquidation/bxgy' },
  TERRITORY_EVENT: { label: 'Territory event', to: '/liquidation/territory-event' },
  YEAR_END: { label: 'Year-end sale', to: '/liquidation/year-end' },
  DAY_180: { label: 'Day-180 decision', to: '/liquidation/day-180' },
};

export const PROGRAMME: Record<ProgrammeState, { label: string; tone: StatTone }> = {
  PENDING_APPROVAL: { label: 'Waiting for approval', tone: 'warning' },
  SCHEDULED: { label: 'Scheduled', tone: 'info' },
  LIVE: { label: 'Live', tone: 'success' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  ENDED: { label: 'Ended', tone: 'muted' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
};

export const LADDER_TIER: Record<0 | 1 | 2 | 3, { label: string; tone: StatTone }> = {
  0: { label: 'Watch', tone: 'muted' },
  1: { label: 'Tier 1', tone: 'info' },
  2: { label: 'Tier 2', tone: 'warning' },
  3: { label: 'Tier 3', tone: 'danger' },
};
