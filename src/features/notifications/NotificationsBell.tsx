import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { useState } from 'react';

import { EmptyState, ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';

import { useInbox, useMarkAllRead, useMarkRead, useUnreadCount } from './useNotifications';

/**
 * C-03 bell: unread badge, latest 20, mark one or all read (API #11, #12 + helpers). No polling: a
 * timer would keep an idle session alive; the count is read again whenever the bell opens.
 */
export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount();
  const inbox = useInbox(open);
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const count = unread.data ?? 0;
  const items = inbox.data ?? [];
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) void unread.refetch();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={count > 0 ? `Notifications, ${String(count)} unread` : 'Notifications'}
          className="relative"
        >
          <Bell />
          {count > 0 && (
            <span className="absolute top-1.5 right-1.5 grid min-w-4 place-items-center rounded-full bg-flame px-1 text-[10px] leading-4 font-bold text-white">
              {count > 99 ? '99+' : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-[min(30rem,80dvh)] w-[min(24rem,calc(100vw-16px))]">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="font-display font-bold">Notifications</p>
          <Button
            size="sm"
            variant="ghost"
            disabled={count === 0 || markAll.isPending}
            onClick={() => markAll.mutate(items[0]?.createdAt)}
          >
            {markAll.isPending ? <Loader2 className="animate-spin" /> : <CheckCheck />} Mark all read
          </Button>
        </div>
        <div className="scroll-area min-h-0 flex-1">
          {inbox.isLoading && (
            <div className="grid h-32 place-items-center">
              <Loader2 className="animate-spin text-primary" />
            </div>
          )}
          {inbox.error !== null && (
            <div className="p-3">
              <ErrorState error={inbox.error} onRetry={() => void inbox.refetch()} />
            </div>
          )}
          {inbox.isSuccess && items.length === 0 && (
            <EmptyState compact title="No notifications yet" text="Payouts, catalogue checks and leads show up here." />
          )}
          <ul className="divide-y">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  disabled={n.read}
                  onClick={() => markRead.mutate(n.id)}
                  className={cn(
                    'flex w-full gap-3 px-4 py-3 text-left transition-colors enabled:hover:bg-surface-muted',
                    !n.read && 'bg-primary-soft/40',
                  )}
                >
                  <span
                    className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-primary')}
                    aria-label={n.read ? undefined : 'Unread'}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{n.title}</span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>
                    <span className="mt-1 block text-[11px] text-muted-foreground">{formatDateTime(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  );
}
