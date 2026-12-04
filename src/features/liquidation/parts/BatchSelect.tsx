import type { ListState } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';

import type { FlaggedBatch } from '../types';

/** Picker of a flagged batch for an offer (API #164). */
export function BatchSelect({ id, list, value, onChange }: { id: string; list: ListState<FlaggedBatch>; value: string; onChange: (batchId: string) => void }) {
  return (
    <FormField id={id} label="Batch" required help={list.pending ? 'The batch list waits for GET /vendor/liquidation/batches (API #164)' : undefined}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={list.pending || list.isLoading} className="field-input disabled:opacity-50">
        <option value="">Choose a flagged batch</option>
        {list.rows.map((b) => (
          <option key={b.batchId} value={b.batchId}>
            {b.item} · {b.pack} · {b.batch} · {b.daysToExpiry} days left
          </option>
        ))}
      </select>
    </FormField>
  );
}
