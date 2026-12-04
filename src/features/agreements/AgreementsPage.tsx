import { CalendarClock, FileSignature, TriangleAlert } from 'lucide-react';
import { useSearchParams } from 'react-router';

import { useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { DataTable, type Column } from '@/components/data/DataTable';
import { DownloadButton } from '@/components/data/DownloadButton';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Section } from '@/components/data/Section';
import type { StatTone } from '@/components/data/StatTiles';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatDate, formatMoney, humanize, toNumber } from '@/lib/format';

import { EsignPanel } from './parts/EsignPanel';
import type { AgreementCard, AgreementDetail, AgreementStatus } from './types';

const SCREEN = 'V-04a';

const STATUS: Record<AgreementStatus, { label: string; tone: StatTone }> = {
  PENDING_SIGNATURE: { label: 'Waiting for your signature', tone: 'warning' },
  SIGNED: { label: 'Signed · FarmX to countersign', tone: 'info' },
  COUNTERSIGNED: { label: 'Signed and countersigned', tone: 'success' },
  EXPIRED: { label: 'Expired', tone: 'danger' },
};

type Rate = AgreementDetail['rates'][number];
const RATES: Column<Rate>[] = [
  { key: 'item', label: 'Item', cell: (r) => <span className="font-medium">{r.item}</span> },
  { key: 'rate', label: 'Rate', align: 'right', cell: (r) => <span className="num">{`${formatMoney(toNumber(r.rate), true)} / ${r.unit}`}</span> },
  { key: 'from', label: 'From', cell: (r) => formatDate(r.effectiveFrom) },
  { key: 'to', label: 'Until', cell: (r) => (r.effectiveTo === null ? 'Open' : formatDate(r.effectiveTo)) },
];

function Card({ c, active, onPick }: { c: AgreementCard; active: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onPick}
      className={cn('panel space-y-3 p-4 text-left transition-shadow hover:ring-1 hover:ring-primary/40', active && 'ring-2 ring-primary')}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <FileSignature className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-display font-semibold">{c.title}</p>
          <p className="text-xs text-muted-foreground">{humanize(c.kind)}</p>
        </div>
      </div>
      <Pill tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Pill>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <dt className="text-muted-foreground">Term</dt>
          <dd className="font-medium">
            {formatDate(c.termStart)} – {formatDate(c.termEnd)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Renewal</dt>
          <dd className={cn('font-medium', c.renewalDue && 'text-warning')}>{c.renewalDate === null ? '—' : formatDate(c.renewalDate)}</dd>
        </div>
      </dl>
      {c.renewalDue && (
        <p className="flex items-center gap-1.5 text-xs text-warning">
          <CalendarClock className="size-3.5" /> Renewal due: FarmX will send the new terms
        </p>
      )}
    </button>
  );
}

/** @screen V-04a Agreements (Design Book p7): cards, viewer with risk clauses, Aadhaar e-sign, signed PDF. */
export function AgreementsPage() {
  const [params, setParams] = useSearchParams();
  const list = useVendorQuery<AgreementCard[]>('getVendorAgreements');
  const selected = params.get('id') ?? list.data?.[0]?.agreementId ?? null;
  const detail = useVendorQuery<AgreementDetail>('getVendorAgreementsById', { params: { id: selected ?? '-' } }, selected !== null);
  const refresh = () => {
    void detail.refetch();
    void list.refetch();
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Agreements" description="Exclusivity, distribution and consignment terms with FarmX" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <Section screen={SCREEN} title="Agreement cards" label="Your agreements" state={list}>
        {(cards) =>
          cards.length === 0 ? (
            <EmptyState compact title="No agreements yet" text="FarmX sends them once your application is approved." />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {cards.map((c) => (
                <Card key={c.agreementId} c={c} active={c.agreementId === selected} onPick={() => setParams({ id: c.agreementId }, { replace: true })} />
              ))}
            </div>
          )
        }
      </Section>

      {(detail.pending || selected !== null) && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Section screen={SCREEN} title="Document viewer" label={detail.data?.title ?? 'Agreement'} hint="Risk clauses are highlighted" state={detail}>
            {(a) => (
              <div className="space-y-5">
                <div className="max-h-[60vh] space-y-4 overflow-y-auto rounded-xl border bg-surface p-4 text-sm leading-relaxed sm:p-6">
                  {a.clauses.map((c) => (
                    <section key={c.clauseId} className={cn(c.risk && 'rounded-lg border-l-4 border-warning bg-warning/8 p-3')}>
                      <h3 className="flex items-center gap-1.5 font-semibold">
                        {c.risk && <TriangleAlert className="size-4 text-warning" aria-label="Risk clause" />} {c.heading}
                      </h3>
                      <p className="mt-1 whitespace-pre-line text-muted-foreground">{c.text}</p>
                    </section>
                  ))}
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-semibold">Effective-dated rates</h3>
                  <div className="overflow-hidden rounded-xl border">
                    <DataTable columns={RATES} rows={a.rates} rowKey={(r) => r.rateId} empty={<EmptyState compact title="No rates in this agreement" />} />
                  </div>
                </div>
              </div>
            )}
          </Section>
          <div className="space-y-5">
            <Section screen={SCREEN} title="Acknowledge and Aadhaar e-sign" label="Sign" state={detail}>
              {(a) => <EsignPanel key={a.agreementId} agreement={a} onSigned={refresh} />}
            </Section>
            <Section screen={SCREEN} title="Download signed PDF" label="Signed copy" state={detail}>
              {(a) =>
                a.status === 'PENDING_SIGNATURE' ? (
                  <p className="text-sm text-muted-foreground">Available once you have signed.</p>
                ) : (
                  <DownloadButton op="getVendorAgreementsByIdDownload" input={{ params: { id: a.agreementId } }} name={`farmx-agreement-${a.agreementId}.pdf`} className="w-full" />
                )
              }
            </Section>
          </div>
        </div>
      )}
    </div>
  );
}
