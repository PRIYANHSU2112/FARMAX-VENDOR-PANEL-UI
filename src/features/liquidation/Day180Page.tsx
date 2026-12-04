import { FileText, Gavel } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { type Column } from '@/components/data/DataTable';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatDate, formatMoney, formatNumber, toNumber } from '@/lib/format';
import { useNow } from '@/lib/useNow';

import { LiquidationTabs } from './parts/LiquidationTabs';
import type { Day180Choice, Day180Detail, Day180Lot } from './types';

const SCREEN = 'V-26a';
const DAY = 86_400_000;
const CHOICE: Record<Day180Choice, { label: string; text: string }> = {
  RETURN: { label: 'Accept return', text: 'Stock comes back to you; return freight is charged.' },
  EXTEND: { label: 'Extend the term', text: 'Stock stays on sale; storage is charged from the end of grace.' },
  DESTROY: { label: 'Certified destruction', text: 'Destroyed with a certificate; the destruction fee is charged.' },
};
const DOC: Record<Day180Detail['documents'][number]['kind'], string> = { RETURN_PROPOSAL: 'Return proposal', DEBIT_NOTE: 'Debit note', EWAY_BILL: 'E-way bill' };

/** @screen V-26a Day-180 decision (Design Book p29): lots past 180 days, three priced options, the decision. */
export function Day180Page() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('lot');
  const now = useNow(60_000);
  const list = useVendorList<Day180Lot>('getVendorLiquidationDay180Decisions');
  const detail = useVendorQuery<Day180Detail>('getVendorLiquidationDay180DecisionsById', { params: { id: selected ?? '-' } }, selected !== null);
  const decide = useVendorAction('postVendorLiquidationDay180DecisionsById');
  const [choice, setChoice] = useState<Day180Choice | null>(null);
  const [confirming, setConfirming] = useState(false);
  const columns = useMemo<Column<Day180Lot>[]>(
    () => [
      { key: 'lot', label: 'Lot', cell: (r) => <span className="font-mono text-[13px] font-semibold">{r.lotId}</span> },
      {
        key: 'item',
        label: 'Item · batch',
        cell: (r) => (
          <span>
            <span className="font-medium">{r.item}</span>
            <span className="block font-mono text-xs text-muted-foreground">{r.batch}</span>
          </span>
        ),
      },
      { key: 'units', label: 'Units', align: 'right', cell: (r) => <span className="num">{formatNumber(r.units)}</span> },
      {
        key: 'grace',
        label: 'Grace clock',
        cell: (r) => {
          const days = Math.ceil((new Date(r.graceEndsAt).getTime() - now) / DAY);
          return <span className={cn('num text-sm font-semibold', days <= 0 ? 'text-danger' : days <= 7 ? 'text-warning' : '')}>{days <= 0 ? 'Grace ended · storage accrues' : `${String(days)} days left`}</span>;
        },
      },
      { key: 'decision', label: 'Decision', cell: (r) => (r.decision === null ? <Pill tone="warning">Waiting</Pill> : <Pill tone="success">{CHOICE[r.decision].label}</Pill>) },
    ],
    [now],
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Day-180 decision" description="Unsold stock at 180 days: take it back, extend the term, or have it destroyed" />
      <LiquidationTabs active="day-180" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <ListPanel
        screen={SCREEN}
        title="Lots at day 180"
        label="Lots"
        source={list}
        columns={columns}
        rowKey={(r) => r.lotId}
        onOpen={(r) => {
          setChoice(null);
          setParams({ lot: r.lotId }, { replace: true });
        }}
        empty={<EmptyState compact title="No lots at day 180" />}
      />

      {(detail.pending || selected !== null) && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Section screen={SCREEN} title="Three option cards with fees" label={detail.data === undefined ? 'Options' : `Options · ${detail.data.lotId}`} state={detail}>
            {(d) => (
              <div className="space-y-4">
                <div className="grid gap-3 md:grid-cols-3">
                  {d.options.map((o) => (
                    <label key={o.choice} className={cn('flex cursor-pointer flex-col gap-2 rounded-xl border p-4 text-sm', (choice ?? d.decision) === o.choice && 'border-primary ring-1 ring-primary', d.decision !== null && 'cursor-default')}>
                      <span className="flex items-center gap-2 font-semibold">
                        <input type="radio" name="day180" checked={(choice ?? d.decision) === o.choice} disabled={d.decision !== null} onChange={() => setChoice(o.choice)} className="accent-[var(--primary)]" />
                        {CHOICE[o.choice].label}
                      </span>
                      <span className="num font-display text-xl font-bold">{formatMoney(toNumber(o.fee), true)}</span>
                      <span className="text-xs text-muted-foreground">{o.detail === '' ? CHOICE[o.choice].text : o.detail}</span>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Storage accrues at {formatMoney(toNumber(d.storagePerDay), true)} a day after the grace ends ({formatDate(d.graceEndsAt)}).</p>
                <ul className="flex flex-wrap gap-2">
                  {d.documents.map((doc) =>
                    doc.url === null ? (
                      <li key={doc.kind}>
                        <Pill tone="muted">{DOC[doc.kind]} · made after you choose</Pill>
                      </li>
                    ) : (
                      <li key={doc.kind}>
                        <a href={doc.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm hover:bg-surface-muted">
                          <FileText className="size-4" /> {DOC[doc.kind]}
                        </a>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            )}
          </Section>

          <Section screen={SCREEN} title="Submit decision" label="Decision" state={detail}>
            {(d) =>
              d.decision !== null ? (
                <p className="text-sm">
                  Decided: <span className="font-semibold">{CHOICE[d.decision].label}</span>
                </p>
              ) : (
                <div className="space-y-3 text-sm">
                  <p className="text-muted-foreground">{choice === null ? 'Pick one of the three options.' : CHOICE[choice].text}</p>
                  <ActionButton action={decide} className="w-full" disabled={choice === null} onClick={() => setConfirming(true)}>
                    <Gavel /> Submit decision
                  </ActionButton>
                  {confirming && choice !== null && (
                    <ConfirmDialog
                      title={`${CHOICE[choice].label}?`}
                      text="The decision is final; the documents are made from it."
                      confirmLabel="Submit"
                      busy={decide.busy}
                      onCancel={() => setConfirming(false)}
                      onConfirm={() =>
                        void decide
                          .run({ params: { id: d.lotId }, body: { choice } })
                          .then(() => {
                            decide.reset();
                            setConfirming(false);
                            toast.success('Decision submitted');
                            void detail.refetch();
                            void list.refetch();
                          })
                          .catch((e: unknown) => toast.error(errorMessage(e)))
                      }
                    />
                  )}
                </div>
              )
            }
          </Section>
        </div>
      )}
    </div>
  );
}
