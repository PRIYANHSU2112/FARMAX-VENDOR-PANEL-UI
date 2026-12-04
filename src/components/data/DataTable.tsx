import { memo, useState, type ReactNode } from 'react';

import { TableSkeleton } from '@/components/common/skeletons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { useMediaQuery } from '@/lib/useMediaQuery';

export interface Column<T> {
  key: string;
  label: string;
  cell: (row: T) => ReactNode;
  align?: 'right';
  minWidth?: number;
  /** Left out of the phone card (the card shows the first 5 columns). */
  hideOnCard?: boolean;
}

/** Long lists are drawn in steps, so a list of any length opens at once. */
const STEP = 100;

/** Does a click belong to something inside the row (link, button, checkbox)? */
const isControl = (target: EventTarget) =>
  target instanceof Element && target.closest('a, button, input, label') !== null;

interface RowProps<T> {
  row: T;
  columns: readonly Column<T>[];
  onOpen: ((row: T) => void) | undefined;
}

function TableRowInner<T>({ row, columns, onOpen }: RowProps<T>) {
  return (
    <tr
      className={cn('group border-b last:border-b-0', onOpen !== undefined && 'cursor-pointer')}
      onClick={(e) => {
        if (onOpen !== undefined && !isControl(e.target)) onOpen(row);
      }}
    >
      {columns.map((c, i) => (
        <td
          key={c.key}
          style={c.minWidth === undefined ? undefined : { minWidth: c.minWidth }}
          className={cn(
            'h-(--row-height) bg-surface px-3 py-2 align-middle transition-colors group-hover:bg-surface-muted first:pl-4 last:pr-4',
            c.align === 'right' && 'text-right tabular-nums',
            i === 0 &&
              'sticky left-0 z-(--z-cell) max-w-[46vw] shadow-[1px_0_0_var(--border)] md:max-w-[300px]',
          )}
        >
          {c.cell(row)}
        </td>
      ))}
    </tr>
  );
}
const TableRow = memo(TableRowInner) as typeof TableRowInner;

function CardRowInner<T>({ row, columns, onOpen }: RowProps<T>) {
  const [first, ...rest] = columns.filter((c) => c.hideOnCard !== true).slice(0, 5);
  return (
    <li
      className={cn('space-y-1.5 px-4 py-3', onOpen !== undefined && 'cursor-pointer active:bg-surface-muted')}
      onClick={(e) => {
        if (onOpen !== undefined && !isControl(e.target)) onOpen(row);
      }}
    >
      {first !== undefined && <div className="text-sm font-medium">{first.cell(row)}</div>}
      {rest.map((c) => (
        <div key={c.key} className="flex items-center justify-between gap-3 text-xs">
          <span className="shrink-0 text-muted-foreground">{c.label}</span>
          <span className="min-w-0 text-right">{c.cell(row)}</span>
        </div>
      ))}
    </li>
  );
}
const CardRow = memo(CardRowInner) as typeof CardRowInner;

/**
 * The table of the portal: sticky first column, cards instead of columns below 768 px, long lists
 * drawn in steps. Paging (load more) is the caller's footer.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onOpen,
  loading = false,
  refreshing = false,
  empty,
  footer,
}: {
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  onOpen?: (row: T) => void;
  loading?: boolean;
  refreshing?: boolean;
  empty: ReactNode;
  footer?: ReactNode;
}) {
  const phone = useMediaQuery('(max-width: 767px)');
  const [limit, setLimit] = useState(STEP);
  if (loading && rows.length === 0) return <TableSkeleton rows={6} columns={Math.min(6, columns.length)} />;
  if (rows.length === 0) return <>{empty}</>;
  const shown = rows.length > limit ? rows.slice(0, limit) : rows;
  return (
    <div className="relative" aria-busy={refreshing}>
      {refreshing && <div className="refresh-bar" role="progressbar" aria-label="Updating" />}
      {phone ? (
        <ul className="divide-y">
          {shown.map((row) => (
            <CardRow key={rowKey(row)} row={row} columns={columns} onOpen={onOpen} />
          ))}
        </ul>
      ) : (
        <div className="scroll-area overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b text-muted-foreground">
                {columns.map((c, i) => (
                  <th
                    key={c.key}
                    scope="col"
                    className={cn(
                      'whitespace-nowrap bg-surface-muted/60 px-3 py-2 text-[11px] font-semibold tracking-wide uppercase first:pl-4 last:pr-4',
                      c.align === 'right' && 'text-right',
                      i === 0 && 'sticky left-0 z-(--z-cell) bg-surface-muted shadow-[1px_0_0_var(--border)]',
                    )}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <TableRow key={rowKey(row)} row={row} columns={columns} onOpen={onOpen} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > shown.length && (
        <div className="border-t p-3 text-center">
          <Button size="sm" variant="outline" onClick={() => setLimit((n) => n + STEP)}>
            Show {Math.min(STEP, rows.length - shown.length)} more of {rows.length}
          </Button>
        </div>
      )}
      {footer}
    </div>
  );
}
