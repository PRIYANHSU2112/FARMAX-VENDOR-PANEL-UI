import { useVendorList } from '@/api/vendor';

import type { FlaggedBatch } from '../types';

const OPEN = { locked: 'NONE' };

/** Flagged batches that can still go on sale (API #164; expired and quarantined left out). */
// shortcut: the first 100 batches by risk only; add a search box to the picker if a vendor has more.
export const useOpenBatches = () => useVendorList<FlaggedBatch>('getVendorLiquidationBatches', OPEN, 100);
