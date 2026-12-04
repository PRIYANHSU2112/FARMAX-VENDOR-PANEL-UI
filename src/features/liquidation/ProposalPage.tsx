import { Send } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { PageHeader } from '@/components/common/PageHeader';
import { ActionButton } from '@/components/data/ActionButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import { screenOf } from '@/config/lookup';

import { Economics } from './parts/Economics';
import { draftFrom, useFlashSale } from './parts/flash';
import { FlashFields } from './parts/FlashFields';
import { PROGRAMME } from './parts/labels';
import { LiquidationTabs } from './parts/LiquidationTabs';
import type { ProgrammeCreated } from './types';

const SCREEN = 'V-23b';
const READY = { data: true, pending: false, error: null, refetch: () => undefined };

/** @screen V-23b Flash sale proposal (Design Book p26): the same form outside the guardrail goes to an approver. */
export function ProposalPage() {
  const [params] = useSearchParams();
  const f = useFlashSale(draftFrom(params));
  const [sent, setSent] = useState<ProgrammeCreated | null>(null);

  return (
    <div className="space-y-5">
      <PageHeader title="Flash sale proposal" description="A discount outside the agreed band needs the Category Manager's approval" />
      <LiquidationTabs active="flash" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section screen={SCREEN} title="Out-of-range form" label="Proposal" state={READY}>
          {() => (
            <div className="space-y-4">
              <FlashFields f={f} />
              {f.sim.data !== undefined && <Economics sim={f.sim.data} />}
              <div className="flex justify-end">
                <ActionButton
                  action={f.create}
                  disabled={!f.ready || sent !== null}
                  onClick={() =>
                    void f
                      .submit()
                      .then((r) => {
                        f.create.reset();
                        setSent(r);
                        toast.success('Proposal sent');
                      })
                      .catch((e: unknown) => toast.error(errorMessage(e)))
                  }
                >
                  <Send /> Send proposal
                </ActionButton>
              </div>
            </div>
          )}
        </Section>
        <Section screen={SCREEN} title="Proposal summary" label="Summary" state={{ ...READY, data: sent ?? undefined, pending: f.create.pending }} idle={sent === null && 'Send the proposal to see who approves it'}>
          {(s) => (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <Pill tone={PROGRAMME[s.state].tone}>{PROGRAMME[s.state].label}</Pill>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Approver</dt>
                <dd>{s.approver ?? 'Category Manager'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Discount</dt>
                <dd className="num">{f.draft.pct}%</dd>
              </div>
              <p className="pt-2">
                <Link to={`/liquidation/flash-sale?programme=${encodeURIComponent(s.programmeId)}`} className="text-primary hover:underline">
                  Follow it in running programmes
                </Link>
              </p>
            </dl>
          )}
        </Section>
      </div>
    </div>
  );
}
