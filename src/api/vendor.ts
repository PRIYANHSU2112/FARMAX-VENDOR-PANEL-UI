import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useRef, useState } from 'react';

import { saveBlob } from '@/lib/csv';

import { api } from './client';
import { getDemo } from './demo';
import { ActionKey } from './idempotency';
import { OPS, type OpKey, type VendorOp } from './ops';

/** Answered: built by the backend, or (demo mode only) by the sample data. */
export const isServed = (key: OpKey) => OPS[key].live !== null || getDemo() !== null;

export interface OpInput {
  params?: object;
  query?: object;
  /** Reads that are documented as POST (estimate, quote, simulate, preview) send their input here. */
  body?: unknown;
}

/** What a screen part gets from a read: data, or `pending` when the backend has not built it. */
export interface ReadState<T> {
  data: T | undefined;
  pending: boolean;
  op: VendorOp;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: () => unknown;
}

/**
 * A documented read. When the backend does not serve it yet (and no sample data is on) no request is
 * made and `pending` is true: the screen shows a PendingApi card in place of data.
 */
export function useVendorQuery<T>(key: OpKey, input: OpInput = {}, enabled = true): ReadState<T> {
  const live = isServed(key);
  const q = useQuery({
    queryKey: [key, input.params ?? null, input.query ?? null, input.body ?? null],
    queryFn: async ({ signal }) => (await api.op<T>(key, { ...input, signal })).data,
    enabled: live && enabled,
  });
  return {
    data: q.data,
    pending: !live,
    op: OPS[key],
    isLoading: q.isLoading,
    isFetching: q.isFetching,
    error: q.error,
    refetch: q.refetch,
  };
}

export interface ListState<T> extends Omit<ReadState<T[]>, 'data'> {
  rows: T[];
  hasMore: boolean;
  loadMore: () => unknown;
  loadingMore: boolean;
}

/** A documented cursor list (`?cursor=&limit=`, next page from `meta.nextCursor`). */
export function useVendorList<T>(key: OpKey, query: object = {}, limit = 25): ListState<T> {
  const live = isServed(key);
  const q = useInfiniteQuery({
    queryKey: [key, 'list', query, limit],
    queryFn: async ({ pageParam, signal }) => {
      const res = await api.op<T[]>(key, { query: { ...query, limit, cursor: pageParam }, signal });
      return { rows: res.data, next: res.meta?.nextCursor ?? null };
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: live,
  });
  const rows = useMemo(() => q.data?.pages.flatMap((p) => p.rows) ?? [], [q.data]);
  return {
    rows,
    pending: !live,
    op: OPS[key],
    isLoading: q.isLoading,
    isFetching: q.isFetching,
    error: q.error,
    refetch: q.refetch,
    hasMore: q.hasNextPage,
    loadMore: q.fetchNextPage,
    loadingMore: q.isFetchingNextPage,
  };
}

/**
 * A documented write. One Idempotency-Key per user action: a retry or the replay after a token
 * refresh reuses it; call `reset()` when the dialog or form of the action closes.
 */
export function useVendorAction<T = unknown>(key: OpKey) {
  const live = isServed(key);
  const client = useQueryClient();
  const action = useRef<ActionKey | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (input: OpInput & { body?: unknown } = {}) => {
      action.current ??= new ActionKey();
      // Throws (before any request) when the body changed while the last result is unknown.
      const idempotencyKey = action.current.for({ params: input.params, body: input.body });
      setBusy(true);
      try {
        const res = await api.op<T>(key, { ...input, idempotencyKey });
        action.current.settle();
        // Sample data changed in memory: every list and card reads it again.
        if (OPS[key].live === null) void client.invalidateQueries();
        return res.data;
      } catch (error) {
        action.current.settle(error);
        throw error;
      } finally {
        setBusy(false);
      }
    },
    [key, client],
  );
  const reset = useCallback(() => action.current?.reset(), []);
  return { run, reset, busy, pending: !live, op: OPS[key] };
}

/**
 * A documented download (agreement PDF, template, export). A file answer is saved under the server's
 * name; a JSON answer with a link opens it.
 */
export function useVendorDownload(key: OpKey) {
  const live = isServed(key);
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (input: OpInput = {}, name = 'farmx-download') => {
      setBusy(true);
      try {
        const res = await api.op<unknown>(key, input);
        const d = res.data;
        if (d instanceof Blob) saveBlob(d, res.fileName ?? name);
        else if (typeof d === 'object' && d !== null && 'url' in d && typeof d.url === 'string')
          window.open(d.url, '_blank', 'noopener');
        else throw new Error('The server did not send a file');
      } finally {
        setBusy(false);
      }
    },
    [key],
  );
  return { run, busy, pending: !live, op: OPS[key] };
}

/** A list as a Section state: no data until its first page arrives. */
export const listSection = <T>(l: ListState<T>) => ({
  data: l.isLoading ? undefined : l.rows,
  pending: l.pending,
  error: l.error,
  refetch: l.refetch,
});
