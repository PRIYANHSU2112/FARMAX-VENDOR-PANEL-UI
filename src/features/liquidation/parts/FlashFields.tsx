import type { MasterItem } from '@/api/master';
import { useVendorQuery } from '@/api/vendor';
import { DatePicker } from '@/components/common/DatePicker';
import { FormField } from '@/components/common/FormField';
import { isoDay } from '@/components/data/dateRange';
import { Pill } from '@/components/data/Pill';

import { BatchSelect } from './BatchSelect';
import type { FlashSale } from './flash';

const MAX = 80;
const at = (pct: number) => `${String((Math.min(MAX, pct) / MAX) * 100)}%`;

/** Batch, discount with the agreed band drawn under the slider, window and territory (API #164, #165, #19). */
export function FlashFields({ f }: { f: FlashSale }) {
  const territories = useVendorQuery<MasterItem[]>('getMasterTerritories');
  const { draft, setDraft, band } = f;
  const today = isoDay(new Date());
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <BatchSelect id="fs-batch" list={f.batches} value={draft.batchId} onChange={(batchId) => setDraft((d) => ({ ...d, batchId }))} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="fs-pct" className="text-sm font-medium">
            Discount <span className="num ml-1 font-display text-lg font-bold">{draft.pct}%</span>
          </label>
          {band === null ? (
            <Pill tone="muted">Guardrail loads with the batch</Pill>
          ) : f.inside ? (
            <Pill tone="success">Auto-approved inside {band.min}–{band.max}%</Pill>
          ) : (
            <Pill tone="warning">Outside {band.min}–{band.max}%: needs approval</Pill>
          )}
        </div>
        <div className="relative">
          {band !== null && <span aria-hidden className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-success/30" style={{ left: at(band.min), width: `calc(${at(band.max)} - ${at(band.min)})` }} />}
          <input id="fs-pct" type="range" min={1} max={MAX} value={draft.pct} onChange={(e) => setDraft((d) => ({ ...d, pct: Number(e.target.value) }))} className="relative w-full accent-[var(--primary)]" />
        </div>
      </div>
      <FormField id="fs-from" label="First day" required>
        <DatePicker value={draft.from} onChange={(from) => setDraft((d) => ({ ...d, from }))} min={today} label="First day" />
      </FormField>
      <FormField id="fs-to" label="Last day" required error={draft.to !== '' && draft.to < draft.from ? 'Ends before it starts' : undefined}>
        <DatePicker value={draft.to} onChange={(to) => setDraft((d) => ({ ...d, to }))} min={draft.from === '' ? today : draft.from} label="Last day" />
      </FormField>
      <FormField id="fs-territory" label="Territory" wide help={territories.pending ? 'Territories wait for GET /master/territories (API #19)' : undefined}>
        <select id="fs-territory" value={draft.territory} onChange={(e) => setDraft((d) => ({ ...d, territory: e.target.value }))} disabled={territories.data === undefined} className="field-input disabled:opacity-50">
          <option value="">Every territory</option>
          {(territories.data ?? []).map((t) => (
            <option key={t.code} value={t.code}>
              {t.label}
            </option>
          ))}
        </select>
      </FormField>
    </div>
  );
}
