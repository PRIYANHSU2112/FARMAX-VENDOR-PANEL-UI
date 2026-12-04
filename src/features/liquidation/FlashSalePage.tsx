import { ArrowRight, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorList } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { type Column } from '@/components/data/DataTable';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { Segmented } from '@/components/data/Segmented';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { formatDate, formatNumber } from '@/lib/format';

import { Economics } from './parts/Economics';
import { draftFrom, draftQuery, useFlashSale } from './parts/flash';
import { FlashFields } from './parts/FlashFields';
import { PROGRAMME, TOOL } from './parts/labels';
import { LiquidationTabs } from './parts/LiquidationTabs';
import { ProgrammeActions, ProgrammeSheet } from './parts/Programmes';
import type { Programme, ProgrammeState } from './types';

const SCREEN = 'V-23a';
const READY = { data: true, pending: false, error: null, refetch: () => undefined };

/** @screen V-23a Flash sale (Design Book p26): discount inside the guardrail is auto-approved; margin impact; running programmes. */
export function FlashSalePage() {
  const [params, setParams] = useSearchParams();
  const f = useFlashSale(draftFrom(params));
  const opened = params.get('programme');
  const [state, setState] = useState<ProgrammeState | 'ALL'>('ALL');
  const query = useMemo(() => ({ state: state === 'ALL' ? undefined : state }), [state]);
  const programmes = useVendorList<Programme>('getVendorLiquidationProgrammes', query);
  const refetch = programmes.refetch;
  const columns = useMemo<Column<Programme>[]>(
    () => [
      { key: 'name', label: 'Programme', cell: (r) => <span className="font-medium">{r.name}</span> },
      { key: 'tool', label: 'Tool', cell: (r) => TOOL[r.tool].label },
      { key: 'state', label: 'State', cell: (r) => <Pill tone={PROGRAMME[r.state].tone}>{PROGRAMME[r.state].label}</Pill> },
      { key: 'window', label: 'Window', cell: (r) => `${formatDate(r.from)} – ${formatDate(r.to)}` },
      { key: 'sold', label: 'Units sold', align: 'right', cell: (r) => <span className="num">{formatNumber(r.unitsSold)}</span> },
      { key: 'act', label: '', cell: (r) => <ProgrammeActions row={r} onDone={() => void refetch()} /> },
    ],
    [refetch],
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Flash sale" description="A short discount on one batch; inside the agreed band it starts without waiting" />
      <LiquidationTabs active="flash" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section screen={SCREEN} title="Discount slider with guardrail band" label="New flash sale" state={READY}>
          {() => (
            <div className="space-y-4">
              <FlashFields f={f} />
              <div className="flex justify-end">
                {f.inside || f.band === null ? (
                  <ActionButton
                    action={f.create}
                    disabled={!f.ready || f.band === null}
                    onClick={() =>
                      void f
                        .submit()
                        .then((r) => {
                          f.create.reset();
                          toast.success(r.state === 'PENDING_APPROVAL' ? 'Sent for approval' : 'Flash sale scheduled');
                          void programmes.refetch();
                        })
                        .catch((e: unknown) => toast.error(errorMessage(e)))
                    }
                  >
                    <Zap /> Start flash sale
                  </ActionButton>
                ) : (
                  <Button asChild variant="outline">
                    <Link to={`/liquidation/flash-sale/proposal?${draftQuery(f.draft)}`}>
                      Continue as a proposal <ArrowRight />
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          )}
        </Section>
        <Section screen={SCREEN} title="Margin impact" label="Per unit" state={f.sim} idle={f.draft.batchId === '' && 'Pick a batch'}>
          {(s) => <Economics sim={s} />}
        </Section>
      </div>

      <ListPanel
        screen={SCREEN}
        title="Running programmes"
        label="Programmes"
        source={programmes}
        columns={columns}
        rowKey={(r) => r.programmeId}
        onOpen={(r) => setParams((p) => ({ ...Object.fromEntries(p), programme: r.programmeId }), { replace: true })}
        toolbar={
          <Segmented
            label="State"
            value={state}
            onChange={setState}
            options={[
              { value: 'ALL', label: 'All' },
              { value: 'LIVE', label: 'Live' },
              { value: 'PAUSED', label: 'Paused' },
              { value: 'PENDING_APPROVAL', label: 'Waiting' },
            ]}
          />
        }
        empty={<EmptyState compact title="No programmes yet" />}
      />
      {opened !== null && (
        <ProgrammeSheet
          id={opened}
          onClose={() =>
            setParams(
              (p) => {
                p.delete('programme');
                return p;
              },
              { replace: true },
            )
          }
        />
      )}
    </div>
  );
}
