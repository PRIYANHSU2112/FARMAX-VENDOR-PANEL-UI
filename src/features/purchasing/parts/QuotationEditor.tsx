import { Check, Lock, Save, Send, Undo2, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, type ReadState } from '@/api/vendor';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { DataTable, type Column } from '@/components/data/DataTable';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { formatInrShort, formatMoney, formatNumber, toNumber } from '@/lib/format';

import type { QuotationDetail, QuotationLine } from '../types';
import { QUOTATION } from './labels';

const SCREEN = 'V-06a';

/** Lines of one quotation: accept, amend or remove each, then save (API #61) and submit (API #62). */
export function QuotationEditor({ detail, onChanged }: { detail: ReadState<QuotationDetail>; onChanged: () => void }) {
  const save = useVendorAction<QuotationDetail>('patchVendorQuotationsById');
  const submit = useVendorAction('postVendorQuotationsByIdSubmit');
  const [lines, setLines] = useState<QuotationLine[] | null>(null);
  const d = detail.data;
  // Edited here once loaded; after a save the next server copy is loaded again.
  if (d !== undefined && lines === null) setLines(d.lines);
  const editable = d?.status === 'DRAFT' || d?.status === 'RETURNED';
  const rows = lines ?? [];
  const dirty = d !== undefined && JSON.stringify(rows) !== JSON.stringify(d.lines);
  const total = rows.filter((l) => l.state !== 'REMOVED').reduce((t, l) => t + l.quantity * toNumber(l.rate), 0);
  const patch = (id: string, change: Partial<QuotationLine>) =>
    setLines((ls) => (ls ?? []).map((l) => (l.lineId === id ? { ...l, ...change } : l)));
  const fail = (e: unknown) => toast.error(errorMessage(e));
  const done = (message: string) => {
    setLines(null);
    toast.success(message);
    onChanged();
  };

  const columns: Column<QuotationLine>[] = [
    {
      key: 'item',
      label: 'Item',
      cell: (l) => (
        <span className={cn(l.state === 'REMOVED' && 'line-through opacity-50')}>
          <span className="font-medium">{l.item}</span>
          <span className="block text-xs text-muted-foreground">{l.pack}</span>
        </span>
      ),
    },
    {
      key: 'suggested',
      label: 'Suggested',
      align: 'right',
      cell: (l) => <span className="num text-muted-foreground">{l.suggestedQty === null ? '—' : formatNumber(l.suggestedQty)}</span>,
    },
    {
      key: 'qty',
      label: 'Quantity',
      align: 'right',
      cell: (l) =>
        editable && l.state !== 'REMOVED' ? (
          <input
            type="number"
            min={0}
            step={1}
            aria-label={`Quantity of ${l.item}`}
            value={l.quantity}
            onChange={(e) => patch(l.lineId, { quantity: Math.max(0, Math.floor(Number(e.target.value) || 0)), state: 'AMENDED' })}
            className="field-input h-9 w-24 text-right"
          />
        ) : (
          <span className="num">{formatNumber(l.quantity)}</span>
        ),
    },
    {
      key: 'sor',
      label: 'Sale or return',
      cell: (l) => (
        <input
          type="checkbox"
          aria-label={`Sale or return for ${l.item}`}
          checked={l.saleOrReturn}
          disabled={!editable || l.state === 'REMOVED'}
          onChange={(e) => patch(l.lineId, { saleOrReturn: e.target.checked })}
          className="size-4 accent-[var(--primary)]"
        />
      ),
    },
    {
      key: 'ladder',
      label: 'Ladder',
      cell: (l) =>
        editable && l.state !== 'REMOVED' ? (
          <select
            aria-label={`Ladder for ${l.item}`}
            value={l.ladder ?? ''}
            onChange={(e) => patch(l.lineId, { ladder: e.target.value === '' ? null : e.target.value })}
            className="field-input h-9 w-auto"
          >
            <option value="">None</option>
            {(d?.ladders ?? []).map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        ) : (
          (l.ladder ?? '—')
        ),
    },
    {
      key: 'rate',
      label: 'Rate',
      align: 'right',
      cell: (l) => (
        <span className="num inline-flex items-center gap-1" title="From the rate card">
          <Lock className="size-3 text-muted-foreground" /> {formatMoney(toNumber(l.rate), true)}
        </span>
      ),
    },
    {
      key: 'act',
      label: '',
      align: 'right',
      cell: (l) =>
        editable &&
        (l.state === 'REMOVED' ? (
          <Button size="sm" variant="ghost" onClick={() => patch(l.lineId, { state: 'SUGGESTED' })}>
            <Undo2 /> Restore
          </Button>
        ) : (
          <span className="inline-flex gap-1">
            {l.state !== 'ACCEPTED' && (
              <Button size="icon-sm" variant="ghost" aria-label={`Accept ${l.item}`} onClick={() => patch(l.lineId, { state: 'ACCEPTED' })}>
                <Check />
              </Button>
            )}
            <Button size="icon-sm" variant="ghost" aria-label={`Remove ${l.item}`} onClick={() => patch(l.lineId, { state: 'REMOVED' })}>
              <X />
            </Button>
          </span>
        )),
    },
  ];

  return (
    <Section
      screen={SCREEN}
      title="Quotation lines"
      label={d === undefined ? 'Quotation' : `Quotation ${d.number}`}
      hint={d === undefined ? undefined : `${d.source === 'FORECAST' ? 'Drafted from your demand forecast' : 'Started by hand'} · rates come from the rate card`}
      actions={d !== undefined && <Pill tone={QUOTATION[d.status].tone}>{QUOTATION[d.status].label}</Pill>}
      state={detail}
      bodyClassName="px-0 py-0 sm:px-0"
    >
      {(q) => (
        <div>
          {q.note !== null && <p className="mx-4 mt-4 rounded-xl bg-warning/10 px-3 py-2 text-sm text-warning sm:mx-5">FarmX: {q.note}</p>}
          <DataTable columns={columns} rows={rows} rowKey={(l) => l.lineId} empty={<EmptyState compact title="No lines" />} />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 sm:px-5">
            <p className="text-sm">
              Total <span className="num font-bold">{formatInrShort(total)}</span>
            </p>
            {editable && (
              <div className="flex gap-2">
                <ActionButton
                  action={save}
                  variant="outline"
                  disabled={!dirty}
                  onClick={() =>
                    void save
                      .run({
                        params: { id: q.quotationId },
                        body: { lines: rows.map(({ lineId, quantity, saleOrReturn, ladder, state }) => ({ lineId, quantity, saleOrReturn, ladder, state })) },
                      })
                      .then(() => {
                        save.reset();
                        done('Saved');
                      })
                      .catch(fail)
                  }
                >
                  <Save /> Save
                </ActionButton>
                <ActionButton
                  action={submit}
                  disabled={dirty || rows.every((l) => l.state === 'REMOVED')}
                  title={dirty ? 'Save the changes first' : undefined}
                  onClick={() =>
                    void submit
                      .run({ params: { id: q.quotationId } })
                      .then(() => {
                        submit.reset();
                        done('Submitted to FarmX');
                      })
                      .catch(fail)
                  }
                >
                  <Send /> Submit
                </ActionButton>
              </div>
            )}
          </div>
        </div>
      )}
    </Section>
  );
}
