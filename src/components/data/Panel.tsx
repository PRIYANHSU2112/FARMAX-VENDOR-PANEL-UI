import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

/** Night Shed panel: title row with actions, body, optional footer. */
export function Panel({
  title,
  hint,
  actions,
  footer,
  className,
  bodyClassName,
  children,
}: {
  title?: ReactNode;
  hint?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('panel theme-fade flex min-w-0 flex-col', className)}>
      {(title !== undefined || actions !== undefined) && (
        <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 pt-4 sm:px-5">
          <div className="min-w-0">
            {title !== undefined && (
              <h2 className="font-display text-[15px] font-bold tracking-tight">{title}</h2>
            )}
            {hint !== undefined && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
          </div>
          {actions !== undefined && (
            <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>
          )}
        </header>
      )}
      <div className={cn('min-w-0 flex-1 px-4 py-4 sm:px-5', bodyClassName)}>{children}</div>
      {footer !== undefined && (
        <footer className="border-t px-4 py-3 text-xs text-muted-foreground sm:px-5">{footer}</footer>
      )}
    </section>
  );
}
