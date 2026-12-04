import { Check, Gauge, Layers, Target, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { type Column } from '@/components/data/DataTable';
import { HeatTable } from '@/components/data/HeatTable';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { SearchBox } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { StatTiles } from '@/components/data/StatTiles';
import { Trend } from '@/components/data/Trend';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { screenOf } from '@/config/lookup';
import { formatNumber } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import type { DemandSku, Forecast, SeasonalIndex, Suggestion, TerritoryOfftake } from './types';

const SCREEN = 'V-11';

const SKUS: Column<DemandSku>[] = [
  {
    key: 'item',
    label: 'SKU',
    cell: (r) => (
      <span>
        <span className="font-medium">{r.item}</span>
        <span className="block text-xs text-muted-foreground">{r.pack}</span>
      </span>
    ),
  },
  {
    key: 'conf',
    label: 'Confidence',
    cell: (r) =>
      r.monthsOfHistory < 12 ? <Pill tone="warning">Low · {r.monthsOfHistory} mo history</Pill> : <Pill tone={r.confidence === 'HIGH' ? 'success' : 'info'}>{r.confidence === 'HIGH' ? 'High' : 'Medium'}</Pill>,
  },
];

function SuggestionActions({ s, onDone }: { s: Suggestion; onDone: () => void }) {
  const accept = useVendorAction<{ quotationId: string }>('postVendorDemandReplenishmentSuggestionsByIdAccept');
  const reject = useVendorAction('postVendorDemandReplenishmentSuggestionsByIdReject');
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const fail = (e: unknown) => toast.error(errorMessage(e));
  if (s.status === 'ACCEPTED')
    return s.quotationId === null ? (
      <Pill tone="success">Accepted</Pill>
    ) : (
      <Link to={`/purchasing?quotation=${encodeURIComponent(s.quotationId)}`} className="text-sm font-medium text-primary hover:underline">
        Open draft quotation
      </Link>
    );
  if (s.status === 'REJECTED') return <Pill>Rejected</Pill>;
  return (
    <span className="inline-flex gap-1.5">
      <ActionButton
        action={accept}
        size="sm"
        onClick={() =>
          void accept
            .run({ params: { id: s.suggestionId } })
            .then(() => {
              accept.reset();
              toast.success('Draft quotation created');
              onDone();
            })
            .catch(fail)
        }
      >
        <Check /> Accept
      </ActionButton>
      <Button size="sm" variant="ghost" disabled={reject.pending} onClick={() => setAsking(true)}>
        <X /> Reject
      </Button>
      <Modal
        open={asking}
        onOpenChange={(o) => {
          if (!o) {
            reject.reset();
            setAsking(false);
          }
        }}
        title="Reject the suggestion?"
        description={`${s.item} · ${formatNumber(s.suggestedQty)} units for ${s.node}`}
      >
        <div className="space-y-4">
          <FormField id={`rej-${s.suggestionId}`} label="Reason" required help="Helps the forecast learn">
            <textarea id={`rej-${s.suggestionId}`} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="field-input h-auto py-2.5" />
          </FormField>
          <ActionButton
            action={reject}
            variant="danger"
            className="w-full"
            disabled={reason.trim().length < 3}
            onClick={() =>
              void reject
                .run({ params: { id: s.suggestionId }, body: { reason: reason.trim() } })
                .then(() => {
                  reject.reset();
                  setAsking(false);
                  onDone();
                })
                .catch(fail)
            }
          >
            Reject
          </ActionButton>
        </div>
      </Modal>
    </span>
  );
}

/** @screen V-11 Demand (Design Book p16): forecast with 80% band, territory heat, seasonal index, replenishment. */
export function DemandPage() {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const query = useMemo(() => ({ q: q === '' ? undefined : q }), [q]);
  const skus = useVendorList<DemandSku>('getVendorDemandSkus', query);
  const sku = params.get('sku') ?? skus.rows[0]?.sku ?? null;
  const picked = skus.rows.find((r) => r.sku === sku);
  const input = { params: { sku: sku ?? '-' } };
  const forecast = useVendorQuery<Forecast>('getVendorDemandSkusBySkuForecast', input, sku !== null);
  const heat = useVendorQuery<TerritoryOfftake>('getVendorDemandSkusBySkuTerritoryOfftake', input, sku !== null);
  const season = useVendorQuery<SeasonalIndex>('getVendorDemandSkusBySkuSeasonalIndex', input, sku !== null);
  const suggestions = useVendorList<Suggestion>('getVendorDemandReplenishmentSuggestions');
  const idle = sku === null && 'Pick a SKU';

  const suggestionColumns: Column<Suggestion>[] = [
    { key: 'node', label: 'Node', cell: (r) => r.node },
    { key: 'item', label: 'SKU', cell: (r) => <span className="font-medium">{r.item}</span> },
    { key: 'qty', label: 'Suggested', align: 'right', cell: (r) => <span className="num font-semibold">{formatNumber(r.suggestedQty)}</span> },
    { key: 'reason', label: 'Why', minWidth: 200, cell: (r) => <span className="text-xs">{r.reason}</span> },
    { key: 'act', label: '', align: 'right', cell: (r) => <SuggestionActions s={r} onDone={() => void suggestions.refetch()} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Demand" description="What FarmX expects to sell of your products, and what to send next" />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
        <ListPanel
          screen={SCREEN}
          title="SKU picker"
          label="Your SKUs"
          source={skus}
          columns={SKUS}
          rowKey={(r) => r.sku}
          onOpen={(r) => setParams({ sku: r.sku }, { replace: true })}
          toolbar={<SearchBox value={text} onChange={setText} label="Search SKUs" disabled={skus.pending} className="sm:w-40" />}
          empty={<EmptyState compact title="No SKUs match" />}
        />
        <Section
          screen={SCREEN}
          title="Forecast with 80% band"
          label={picked === undefined ? 'Forecast' : `Forecast · ${picked.item}`}
          hint={picked !== undefined && picked.monthsOfHistory < 12 ? 'Low confidence: under 12 months of sales history' : undefined}
          state={forecast}
          idle={idle}
        >
          {(f) => (
            <div className="space-y-4">
              <StatTiles
                cols={3}
                items={[
                  { label: 'Accuracy', value: `${f.accuracyPct.toFixed(0)}%`, tone: f.accuracyPct >= 80 ? 'success' : 'warning', icon: Target },
                  { label: 'Weeks of cover', value: f.weeksOfCover.toFixed(1), tone: f.weeksOfCover < 2 ? 'danger' : 'info', icon: Layers },
                  { label: 'Basis', value: <span className="text-sm font-medium">{f.basis}</span>, icon: Gauge },
                ]}
              />
              <Trend
                data={f.points}
                x="period"
                series={[
                  { key: 'actual', label: 'Actual', color: 'var(--primary)' },
                  { key: 'forecast', label: 'Forecast', color: 'var(--info)', dashed: true },
                ]}
                band={{ low: 'low', high: 'high', label: '80% range' }}
                height={280}
              />
            </div>
          )}
        </Section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section screen={SCREEN} title="Territory heat table" label="Off-take by territory" hint="Your own sales only" state={heat} idle={idle}>
          {(h) =>
            h.rows.length === 0 ? (
              <EmptyState compact title="No territory sales yet" />
            ) : (
              <HeatTable
                rows={h.rows.map((r) => r.territory)}
                cols={h.months}
                value={(row, col) => h.rows.find((r) => r.territory === row)?.values[h.months.indexOf(col)] ?? null}
                format={formatNumber}
              />
            )
          }
        </Section>
        <Section screen={SCREEN} title="Seasonal index" hint="100 = an average month" state={season} idle={idle}>
          {(s) => (
            <Trend data={s.months} x="month" series={[{ key: 'index', label: 'Index', color: 'var(--flame, var(--primary))', kind: 'bar' }]} height={240} />
          )}
        </Section>
      </div>

      <ListPanel
        screen={SCREEN}
        title="Replenishment suggestions"
        hint="Accepting creates a draft quotation for you to check"
        source={suggestions}
        columns={suggestionColumns}
        rowKey={(r) => r.suggestionId}
        empty={<EmptyState compact title="No suggestions right now" />}
      />
    </div>
  );
}
