import { ArrowLeft, FileText, Receipt, ScrollText } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { DataTable, type Column } from '@/components/data/DataTable';
import { DownloadButton } from '@/components/data/DownloadButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Section } from '@/components/data/Section';
import { Trend } from '@/components/data/Trend';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatDateTime, formatMoney, toNumber } from '@/lib/format';

import type { Deduction, Statement } from './types';

const SCREEN = 'V-09b';
const money = (d: string | number) => formatMoney(toNumber(d), true);

const monthOf = (d: Date) => `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}`;
/** Last full month, YYYY-MM. */
const lastMonth = () => monthOf(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1));

const DEDUCTIONS: Column<Deduction>[] = [
  { key: 'type', label: 'Deduction', cell: (d) => <span className="font-medium">{d.label}</span> },
  { key: 'at', label: 'Date', cell: (d) => formatDateTime(d.at) },
  { key: 'amount', label: 'Amount', align: 'right', cell: (d) => <span className="num font-semibold">{money(d.amount)}</span> },
  { key: 'gst', label: 'GST', align: 'right', cell: (d) => <span className="num">{money(d.gst)}</span> },
  {
    key: 'doc',
    label: 'GST document',
    align: 'right',
    cell: (d) =>
      d.documentId === null ? (
        '—'
      ) : (
        <DownloadButton op="getVendorSettlementsDocumentsById" input={{ params: { id: d.documentId } }} name={`farmx-gst-${d.deductionId}.pdf`} size="sm" />
      ),
  },
];

/** @screen V-09b Settlement statement (Design Book p15): opening to closing, sales by product, deductions, documents. */
export function StatementPage() {
  const [month, setMonth] = useState(lastMonth);
  const statement = useVendorQuery<Statement>('getVendorSettlementsStatement', { query: { month } });
  const deductions = useVendorQuery<Deduction[]>('getVendorSettlementsDeductions', { query: { month } });

  return (
    <div className="space-y-5">
      <PageHeader
        crumbs={
          <Link to="/settlements" className="inline-flex items-center gap-1 hover:text-primary">
            <ArrowLeft className="size-4" /> Settlements
          </Link>
        }
        title="Settlement statement"
        description="Everything that moved your balance in one month"
        actions={<input type="month" aria-label="Month" value={month} max={monthOf(new Date())} onChange={(e) => e.target.value !== '' && setMonth(e.target.value)} className="field-input h-10 w-auto" />}
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-2">
        <Section screen={SCREEN} title="Opening to closing statement" label="Statement" state={statement}>
          {(s) => {
            const lines: [string, string, number][] = [
              ['Opening balance', s.opening, 0],
              ['Sales', s.sales, 1],
              ['Reversals', s.reversals, -1],
              ['Deductions', s.deductions, -1],
              ['TDS', s.tds, -1],
              ['TCS', s.tcs, -1],
              ['Payouts', s.payouts, -1],
            ];
            const max = Math.max(...lines.map(([, v]) => Math.abs(toNumber(v))), 1);
            return (
              <div className="space-y-2">
                {lines.map(([label, v, sign]) => (
                  <div key={label} className="grid grid-cols-[120px_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-surface-muted">
                      <span
                        className={cn('block h-full rounded-full', sign > 0 ? 'bg-success' : sign < 0 ? 'bg-danger/70' : 'bg-muted-foreground/40')}
                        style={{ width: `${String((Math.abs(toNumber(v)) / max) * 100)}%` }}
                      />
                    </span>
                    <span className={cn('num text-right font-medium', sign > 0 && 'text-success', sign < 0 && 'text-danger')}>
                      {sign > 0 ? '+' : sign < 0 ? '−' : ''}
                      {money(Math.abs(toNumber(v)))}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t pt-3 text-base font-bold">
                  <span>Closing balance</span>
                  <span className="num">{money(s.closing)}</span>
                </div>
              </div>
            );
          }}
        </Section>
        <Section screen={SCREEN} title="Sales by product" state={statement}>
          {(s) =>
            s.byProduct.length === 0 ? (
              <EmptyState compact title="No sales this month" />
            ) : (
              <Trend
                data={s.byProduct.map((p) => ({ product: p.product, sales: toNumber(p.sales) }))}
                x="product"
                series={[{ key: 'sales', label: 'Sales', color: 'var(--primary)', kind: 'bar' }]}
                format="money"
                height={260}
              />
            )
          }
        </Section>
      </div>

      <Section screen={SCREEN} title="Deductions with GST documents" label="Deductions" hint="Ad charges, liquidation fees, storage" state={deductions} bodyClassName="px-0 py-0 sm:px-0">
        {(rows) => <DataTable columns={DEDUCTIONS} rows={rows} rowKey={(d) => d.deductionId} empty={<EmptyState compact title="No deductions this month" />} />}
      </Section>

      <Section screen={SCREEN} title="Downloads" state={statement}>
        {(s) => (
          <div className="flex flex-wrap gap-2">
            <DownloadButton op="getVendorSettlementsDocumentsById" input={{ params: { id: s.statementId } }} name={`farmx-statement-${s.month}.pdf`}>
              <ScrollText /> Statement
            </DownloadButton>
            <DownloadButton op="getVendorSettlementsDocumentsById" input={{ params: { id: s.creditNoteId ?? '-' } }} name={`farmx-credit-note-${s.month}.pdf`} disabled={s.creditNoteId === null}>
              <Receipt /> Credit note
            </DownloadButton>
            <DownloadButton op="getVendorSettlementsDocumentsById" input={{ params: { id: s.gstDocumentId ?? '-' } }} name={`farmx-gst-${s.month}.pdf`} disabled={s.gstDocumentId === null}>
              <FileText /> GST document
            </DownloadButton>
          </div>
        )}
      </Section>
    </div>
  );
}
