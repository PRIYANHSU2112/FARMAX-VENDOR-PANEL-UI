import type { Decimal } from '@/api/types';

/** The four states of consigned stock (Design Book p6, p10). */
export type PositionState = 'settled' | 'soldNotSettled' | 'unsoldInDate' | 'flagged';

export const POSITION: readonly { key: PositionState; label: string; color: string }[] = [
  { key: 'settled', label: 'Sold & settled', color: 'var(--success)' },
  { key: 'soldNotSettled', label: 'Sold, not settled', color: 'var(--primary-2)' },
  { key: 'unsoldInDate', label: 'Unsold, in date', color: 'var(--info)' },
  { key: 'flagged', label: 'Unsold, flagged', color: 'var(--danger)' },
];

export const isPositionState = (v: string | null): v is PositionState =>
  POSITION.some((p) => p.key === v);

/** UI data need (to confirm with backend): value and units per state. */
export interface PositionPart {
  state: PositionState;
  /** Rupees. */
  value: Decimal;
  units: number;
}
