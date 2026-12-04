import { lazy, Suspense } from 'react';

import { Ghost } from './Ghost';
import type { TrendProps } from './trendTypes';

const TrendChart = lazy(() => import('./TrendChart').then((m) => ({ default: m.TrendChart })));

/** TrendChart in its own chunk (recharts loads only with the first chart on screen). */
export function Trend(props: TrendProps) {
  return (
    <Suspense fallback={<Ghost kind="chart" chart="line-compare" pulse />}>
      <TrendChart {...props} />
    </Suspense>
  );
}
