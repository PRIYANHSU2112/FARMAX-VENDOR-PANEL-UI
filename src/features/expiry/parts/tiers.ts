import type { StatTone } from '@/components/data/StatTiles';

import type { Tier } from '../types';

export const TIER: Record<Tier, { label: string; tone: StatTone; color: string }> = {
  GREEN: { label: 'Green · more than half life left', tone: 'success', color: 'var(--success)' },
  AMBER: { label: 'Amber · a quarter to half left', tone: 'warning', color: 'var(--warning)' },
  RED: { label: 'Red · under a quarter left', tone: 'danger', color: 'var(--danger)' },
  EXPIRED: { label: 'Expired · blocked', tone: 'muted', color: 'var(--muted-foreground)' },
};
