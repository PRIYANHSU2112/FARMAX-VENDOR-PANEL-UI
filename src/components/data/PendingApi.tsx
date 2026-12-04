import { Hourglass, PlugZap } from 'lucide-react';

import { getDemo } from '@/api/demo';
import type { VendorOp } from '@/api/ops';
import { opOfRow, pendingOps } from '@/config/lookup';
import type { ScreenDef, UiSection } from '@/config/screens';
import { cn } from '@/lib/cn';

import { Ghost } from './Ghost';

const METHOD: Record<string, string> = {
  GET: 'text-info',
  POST: 'text-success',
  PUT: 'text-warning',
  PATCH: 'text-warning',
  DELETE: 'text-danger',
};

/** A documented endpoint: method, path and API List row. */
export function OpChip({ op, className }: { op: VendorOp; className?: string }) {
  return (
    <code
      title={op.purpose}
      className={cn(
        'inline-flex max-w-full items-center gap-1 truncate rounded-md border bg-surface-muted/70 px-1.5 py-0.5 font-mono text-[11px]',
        className,
      )}
    >
      <span className={cn('font-semibold', METHOD[op.method])}>{op.method}</span>
      <span className="truncate">{op.path}</span>
      <span className="text-muted-foreground">#{op.n}</span>
    </code>
  );
}

/** Small amber pill: the backend has not built this yet. */
export function PendingPill({ label = 'Waiting for backend' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-warning/12 px-2 py-0.5 text-[11px] font-semibold text-warning ring-1 ring-warning/25 ring-inset">
      <Hourglass className="size-3" aria-hidden />
      {label}
    </span>
  );
}

/**
 * Body of a part whose API is not built: the shape it will have, the endpoints it waits for and
 * what it will show. No request is made and no sample numbers are drawn.
 */
export function PendingApi({ section }: { section: UiSection }) {
  const missing = section.ops.map(opOfRow).filter((o) => o.live === null);
  return (
    <div className="flex h-full flex-col gap-4">
      <Ghost kind={section.kind} chart={section.chart} />
      <div className="mt-auto rounded-xl border border-dashed px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <PendingPill />
          {missing.map((o) => (
            <OpChip key={o.n} op={o} />
          ))}
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground/80">Will show: </span>
          {section.shows}
        </p>
      </div>
    </div>
  );
}

/**
 * Top of a screen: which of its endpoints the backend has not built (nothing here is sample data).
 * Hidden in demo mode, where the sample data answers them (the top bar says so).
 */
export function PendingBanner({ screen }: { screen: ScreenDef }) {
  const ops = pendingOps(screen);
  if (ops.length === 0 || getDemo() !== null) return null;
  return (
    <div className="panel flex items-start gap-3 border-warning/30 px-4 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-warning/12 text-warning">
        <PlugZap className="size-4.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Screen ready, waiting for its data</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {ops.length === 1
            ? 'The endpoint below is documented but not built in the backend yet.'
            : `These ${String(ops.length)} endpoints are documented but not built in the backend yet.`}{' '}
          Each part shows its shape until then; nothing on this page is sample data.
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {ops.map((o) => (
            <OpChip key={o.n} op={o} />
          ))}
        </div>
      </div>
    </div>
  );
}
