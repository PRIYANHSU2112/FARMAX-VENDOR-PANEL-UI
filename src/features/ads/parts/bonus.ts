import type { Decimal } from '@/api/types';
import { toNumber } from '@/lib/format';

/** Bonus a top-up earns: the best rule whose minimum the amount reaches, in whole rupees (rounded down). */
export function bonusOf(amount: number, rules: readonly { minAmount: Decimal; bonusPct: number }[]): { pct: number; bonus: number } {
  const pct = rules.filter((r) => amount >= toNumber(r.minAmount)).reduce((best, r) => Math.max(best, r.bonusPct), 0);
  return { pct, bonus: Math.floor((amount * pct) / 100) };
}
