import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';

import type { ListState, ReadState } from '@/api/vendor';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';

import { DataTable, type Column } from './DataTable';
import { Section } from './Section';

type Source<T> = ListState<T> | ReadState<T[]>;
const isList = <T,>(s: Source<T>): s is ListState<T> => 'rows' in s;

/**
 * A screen part that is a table: a cursor list (load more) or a plain array read. PendingApi while
 * the endpoint is not built, as every Section.
 */
export function ListPanel<T>({
  screen,
  title,
  label,
  hint,
  source,
  columns,
  rowKey,
  onOpen,
  toolbar,
  empty,
  rows: pick,
  className,
  above,
  idle,
}: {
  screen: string;
  title: string;
  label?: string;
  hint?: ReactNode;
  source: Source<T>;
  columns: readonly Column<T>[];
  rowKey: (row: T) => string;
  onOpen?: (row: T) => void;
  toolbar?: ReactNode;
  empty?: ReactNode;
  /** Filter rows in the browser (tabs of a complete list). */
  rows?: (rows: readonly T[]) => readonly T[];
  className?: string;
  /** Shown above the table once data is there (chips, totals). */
  above?: ReactNode;
  idle?: string | false;
}) {
  const list = isList(source) ? source : null;
  const state = {
    data: isList(source) ? (source.isLoading ? undefined : source.rows) : source.data,
    pending: source.pending,
    error: source.error,
    refetch: source.refetch,
  };
  return (
    <Section screen={screen} title={title} label={label} hint={hint} actions={toolbar} state={state} className={className} idle={idle}>
      {(all) => (
        <div className="space-y-3">
          {above}
          <div className="-mx-4 -mb-4 border-t sm:-mx-5">
            <DataTable
              columns={columns}
              rows={pick === undefined ? all : pick(all)}
              rowKey={rowKey}
              onOpen={onOpen}
              refreshing={source.isFetching && list?.loadingMore !== true}
              empty={empty ?? <EmptyState compact title="Nothing here yet" />}
              footer={
                list?.hasMore === true ? (
                  <div className="border-t p-3 text-center">
                    <Button size="sm" variant="outline" disabled={list.loadingMore} onClick={() => void list.loadMore()}>
                      {list.loadingMore && <Loader2 className="animate-spin" />} Load more
                    </Button>
                  </div>
                ) : undefined
              }
            />
          </div>
        </div>
      )}
    </Section>
  );
}
