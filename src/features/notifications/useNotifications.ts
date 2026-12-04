import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/api/client';

/** One inbox entry (notification-service InboxItem). */
export interface InboxItem {
  id: string;
  category: string;
  priority: string;
  title: string;
  body: string;
  data: unknown;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

/** Vendor users read the VENDOR inbox (notification-service default for that account type). */
const APP = 'VENDOR';
const KEY = ['notifications'] as const;

export function useUnreadCount() {
  return useQuery({
    queryKey: [...KEY, 'unread'],
    queryFn: async ({ signal }) =>
      (await api.aux<{ unreadCount: number }>('getNotificationsUnreadCount', { query: { app: APP }, signal }))
        .data.unreadCount,
  });
}

export function useInbox(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'list'],
    queryFn: async ({ signal }) =>
      (await api.op<InboxItem[]>('getNotifications', { query: { app: APP, limit: 20 }, signal })).data,
    enabled,
  });
}

export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.op('patchNotificationsByIdRead', { params: { id }, query: { app: APP } }),
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

export function useMarkAllRead() {
  const client = useQueryClient();
  return useMutation({
    // `before` = newest entry seen, so entries that arrive meanwhile stay unread.
    mutationFn: (before: string | undefined) =>
      api.aux('postNotificationsReadAll', { body: { app: APP, ...(before === undefined ? {} : { before }) } }),
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
}
