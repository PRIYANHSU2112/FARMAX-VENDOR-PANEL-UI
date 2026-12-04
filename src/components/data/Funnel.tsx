import { formatNumber } from '@/lib/format';

/** Steps of a funnel as shrinking bars, with the share kept from the first step. */
export function Funnel({ steps }: { steps: readonly { label: string; value: number }[] }) {
  const top = Math.max(1, steps[0]?.value ?? 1);
  return (
    <ol className="space-y-2">
      {steps.map((s, i) => {
        const share = (s.value / top) * 100;
        const prev = steps[i - 1]?.value;
        return (
          <li key={s.label} className="grid grid-cols-[minmax(6rem,9rem)_1fr_auto] items-center gap-3 text-sm">
            <span className="truncate text-muted-foreground">{s.label}</span>
            <span className="h-7 overflow-hidden rounded-lg bg-surface-muted">
              <span className="block h-full rounded-lg bg-flame opacity-90" style={{ width: `${String(Math.max(2, share))}%`, opacity: 1 - i * 0.12 }} />
            </span>
            <span className="num w-24 text-right font-semibold">
              {formatNumber(s.value)}
              {prev !== undefined && prev > 0 && (
                <span className="ml-1 text-[11px] font-normal text-muted-foreground">{Math.round((s.value / prev) * 100)}%</span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
