import { Inbox, RefreshCw, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { errorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/** A part of the page could not be loaded; the rest keeps working. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{errorMessage(error)}</span>
      <Button size="sm" variant="outline" onClick={onRetry}>
        <RefreshCw /> Retry
      </Button>
    </div>
  );
}

/** Nothing to show: says why, and offers the first step. */
export function EmptyState({
  title,
  text,
  action,
  compact = false,
}: {
  title: string;
  text?: string | undefined;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn('grid justify-items-center gap-2 px-4 text-center', compact ? 'py-6' : 'py-14')}
    >
      <Inbox className="size-8 text-muted-foreground/60" strokeWidth={1.5} aria-hidden />
      <p className="text-sm font-medium">{title}</p>
      {text !== undefined && <p className="max-w-md text-sm text-muted-foreground">{text}</p>}
      {action !== undefined && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** The whole page is one message (no access, offline, wrong account type). */
export function FullPageState({
  icon: Icon,
  title,
  text,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  text: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('grid min-h-[60dvh] place-items-center p-6 text-center', className)}>
      <div className="max-w-md">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
          <Icon className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 font-display text-xl font-bold">{title}</h1>
        <div className="mt-2 text-sm text-muted-foreground">{text}</div>
        {action !== undefined && <div className="mt-5 flex justify-center gap-2">{action}</div>}
      </div>
    </div>
  );
}
