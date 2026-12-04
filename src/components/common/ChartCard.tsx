import { memo, Suspense } from 'react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { lazyPage } from '@/lib/lazyPage';
import { ChartSkeleton } from './skeletons';
import { EmptyState, ErrorState } from './states';
import type { ChartSpec } from './types';

const Chart = lazyPage(() => import('./Chart').then((m) => m.Chart));

/** Card with a chart (area / bar / horizontal bar); its size follows the card. */
export const ChartCard = memo(function ChartCard({
  spec: given,
  loading,
  error = null,
  onRetry,
  height = 240,
}: {
  spec: ChartSpec;
  loading: boolean;
  error?: unknown;
  onRetry?: () => void;
  height?: number;
}) {
  // A donut stops being readable past 6 slices: show those as a ranked bar list instead.
  const spec: ChartSpec =
    given.type === 'donut' && given.data.length > 6 ? { ...given, type: 'hbar' } : given;
  const tall = spec.type === 'hbar' ? Math.max(height, spec.data.length * 30 + 24) : height;
  return (
    <Card className="card-hover flex h-full flex-col">
      <CardHeader>
        <CardTitle>{spec.title}</CardTitle>
      </CardHeader>
      <CardContent className="min-w-0 flex-1">
        {error !== null ? (
          <ErrorState error={error} onRetry={() => onRetry?.()} />
        ) : loading ? (
          <ChartSkeleton height={height} />
        ) : spec.data.length === 0 ? (
          <div className="grid place-items-center" style={{ minHeight: height }}>
            <EmptyState title="No data for this view" compact />
          </div>
        ) : (
          <div
            className="w-full min-w-0"
            // The donut's legend stacks under it on narrow cards, so it may grow.
            style={spec.type === 'donut' ? { minHeight: height } : { height: tall }}
            role="img"
            aria-label={spec.title}
          >
            <Suspense fallback={<ChartSkeleton height={height} />}>
              <Chart spec={spec} />
            </Suspense>
          </div>
        )}
      </CardContent>
    </Card>
  );
});
