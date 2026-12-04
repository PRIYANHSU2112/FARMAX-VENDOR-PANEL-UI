import { Pause, Play } from 'lucide-react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { ErrorState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { PendingApi } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Sheet } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { sectionOf } from '@/config/lookup';
import { formatDate, formatNumber } from '@/lib/format';

import type { Programme, ProgrammeDetail } from '../types';
import { PROGRAMME, TOOL } from './labels';

/** Pause a live programme or resume a paused one (API #169, #170). */
export function ProgrammeActions({ row, onDone }: { row: Programme; onDone: () => void }) {
  const pause = useVendorAction('postVendorLiquidationProgrammesByIdPause');
  const resume = useVendorAction('postVendorLiquidationProgrammesByIdResume');
  const action = row.state === 'LIVE' ? pause : row.state === 'PAUSED' ? resume : null;
  if (action === null) return null;
  return (
    <ActionButton
      action={action}
      size="sm"
      variant="outline"
      onClick={(e) => {
        e.stopPropagation();
        void action
          .run({ params: { id: row.programmeId }, body: {} })
          .then(() => {
            action.reset();
            toast.success(row.state === 'LIVE' ? 'Paused' : 'Resumed');
            onDone();
          })
          .catch((err: unknown) => toast.error(errorMessage(err)));
      }}
    >
      {row.state === 'LIVE' ? (
        <>
          <Pause /> Pause
        </>
      ) : (
        <>
          <Play /> Resume
        </>
      )}
    </ActionButton>
  );
}

/** One programme in a side sheet (API #168). */
export function ProgrammeSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const detail = useVendorQuery<ProgrammeDetail>('getVendorLiquidationProgrammesById', { params: { id } });
  const p = detail.data;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={p?.name ?? 'Programme'} description={p === undefined ? undefined : `${TOOL[p.tool].label} · ${formatDate(p.from)} – ${formatDate(p.to)}`}>
      {detail.pending ? (
        <PendingApi section={sectionOf('V-23a', 'Running programmes')} />
      ) : detail.error !== null ? (
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      ) : p === undefined ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="space-y-4 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <Pill tone={PROGRAMME[p.state].tone}>{PROGRAMME[p.state].label}</Pill>
            {p.discountPct !== null && <span className="num font-semibold">{p.discountPct}% off</span>}
            <span className="text-muted-foreground">{formatNumber(p.unitsSold)} units sold</span>
          </p>
          {p.approver !== null && <p>Approver: {p.approver}</p>}
          {p.note !== null && <p className="rounded-xl bg-surface-muted px-3 py-2">{p.note}</p>}
          <ul className="divide-y rounded-xl border">
            {p.batches.map((b) => (
              <li key={b.batch} className="flex justify-between gap-3 px-3 py-2">
                <span>
                  {b.item} <span className="font-mono text-xs text-muted-foreground">{b.batch}</span>
                </span>
                <span className="num">{formatNumber(b.units)}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">Territories: {p.territories.length === 0 ? 'every territory' : p.territories.join(', ')}</p>
        </div>
      )}
    </Sheet>
  );
}
