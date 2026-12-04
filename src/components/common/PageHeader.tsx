import type { ReactNode } from 'react';

/** Title of a page, one line about it, its main actions; `crumbs` sits above the title. */
export function PageHeader({
  title,
  description,
  actions,
  crumbs,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  crumbs?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 space-y-1">
        {crumbs}
        <h1 className="font-display text-2xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-[28px]">
          {title}
        </h1>
        {description !== undefined && (
          <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {actions !== undefined && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
