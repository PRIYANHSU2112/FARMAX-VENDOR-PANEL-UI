import { Download, Loader2, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { listSection, useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { DataTable, type Column } from '@/components/data/DataTable';
import { DateRangeFilter } from '@/components/data/DateRangeFilter';
import { rangeOf, type DateRange } from '@/components/data/dateRange';
import { PendingBanner } from '@/components/data/PendingApi';
import { PositionBar, PositionDonut } from '@/components/data/position';
import { POSITION, isPositionState, type PositionState } from '@/components/data/positionStates';
import { Section } from '@/components/data/Section';
import { Segmented } from '@/components/data/Segmented';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { downloadCsv } from '@/lib/csv';
import { formatDate, formatInrShort, formatNumber, toNumber } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { Flags } from './parts/Flags';
import type { ConsignmentRow, ConsignmentSummary } from './types';

const SCREEN = 'V-07a';

const COLUMNS: Column<ConsignmentRow>[] = [
  {
    key: 'id',
    label: 'Consignment',
    cell: (r) => <span className="font-mono text-[13px] font-semibold">{r.consignmentId}</span>,
  },
  { key: 'node', label: 'Node', cell: (r) => r.node },
  { key: 'received', label: 'Received', cell: (r) => formatDate(r.receivedAt) },
  {
    key: 'value',
    label: 'Value',
    align: 'right',
    cell: (r) => (
      <span>
        <span className="num font-semibold">{formatInrShort(toNumber(r.value))}</span>
        <span className="block text-[11px] text-muted-foreground">{formatNumber(r.units)} units</span>
      </span>
    ),
  },
  { key: 'position', label: 'Position', minWidth: 160, cell: (r) => <PositionBar parts={r.position} /> },
  { key: 'flags', label: 'Flags', cell: (r) => <Flags flags={r.flags} /> },
];

function exportRows(rows: readonly ConsignmentRow[]) {
  downloadCsv(
    'farmx-consignments',
    ['Consignment', 'Node', 'Received', 'Status', 'Value (₹)', 'Units', ...POSITION.map((p) => `${p.label} (₹)`), 'Flags'],
    rows.map((r) => [
      r.consignmentId,
      r.node,
      r.receivedAt,
      r.status,
      toNumber(r.value),
      r.units,
      ...POSITION.map((p) => toNumber(r.position.find((x) => x.state === p.key)?.value)),
      r.flags.map((f) => f.label).join('; '),
    ]),
  );
}

/** @screen V-07a Consignments (Design Book p10): the aggregate donut (API #69) filters the list (API #70). */
export function ConsignmentsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const raw = params.get('state');
  const state = isPositionState(raw) ? raw : null;
  const [status, setStatus] = useState<'open' | 'closed'>('open');
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const [range, setRange] = useState<DateRange>(() => rangeOf('90d'));

  const setState = (next: PositionState | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (next === null) n.delete('state');
        else n.set('state', next);
        return n;
      },
      { replace: true },
    );

  const summary = useVendorQuery<ConsignmentSummary>('getVendorConsignmentsSummary');
  const query = useMemo(
    () => ({ status, state: state ?? undefined, q: q === '' ? undefined : q, from: range.from, to: range.to }),
    [status, state, q, range],
  );
  const list = useVendorList<ConsignmentRow>('getVendorConsignments', query);
  const label = POSITION.find((p) => p.key === state)?.label;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Consignments"
        description={`Stock stays yours until each unit sells${summary.data === undefined ? '' : ` · ${formatNumber(summary.data.openCount)} open consignments`}`}
        actions={
          <Button variant="outline" disabled={list.rows.length === 0} onClick={() => exportRows(list.rows)}>
            <Download /> Export
          </Button>
        }
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section
        screen={SCREEN}
        title="Aggregate donut"
        label="Position of all consignments"
        hint="Click an arc or a row to filter the list below"
        state={summary}
      >
        {(s) => <PositionDonut parts={s.position} selected={state} onSelect={setState} />}
      </Section>

      <Section
        screen={SCREEN}
        title="Consignment list"
        label="By consignment"
        state={listSection(list)}
        actions={
          <>
            <Segmented
              label="Status"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'open', label: 'Open' },
                { value: 'closed', label: 'Closed' },
              ]}
            />
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Consignment or batch"
                aria-label="Search consignments"
                disabled={list.pending}
                className="field-input h-10 w-52 pl-9 disabled:opacity-50"
              />
            </div>
            <DateRangeFilter value={range} onChange={setRange} disabled={list.pending} />
          </>
        }
      >
        {(rows) => (
          <div className="space-y-3">
            {label !== undefined && (
              <button
                type="button"
                onClick={() => setState(null)}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary"
              >
                {label} <X className="size-3.5" aria-label="Clear filter" />
              </button>
            )}
            <div className="-mx-4 -mb-4 border-t sm:-mx-5">
              <DataTable
                columns={COLUMNS}
                rows={rows}
                rowKey={(r) => r.consignmentId}
                onOpen={(r) => void navigate(`/consignments/${encodeURIComponent(r.consignmentId)}`)}
                refreshing={list.isFetching && !list.loadingMore}
                empty={<EmptyState title="No consignments match" text="Change the status, the search or the dates." />}
                footer={
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
                    <span>
                      Showing {formatNumber(rows.length)} · newest received first
                    </span>
                    {list.hasMore && (
                      <Button size="sm" variant="outline" disabled={list.loadingMore} onClick={() => void list.loadMore()}>
                        {list.loadingMore && <Loader2 className="animate-spin" />} Load more
                      </Button>
                    )}
                  </div>
                }
              />
            </div>
          </div>
        )}
      </Section>
    </div>
  );
}
