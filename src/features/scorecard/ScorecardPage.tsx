import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';

import { useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { DataTable, type Column } from '@/components/data/DataTable';
import { PendingBanner } from '@/components/data/PendingApi';
import { Section } from '@/components/data/Section';
import { Sparkline } from '@/components/data/Sparkline';
import { screenOf } from '@/config/lookup';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';

import type { Scorecard } from './types';

const SCREEN = 'V-13a';

type Measure = Scorecard['measures'][number];
const below = (m: Measure) => (m.higherIsBetter ? m.value < m.target : m.value > m.target);
const show = (v: number, unit: Measure['unit']) => (unit === '%' ? `${v.toFixed(1)}%` : unit === 'count' ? formatNumber(v) : `${formatNumber(v)} ${unit}`);

const GRADE: Record<Scorecard['grade'], string> = {
  A: 'text-success ring-success/30',
  B: 'text-info ring-info/30',
  C: 'text-warning ring-warning/30',
  D: 'text-danger ring-danger/30',
};

const ACTIONS: Column<Scorecard['actions'][number]>[] = [
  { key: 'measure', label: 'Measure', cell: (a) => <span className="font-medium">{a.measure}</span> },
  { key: 'action', label: 'What to do', minWidth: 240, cell: (a) => a.action },
  { key: 'impact', label: 'Effect', cell: (a) => <span className="text-xs text-muted-foreground">{a.impact}</span> },
  {
    key: 'go',
    label: '',
    align: 'right',
    cell: (a) =>
      a.link !== null &&
      a.link.startsWith('/') && (
        <Link to={a.link} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Open <ArrowRight className="size-3.5" />
        </Link>
      ),
  },
];

/** @screen V-13a Vendor scorecard (Design Book p17): seven measures with trend, grade, what to fix. */
export function ScorecardPage() {
  const sc = useVendorQuery<Scorecard>('getVendorScorecard');
  return (
    <div className="space-y-5">
      <PageHeader title="Scorecard" description={sc.data === undefined ? 'How FarmX rates your service, month by month' : `How FarmX rates your service · ${sc.data.period}`} />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <Section screen={SCREEN} title="Seven measure tiles" label="Measures" hint="Below target is marked red" state={sc}>
          {(s) => (
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              {s.measures.map((m) => (
                <div key={m.key} className={cn('rounded-xl border p-3', below(m) && 'border-danger/40 bg-danger/5')}>
                  <p className="text-xs text-muted-foreground">{m.label}</p>
                  <p className={cn('num font-display text-2xl font-bold', below(m) && 'text-danger')}>{show(m.value, m.unit)}</p>
                  <div className="mt-1 flex items-end justify-between gap-2">
                    <span className="text-xs text-muted-foreground">target {show(m.target, m.unit)}</span>
                    <Sparkline values={m.trend} color={below(m) ? 'var(--danger)' : 'var(--success)'} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
        <Section screen={SCREEN} title="Overall grade" label="Grade" state={sc}>
          {(s) => (
            <div className="grid place-items-center gap-2 py-4">
              <span className={cn('grid size-28 place-items-center rounded-full font-display text-6xl font-bold ring-8', GRADE[s.grade])}>{s.grade}</span>
              <p className="num text-lg font-semibold">{s.score} / 100</p>
              <p className="text-xs text-muted-foreground">{s.period}</p>
            </div>
          )}
        </Section>
      </div>

      <Section screen={SCREEN} title="What to fix" hint="The changes that lift your grade most" state={sc} bodyClassName="px-0 py-0 sm:px-0">
        {(s) => <DataTable columns={ACTIONS} rows={s.actions} rowKey={(a) => a.actionId} empty={<EmptyState compact title="Nothing to fix: well done" />} />}
      </Section>
    </div>
  );
}
